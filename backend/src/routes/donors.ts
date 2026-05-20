import { Router, Response } from 'express';
import { body, query, validationResult } from 'express-validator';
import User from '../models/User';
import BloodDonation from '../models/BloodDonation';
import { protect, authorize, AuthRequest } from '../middleware/auth';
import { sendNotification } from '../services/notificationService';
import { v4 as uuidv4 } from 'uuid';
import logger from '../config/logger';

const router = Router();

// Toggle donor availability
router.patch('/availability', protect, authorize('donor'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user!.id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    if (req.body.available && !user.canDonate()) {
      const nextDate = user.nextEligibleDate();
      res.status(400).json({
        success: false,
        message: 'You are not eligible to donate yet',
        nextEligibleDate: nextDate,
      });
      return;
    }

    const { available, location } = req.body;
    const updates: Record<string, unknown> = { isDonorAvailable: available };

    if (available && location) {
      updates['location.coordinates'] = location.coordinates;
      if (location.address) updates['location.address'] = location.address;
    }

    if (!available) {
      updates.isDonorAvailable = false;
    }

    await User.findByIdAndUpdate(req.user!.id, updates);

    logger.info(`Donor ${req.user!.id} availability: ${available}`);
    res.json({
      success: true,
      isDonorAvailable: available,
      message: available ? 'You are now visible to receivers in need' : 'You are now offline',
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update availability' });
  }
});

// Get available donors near location
router.get(
  '/nearby',
  protect,
  [
    query('lat').isFloat(),
    query('lng').isFloat(),
    query('radius').optional().isInt({ min: 1, max: 100 }),
    query('bloodType').optional().isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  ],
  async (req: AuthRequest, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, errors: errors.array() });
      return;
    }

    try {
      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);
      const radius = parseInt(req.query.radius as string) || 25;
      const bloodType = req.query.bloodType as string;

      const filter: Record<string, unknown> = {
        userType: 'donor',
        isDonorAvailable: true,
        isActive: true,
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [lng, lat] },
            $maxDistance: radius * 1000,
          },
        },
      };

      if (bloodType) filter.bloodType = bloodType;

      const donors = await User.find(filter)
        .select('fullName bloodType location rating donationCount badges lastDonationDate')
        .limit(50);

      res.json({ success: true, count: donors.length, donors });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Failed to fetch donors' });
    }
  }
);

// Get donation history
router.get('/history', protect, authorize('donor'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;

    const donations = await BloodDonation.find({ donorId: req.user!.id })
      .populate('bloodBankId', 'name location')
      .sort({ donationDate: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    const total = await BloodDonation.countDocuments({ donorId: req.user!.id });
    const user = await User.findById(req.user!.id).select('donationCount lastDonationDate badges');

    res.json({
      success: true,
      donations,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      stats: {
        totalDonations: user?.donationCount || 0,
        lastDonationDate: user?.lastDonationDate,
        badges: user?.badges || [],
        canDonate: user?.canDonate(),
        nextEligibleDate: user?.nextEligibleDate(),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch history' });
  }
});

// Record a donation (blood bank admin action)
router.post(
  '/record-donation',
  protect,
  authorize('blood_bank_admin'),
  [
    body('donorId').notEmpty(),
    body('bloodType').isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
    body('units').isInt({ min: 1 }),
    body('bloodBankId').notEmpty(),
  ],
  async (req: AuthRequest, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, errors: errors.array() });
      return;
    }

    try {
      const { donorId, bloodType, units, bloodBankId, requestId, hemoglobin, weight } = req.body;

      const donation = await BloodDonation.create({
        donationId: uuidv4(),
        donorId,
        bloodBankId,
        requestId,
        donationDate: new Date(),
        bloodType,
        units,
        status: 'COMPLETED',
        hemoglobin,
        weight,
      });

      // Update donor stats
      const donor = await User.findByIdAndUpdate(
        donorId,
        {
          $inc: { donationCount: 1 },
          lastDonationDate: new Date(),
          isDonorAvailable: false,
        },
        { new: true }
      );

      // Award badges
      if (donor) {
        const badges: string[] = [...(donor.badges || [])];
        if (donor.donationCount >= 1 && !badges.includes('First Donation')) {
          badges.push('First Donation');
        }
        if (donor.donationCount >= 5 && !badges.includes('Regular Donor')) {
          badges.push('Regular Donor');
        }
        if (donor.donationCount >= 10 && !badges.includes('Super Donor')) {
          badges.push('Super Donor');
        }
        if (requestId && !badges.includes('Emergency Hero')) {
          badges.push('Emergency Hero');
        }
        if (badges.length !== donor.badges.length) {
          await User.findByIdAndUpdate(donorId, { badges });
          const newBadges = badges.filter((b) => !donor.badges.includes(b));
          for (const badge of newBadges) {
            await sendNotification({
              userId: donorId,
              type: 'BADGE_EARNED',
              title: `Badge Earned: ${badge}!`,
              body: `Congratulations! You earned the "${badge}" badge for your contribution.`,
              data: { badge },
            });
          }
        }
      }

      res.status(201).json({ success: true, donation });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Failed to record donation' });
    }
  }
);

// Get donor leaderboard
router.get('/leaderboard', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const donors = await User.find({ userType: 'donor', isActive: true })
      .select('fullName bloodType donationCount badges rating location')
      .sort({ donationCount: -1 })
      .limit(20);

    res.json({ success: true, donors });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch leaderboard' });
  }
});

export default router;
