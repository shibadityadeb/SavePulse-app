import User from '../models/User';
import BloodRequest, { IBloodRequest } from '../models/BloodRequest';
import { broadcastEmergencyRequest } from './notificationService';
import logger from '../config/logger';

// Compatible blood type donors for each recipient type
const COMPATIBLE_DONORS: Record<string, string[]> = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  'AB-': ['A-', 'B-', 'AB-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-'],
};

const URGENCY_RADIUS: Record<string, number> = {
  CRITICAL: 50,
  HIGH: 30,
  MODERATE: 20,
  LOW: 10,
};

export const findMatchingDonors = async (
  request: IBloodRequest,
  radiusKm?: number
): Promise<string[]> => {
  const compatibleTypes = COMPATIBLE_DONORS[request.bloodType] || [request.bloodType];
  const radius = radiusKm ?? URGENCY_RADIUS[request.urgencyLevel] ?? 25;
  const radiusMeters = radius * 1000;

  const donors = await User.find({
    userType: 'donor',
    isDonorAvailable: true,
    isActive: true,
    bloodType: { $in: compatibleTypes },
    _id: { $nin: request.notifiedDonors },
    location: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: request.location.coordinates,
        },
        $maxDistance: radiusMeters,
      },
    },
  }).select('_id');

  return donors.map((d) => d._id.toString());
};

export const broadcastRequest = async (request: IBloodRequest): Promise<void> => {
  try {
    const donorIds = await findMatchingDonors(request);

    if (donorIds.length === 0) {
      logger.info(`No available donors found for request ${request.requestId}`);
      return;
    }

    await broadcastEmergencyRequest(
      request.requestId,
      request.bloodType,
      request.urgencyLevel,
      request.location,
      request.unitsNeeded,
      request.hospital,
      donorIds
    );

    await BloodRequest.findByIdAndUpdate(request._id, {
      $addToSet: { notifiedDonors: { $each: donorIds } },
      $inc: { broadcastCount: 1 },
      lastBroadcastAt: new Date(),
    });

    logger.info(`Broadcast request ${request.requestId} to ${donorIds.length} donors`);
  } catch (err) {
    logger.error('Error broadcasting request:', err);
  }
};

export const scheduleRebroadcast = async (): Promise<void> => {
  const now = new Date();

  const criticalThreshold = new Date(now.getTime() - 2 * 60 * 1000);
  const highThreshold = new Date(now.getTime() - 5 * 60 * 1000);

  const activeRequests = await BloodRequest.find({
    status: { $in: ['ACTIVE', 'PARTIALLY_FULFILLED'] },
    expiresAt: { $gt: now },
    $or: [
      {
        urgencyLevel: 'CRITICAL',
        $or: [{ lastBroadcastAt: { $lt: criticalThreshold } }, { lastBroadcastAt: null }],
      },
      {
        urgencyLevel: 'HIGH',
        $or: [{ lastBroadcastAt: { $lt: highThreshold } }, { lastBroadcastAt: null }],
      },
    ],
  });

  for (const req of activeRequests) {
    await broadcastRequest(req);
  }

  if (activeRequests.length > 0) {
    logger.info(`Rebroadcast ${activeRequests.length} active requests`);
  }
};
