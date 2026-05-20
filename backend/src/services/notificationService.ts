import { Server as SocketServer } from 'socket.io';
import Notification, { NotificationType } from '../models/Notification';
import User from '../models/User';
import logger from '../config/logger';

let io: SocketServer | null = null;

export const setSocketServer = (socketServer: SocketServer): void => {
  io = socketServer;
};

interface NotificationPayload {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  relatedId?: string;
  relatedType?: string;
}

export const sendNotification = async (payload: NotificationPayload): Promise<void> => {
  try {
    const notification = await Notification.create(payload);

    // Emit real-time via Socket.io
    if (io) {
      io.to(`user:${payload.userId}`).emit('notification', {
        id: notification._id,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        data: payload.data,
        createdAt: notification.createdAt,
      });
    }

    // FCM push notification would go here in production
    const user = await User.findById(payload.userId).select('fcmToken');
    if (user?.fcmToken) {
      logger.debug(`FCM push to ${user.fcmToken}: ${payload.title}`);
      // Firebase Admin SDK call would be here
    }
  } catch (err) {
    logger.error('Failed to send notification:', err);
  }
};

export const broadcastEmergencyRequest = async (
  requestId: string,
  bloodType: string,
  urgencyLevel: string,
  location: { coordinates: [number, number]; address?: string },
  unitsNeeded: number,
  hospital: string,
  donorIds: string[]
): Promise<void> => {
  const urgencyLabels: Record<string, string> = {
    CRITICAL: '🚨 CRITICAL',
    HIGH: '🔴 HIGH',
    MODERATE: '🟡 MODERATE',
    LOW: '🟢 LOW',
  };

  const label = urgencyLabels[urgencyLevel] || urgencyLevel;
  const promises = donorIds.map((donorId) =>
    sendNotification({
      userId: donorId,
      type: 'EMERGENCY_REQUEST',
      title: `${label} — Blood Needed: ${bloodType}`,
      body: `${unitsNeeded} unit(s) of ${bloodType} needed at ${hospital}. Can you help?`,
      data: { requestId, bloodType, urgencyLevel, hospital, unitsNeeded },
      relatedId: requestId,
      relatedType: 'BloodRequest',
    })
  );

  await Promise.allSettled(promises);
  logger.info(`Broadcast emergency request ${requestId} to ${donorIds.length} donors`);
};

export const notifyDonorAccepted = async (
  receiverId: string,
  donorName: string,
  requestId: string
): Promise<void> => {
  await sendNotification({
    userId: receiverId,
    type: 'DONOR_ACCEPTED',
    title: 'Donor Found!',
    body: `${donorName} has accepted your blood request and is on the way.`,
    data: { requestId, donorName },
    relatedId: requestId,
    relatedType: 'BloodRequest',
  });
};

export const notifyRequestFulfilled = async (
  receiverId: string,
  donorIds: string[],
  requestId: string
): Promise<void> => {
  await sendNotification({
    userId: receiverId,
    type: 'REQUEST_FULFILLED',
    title: 'Blood Request Fulfilled!',
    body: 'Your blood request has been fulfilled. Thank you to all donors.',
    data: { requestId },
    relatedId: requestId,
    relatedType: 'BloodRequest',
  });

  const donorPromises = donorIds.map((id) =>
    sendNotification({
      userId: id,
      type: 'DONATION_COMPLETE',
      title: 'Thank You, Hero!',
      body: 'The blood request you helped fulfill has been completed. You made a difference!',
      data: { requestId },
      relatedId: requestId,
      relatedType: 'BloodRequest',
    })
  );

  await Promise.allSettled(donorPromises);
};

export const notifyLowInventory = async (
  adminId: string,
  bloodType: string,
  units: number,
  bankName: string
): Promise<void> => {
  await sendNotification({
    userId: adminId,
    type: 'LOW_INVENTORY',
    title: `Low Inventory Alert: ${bloodType}`,
    body: `${bankName} has only ${units} unit(s) of ${bloodType} remaining.`,
    data: { bloodType, units, bankName },
    relatedType: 'BloodBank',
  });
};
