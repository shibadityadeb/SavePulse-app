import mongoose, { Document, Schema } from 'mongoose';
import { BloodType } from './User';

export type DonationStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export interface IBloodDonation extends Document {
  donationId: string;
  donorId: mongoose.Types.ObjectId;
  bloodBankId?: mongoose.Types.ObjectId;
  requestId?: mongoose.Types.ObjectId;
  donationDate: Date;
  bloodType: BloodType;
  units: number;
  status: DonationStatus;
  hemoglobin?: number;
  weight?: number;
  notes?: string;
  certificateUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BloodDonationSchema = new Schema<IBloodDonation>(
  {
    donationId: { type: String, required: true, unique: true },
    donorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bloodBankId: { type: Schema.Types.ObjectId, ref: 'BloodBank' },
    requestId: { type: Schema.Types.ObjectId, ref: 'BloodRequest' },
    donationDate: { type: Date, required: true },
    bloodType: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      required: true,
    },
    units: { type: Number, required: true, default: 1, min: 1 },
    status: {
      type: String,
      enum: ['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
      default: 'SCHEDULED',
    },
    hemoglobin: Number,
    weight: Number,
    notes: String,
    certificateUrl: String,
  },
  { timestamps: true }
);

BloodDonationSchema.index({ donorId: 1, donationDate: -1 });
BloodDonationSchema.index({ bloodBankId: 1, donationDate: -1 });
BloodDonationSchema.index({ status: 1 });

export default mongoose.model<IBloodDonation>('BloodDonation', BloodDonationSchema);
