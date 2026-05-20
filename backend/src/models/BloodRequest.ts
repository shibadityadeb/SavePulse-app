import mongoose, { Document, Schema } from 'mongoose';
import { BloodType, ILocation } from './User';

export type UrgencyLevel = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
export type RequestStatus = 'ACTIVE' | 'PARTIALLY_FULFILLED' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';

export interface IAcceptedDonor {
  donorId: mongoose.Types.ObjectId;
  acceptedAt: Date;
  status: 'ACCEPTED' | 'COMPLETED' | 'CANCELLED';
  unitsCommitted: number;
}

export interface IBloodRequest extends Document {
  requestId: string;
  receiverId: mongoose.Types.ObjectId;
  bloodType: BloodType;
  unitsNeeded: number;
  unitsCommitted: number;
  urgencyLevel: UrgencyLevel;
  location: ILocation;
  hospital: string;
  contactName: string;
  contactPhone: string;
  patientName?: string;
  medicalNotes?: string;
  status: RequestStatus;
  acceptedDonors: IAcceptedDonor[];
  notifiedDonors: mongoose.Types.ObjectId[];
  broadcastRadius: number;
  lastBroadcastAt?: Date;
  broadcastCount: number;
  expiresAt: Date;
  fulfilledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AcceptedDonorSchema = new Schema<IAcceptedDonor>(
  {
    donorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    acceptedAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['ACCEPTED', 'COMPLETED', 'CANCELLED'],
      default: 'ACCEPTED',
    },
    unitsCommitted: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const LocationSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true },
    address: String,
    city: String,
    state: String,
    country: String,
  },
  { _id: false }
);

const BloodRequestSchema = new Schema<IBloodRequest>(
  {
    requestId: { type: String, required: true, unique: true },
    receiverId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bloodType: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      required: true,
    },
    unitsNeeded: { type: Number, required: true, min: 1, max: 50 },
    unitsCommitted: { type: Number, default: 0 },
    urgencyLevel: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MODERATE', 'LOW'],
      required: true,
    },
    location: { type: LocationSchema, required: true },
    hospital: { type: String, required: true },
    contactName: { type: String, required: true },
    contactPhone: { type: String, required: true },
    patientName: String,
    medicalNotes: String,
    status: {
      type: String,
      enum: ['ACTIVE', 'PARTIALLY_FULFILLED', 'FULFILLED', 'CANCELLED', 'EXPIRED'],
      default: 'ACTIVE',
    },
    acceptedDonors: [AcceptedDonorSchema],
    notifiedDonors: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    broadcastRadius: { type: Number, default: 25 },
    lastBroadcastAt: Date,
    broadcastCount: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    fulfilledAt: Date,
  },
  { timestamps: true }
);

BloodRequestSchema.index({ location: '2dsphere' });
BloodRequestSchema.index({ bloodType: 1, status: 1, urgencyLevel: 1 });
BloodRequestSchema.index({ receiverId: 1, status: 1 });
BloodRequestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model<IBloodRequest>('BloodRequest', BloodRequestSchema);
