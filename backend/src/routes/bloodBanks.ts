import { Router, Request, Response } from 'express';
import { body, query, validationResult } from 'express-validator';
import { v4 as uuidv4 } from 'uuid';
import BloodBank from '../models/BloodBank';
import { protect, authorize, AuthRequest } from '../middleware/auth';
import { notifyLowInventory } from '../services/notificationService';
import logger from '../config/logger';

const router = Router();

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const LOW_INVENTORY_THRESHOLD = 5;

// Get nearby blood banks
router.get(
  '/nearby',
  [
    query('lat').isFloat(),
    query('lng').isFloat(),
    query('radius').optional().isInt({ min: 1, max: 200 }),
    query('bloodType').optional().isIn(BLOOD_TYPES),
  ],
  async (req: Request, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, errors: errors.array() });
      return;
    }

    try {
      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);
      const radius = parseInt(req.query.radius as string) || 50;
      const bloodType = req.query.bloodType as string;

      const filter: Record<string, unknown> = {
        isActive: true,
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [lng, lat] },
            $maxDistance: radius * 1000,
          },
        },
      };

      if (bloodType) {
        filter['inventory'] = {
          $elemMatch: { bloodType, units: { $gt: 0 } },
        };
      }

      const banks = await BloodBank.find(filter)
        .select('-adminId')
        .limit(20);

      res.json({ success: true, count: banks.length, bloodBanks: banks });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Failed to fetch blood banks' });
    }
  }
);

// Get single blood bank
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const bank = await BloodBank.findById(req.params.id);
    if (!bank) {
      res.status(404).json({ success: false, message: 'Blood bank not found' });
      return;
    }
    res.json({ success: true, bloodBank: bank });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Create blood bank (admin)
router.post(
  '/',
  protect,
  authorize('blood_bank_admin'),
  [
    body('name').trim().notEmpty(),
    body('phone').isMobilePhone('any'),
    body('email').isEmail(),
    body('licenseNumber').trim().notEmpty(),
    body('location.coordinates').isArray({ min: 2, max: 2 }),
    body('location.address').trim().notEmpty(),
    body('location.city').trim().notEmpty(),
  ],
  async (req: AuthRequest, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, errors: errors.array() });
      return;
    }

    try {
      const { name, phone, email, licenseNumber, location, facilities, operatingHours, emergencyService } = req.body;

      const inventory = BLOOD_TYPES.map((bt) => ({
        bloodType: bt,
        units: 0,
        lastUpdated: new Date(),
        expiringUnits: 0,
        reservedUnits: 0,
      }));

      const defaultHours = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((day) => ({
        day,
        open: '08:00',
        close: '18:00',
        isClosed: false,
      })).concat([
        { day: 'Saturday', open: '09:00', close: '14:00', isClosed: false },
        { day: 'Sunday', open: '09:00', close: '12:00', isClosed: false },
      ]);

      const bank = await BloodBank.create({
        bankId: uuidv4(),
        name, phone, email, licenseNumber,
        adminId: req.user!.id,
        location: {
          type: 'Point',
          coordinates: location.coordinates,
          address: location.address,
          city: location.city,
          state: location.state,
          country: location.country || 'India',
        },
        inventory,
        operatingHours: operatingHours || defaultHours,
        facilities: facilities || [],
        emergencyService: emergencyService || false,
      });

      res.status(201).json({ success: true, bloodBank: bank });
    } catch (err) {
      logger.error('Create blood bank error:', err);
      res.status(500).json({ success: false, message: 'Failed to create blood bank' });
    }
  }
);

// Update inventory
router.patch(
  '/:id/inventory',
  protect,
  authorize('blood_bank_admin'),
  [
    body('bloodType').isIn(BLOOD_TYPES),
    body('units').isInt({ min: 0 }),
    body('operation').isIn(['set', 'add', 'subtract']),
  ],
  async (req: AuthRequest, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, errors: errors.array() });
      return;
    }

    try {
      const { bloodType, units, operation, expiringUnits } = req.body;
      const bank = await BloodBank.findById(req.params.id);

      if (!bank) {
        res.status(404).json({ success: false, message: 'Blood bank not found' });
        return;
      }

      const invItem = bank.inventory.find((i) => i.bloodType === bloodType);
      if (!invItem) {
        res.status(404).json({ success: false, message: 'Blood type not in inventory' });
        return;
      }

      if (operation === 'set') {
        invItem.units = units;
      } else if (operation === 'add') {
        invItem.units += units;
      } else if (operation === 'subtract') {
        invItem.units = Math.max(0, invItem.units - units);
      }

      invItem.lastUpdated = new Date();
      if (expiringUnits !== undefined) invItem.expiringUnits = expiringUnits;

      await bank.save();

      // Low inventory alert
      if (invItem.units <= LOW_INVENTORY_THRESHOLD && bank.adminId) {
        await notifyLowInventory(
          bank.adminId.toString(),
          bloodType,
          invItem.units,
          bank.name
        );
      }

      res.json({ success: true, inventory: bank.inventory });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Failed to update inventory' });
    }
  }
);

// Get inventory dashboard for admin
router.get('/:id/dashboard', protect, authorize('blood_bank_admin'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bank = await BloodBank.findById(req.params.id);
    if (!bank) {
      res.status(404).json({ success: false, message: 'Blood bank not found' });
      return;
    }

    const criticalTypes = bank.inventory.filter((i) => i.units <= LOW_INVENTORY_THRESHOLD);
    const expiringTypes = bank.inventory.filter((i) => i.expiringUnits > 0);
    const totalUnits = bank.inventory.reduce((sum, i) => sum + i.units, 0);

    res.json({
      success: true,
      dashboard: {
        bankName: bank.name,
        totalUnits,
        inventory: bank.inventory,
        alerts: {
          critical: criticalTypes,
          expiring: expiringTypes,
        },
        appointmentAvailability: bank.appointmentSlots - bank.bookedSlots,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

export default router;
