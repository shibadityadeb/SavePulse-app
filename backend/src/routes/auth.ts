import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import { protect, AuthRequest } from '../middleware/auth';
import logger from '../config/logger';

const router = Router();

const generateToken = (id: string, userType: string, bloodType: string): string =>
  jwt.sign({ id, userType, bloodType }, process.env.JWT_SECRET || 'secret', {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  } as jwt.SignOptions);

router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('phone').isMobilePhone('any'),
    body('password').isLength({ min: 6 }),
    body('fullName').trim().notEmpty(),
    body('bloodType').isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
    body('userType').isIn(['donor', 'receiver', 'blood_bank_admin', 'hospital']),
    body('location.coordinates').isArray({ min: 2, max: 2 }),
  ],
  async (req: Request, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, errors: errors.array() });
      return;
    }

    try {
      const { email, phone, password, fullName, bloodType, userType, location, dateOfBirth } = req.body;

      const existing = await User.findOne({ $or: [{ email }, { phone }] });
      if (existing) {
        res.status(409).json({ success: false, message: 'Email or phone already registered' });
        return;
      }

      const user = await User.create({
        email, phone, password, fullName, bloodType, userType,
        location: {
          type: 'Point',
          coordinates: location.coordinates,
          address: location.address,
          city: location.city,
          state: location.state,
          country: location.country || 'India',
        },
        dateOfBirth,
        isEmailVerified: false,
        isPhoneVerified: false,
      });

      const token = generateToken(user._id.toString(), user.userType, user.bloodType);
      logger.info(`New user registered: ${email} (${userType})`);

      res.status(201).json({
        success: true,
        token,
        user: {
          id: user._id,
          email: user.email,
          fullName: user.fullName,
          bloodType: user.bloodType,
          userType: user.userType,
          location: user.location,
        },
      });
    } catch (err) {
      logger.error('Register error:', err);
      res.status(500).json({ success: false, message: 'Registration failed' });
    }
  }
);

router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  async (req: Request, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, errors: errors.array() });
      return;
    }

    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email, isActive: true }).select('+password');

      if (!user || !(await user.comparePassword(password))) {
        res.status(401).json({ success: false, message: 'Invalid credentials' });
        return;
      }

      const token = generateToken(user._id.toString(), user.userType, user.bloodType);

      res.json({
        success: true,
        token,
        user: {
          id: user._id,
          email: user.email,
          fullName: user.fullName,
          bloodType: user.bloodType,
          userType: user.userType,
          location: user.location,
          isDonorAvailable: user.isDonorAvailable,
          lastDonationDate: user.lastDonationDate,
          donationCount: user.donationCount,
          badges: user.badges,
          rating: user.rating,
        },
      });
    } catch (err) {
      logger.error('Login error:', err);
      res.status(500).json({ success: false, message: 'Login failed' });
    }
  }
);

router.get('/me', protect, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user!.id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.patch('/me', protect, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const allowed = ['fullName', 'phone', 'location', 'emergencyContact', 'healthStatus', 'fcmToken', 'dateOfBirth'];
    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const user = await User.findByIdAndUpdate(req.user!.id, updates, { new: true, runValidators: true });
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Update failed' });
  }
});

router.patch('/change-password', protect, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user!.id).select('+password');
    if (!user || !(await user.comparePassword(currentPassword))) {
      res.status(401).json({ success: false, message: 'Invalid current password' });
      return;
    }
    user.password = newPassword;
    await user.save();
    res.json({ success: true, message: 'Password changed' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to change password' });
  }
});

export default router;
