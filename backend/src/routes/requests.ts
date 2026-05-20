import { Router, Response } from 'express';
import { body, query, validationResult } from 'express-validator';
import { v4 as uuidv4 } from 'uuid';
import BloodRequest from '../models/BloodRequest';
import User from '../models/User';
import { protect, authorize, AuthRequest } from '../middleware/auth';
import { broadcastRequest, findMatchingDonors } from '../services/matchingService';
import { notifyDonorAccepted, notifyRequestFulfilled } from '../services/notificationService';
import logger from '../config/logger';

const router = Router();

// Create emergency blood request
router.post(
  '/',
  protect,
  authorize('receiver', 'hospital'),
  [
    body('bloodType').isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
    body('unitsNeeded').isInt({ min: 1, max: 50 }),
    body('urgencyLevel').isIn(['CRITICAL', 'HIGH', 'MODERATE', 'LOW']),
    body('hospital').trim().notEmpty(),
    body('contactName').trim().notEmpty(),
    body('contactPhone').isMobilePhone('any'),
    body('location.coordinates').isArray({ min: 2, max: 2 }),
  ],
  async (req: AuthRequest, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, errors: errors.array() });
      return;
    }

    try {
      const {
        bloodType, unitsNeeded, urgencyLevel, location, hospital,
        contactName, contactPhone, patientName, medicalNotes,
      } = req.body;

      const expiryHours: Record<string, number> = {
        CRITICAL: 4, HIGH: 12, MODERATE: 24, LOW: 72,
      };

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + (expiryHours[urgencyLevel] || 24));

      const request = await BloodRequest.create({
        requestId: uuidv4(),
        receiverId: req.user!.id,
        bloodType, unitsNeeded, urgencyLevel,
        location: {
          type: 'Point',
          coordinates: location.coordinates,
          address: location.address,
          city: location.city,
        },
        hospital, contactName, contactPhone,
        patientName, medicalNotes,
        broadcastRadius: urgencyLevel === 'CRITICAL' ? 50 : urgencyLevel === 'HIGH' ? 30 : 20,
        expiresAt,
      });

      // Broadcast asynchronously
      broadcastRequest(request).catch((err) =>
        logger.error('Broadcast failed:', err)
      );

      logger.info(`Blood request created: ${request.requestId} (${urgencyLevel} ${bloodType})`);
      res.status(201).json({ success: true, request });
    } catch (err) {
      logger.error('Create request error:', err);
      res.status(500).json({ success: false, message: 'Failed to create request' });
    }
  }
);

// Get my requests (receiver)
router.get('/my', protect, authorize('receiver', 'hospital'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const requests = await BloodRequest.find({ receiverId: req.user!.id })
      .populate('acceptedDonors.donorId', 'fullName bloodType location phone rating')
      .sort({ createdAt: -1 });

    res.json({ success: true, requests });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch requests' });
  }
});

// Get active requests near location
router.get(
  '/nearby',
  protect,
  [
    query('lat').isFloat(),
    query('lng').isFloat(),
    query('radius').optional().isInt({ min: 1, max: 100 }),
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
      const radius = parseInt(req.query.radius as string) || 50;

      const requests = await BloodRequest.find({
        status: { $in: ['ACTIVE', 'PARTIALLY_FULFILLED'] },
        expiresAt: { $gt: new Date() },
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [lng, lat] },
            $maxDistance: radius * 1000,
          },
        },
      })
        .populate('receiverId', 'fullName phone')
        .sort({ urgencyLevel: 1, createdAt: 1 })
        .limit(50);

      res.json({ success: true, requests });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Failed to fetch nearby requests' });
    }
  }
);

// Get single request
router.get('/:id', protect, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const request = await BloodRequest.findById(req.params.id)
      .populate('receiverId', 'fullName phone location')
      .populate('acceptedDonors.donorId', 'fullName bloodType location rating donationCount badges');

    if (!request) {
      res.status(404).json({ success: false, message: 'Request not found' });
      return;
    }

    res.json({ success: true, request });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch request' });
  }
});

// Donor responds (accept/decline)
router.patch(
  '/:id/respond',
  protect,
  authorize('donor'),
  [
    body('action').isIn(['accept', 'decline']),
    body('unitsCommitted').optional().isInt({ min: 1 }),
  ],
  async (req: AuthRequest, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, errors: errors.array() });
      return;
    }

    try {
      const { action, unitsCommitted = 1 } = req.body;
      const request = await BloodRequest.findById(req.params.id);

      if (!request) {
        res.status(404).json({ success: false, message: 'Request not found' });
        return;
      }

      if (request.status === 'FULFILLED' || request.status === 'CANCELLED') {
        res.status(400).json({ success: false, message: 'Request is no longer active' });
        return;
      }

      const donorId = req.user!.id;
      const alreadyAccepted = request.acceptedDonors.some(
        (d) => d.donorId.toString() === donorId
      );

      if (action === 'accept' && !alreadyAccepted) {
        request.acceptedDonors.push({
          donorId: donorId as unknown as import('mongoose').Types.ObjectId,
          acceptedAt: new Date(),
          status: 'ACCEPTED',
          unitsCommitted,
        });

        request.unitsCommitted += unitsCommitted;

        if (request.unitsCommitted >= request.unitsNeeded) {
          request.status = 'FULFILLED';
          request.fulfilledAt = new Date();
          const completedDonorIds = request.acceptedDonors
            .filter((d) => d.status === 'ACCEPTED')
            .map((d) => d.donorId.toString());
          await notifyRequestFulfilled(
            request.receiverId.toString(),
            completedDonorIds,
            request.requestId
          );
        } else if (request.unitsCommitted > 0) {
          request.status = 'PARTIALLY_FULFILLED';
        }

        await request.save();

        const donor = await User.findById(donorId).select('fullName location');
        if (donor) {
          await notifyDonorAccepted(
            request.receiverId.toString(),
            donor.fullName,
            request.requestId
          );
        }
      }

      res.json({ success: true, request });
    } catch (err) {
      logger.error('Respond to request error:', err);
      res.status(500).json({ success: false, message: 'Failed to respond to request' });
    }
  }
);

// Cancel request (receiver only)
router.patch('/:id/cancel', protect, authorize('receiver', 'hospital'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const request = await BloodRequest.findOne({
      _id: req.params.id,
      receiverId: req.user!.id,
    });

    if (!request) {
      res.status(404).json({ success: false, message: 'Request not found' });
      return;
    }

    request.status = 'CANCELLED';
    await request.save();

    res.json({ success: true, message: 'Request cancelled' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to cancel request' });
  }
});

// Get all active requests (for blood bank admins)
router.get('/', protect, authorize('blood_bank_admin', 'hospital'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, bloodType, urgencyLevel } = req.query;
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (bloodType) filter.bloodType = bloodType;
    if (urgencyLevel) filter.urgencyLevel = urgencyLevel;

    const requests = await BloodRequest.find(filter)
      .populate('receiverId', 'fullName phone')
      .sort({ urgencyLevel: 1, createdAt: 1 })
      .limit(100);

    res.json({ success: true, count: requests.length, requests });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch requests' });
  }
});

export default router;
