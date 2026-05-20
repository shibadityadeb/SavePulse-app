import mongoose, { Document, Schema } from 'mongoose';

export type NotificationType =
  | 'EMERGENCY_REQUEST'
  | 'DONOR_ACCEPTED'
  | 'DONOR_DECLINED'
  | 'REQUEST_FULFILLED'
  | 'LOW_INVENTORY'
  | 'APPOINTMENT_CONFIRMED'
  | 'APPOINTMENT_REMINDER'
  | 'DONATION_COMPLETE'
  | 'BADGE_EARNED'
  | 'CHAT_MESSAGE'
  | 'SYSTEM';

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  relatedId?: string;
  relatedType?: string;
  read: boolean;
  delivered: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'EMERGENCY_REQUEST', 'DONOR_ACCEPTED', 'DONOR_DECLINED', 'REQUEST_FULFILLED',
        'LOW_INVENTORY', 'APPOINTMENT_CONFIRMED', 'APPOINTMENT_REMINDER',
        'DONATION_COMPLETE', 'BADGE_EARNED', 'CHAT_MESSAGE', 'SYSTEM',
      ],
      required: true,
    },
    title: { type: String, required: true },
    body: { type: String, required: true },
    data: { type: Schema.Types.Mixed },
    relatedId: String,
    relatedType: String,
    read: { type: Boolean, default: false },
    delivered: { type: Boolean, default: false },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export default mongoose.model<INotification>('Notification', NotificationSchema);
