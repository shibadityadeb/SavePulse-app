import mongoose, { Document, Schema } from 'mongoose';
import { BloodType } from './User';

export interface IInventoryItem {
  bloodType: BloodType;
  units: number;
  lastUpdated: Date;
  expiringUnits: number;
  reservedUnits: number;
}

export interface IOperatingHours {
  day: string;
  open: string;
  close: string;
  isClosed: boolean;
}

export interface IBloodBank extends Document {
  bankId: string;
  name: string;
  adminId?: mongoose.Types.ObjectId;
  location: {
    type: 'Point';
    coordinates: [number, number];
    address: string;
    city: string;
    state: string;
    country: string;
  };
  phone: string;
  email: string;
  website?: string;
  licenseNumber: string;
  inventory: IInventoryItem[];
  operatingHours: IOperatingHours[];
  facilities: string[];
  rating: number;
  ratingCount: number;
  isActive: boolean;
  appointmentSlots: number;
  bookedSlots: number;
  emergencyService: boolean;
  createdAt: Date;
  updatedAt: Date;
  getInventoryByType(bloodType: BloodType): IInventoryItem | undefined;
}

const InventorySchema = new Schema<IInventoryItem>(
  {
    bloodType: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      required: true,
    },
    units: { type: Number, default: 0, min: 0 },
    lastUpdated: { type: Date, default: Date.now },
    expiringUnits: { type: Number, default: 0 },
    reservedUnits: { type: Number, default: 0 },
  },
  { _id: false }
);

const OperatingHoursSchema = new Schema<IOperatingHours>(
  {
    day: { type: String, required: true },
    open: { type: String, default: '08:00' },
    close: { type: String, default: '18:00' },
    isClosed: { type: Boolean, default: false },
  },
  { _id: false }
);

const BloodBankSchema = new Schema<IBloodBank>(
  {
    bankId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    adminId: { type: Schema.Types.ObjectId, ref: 'User' },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
      address: { type: String, required: true },
      city: { type: String, required: true },
      state: String,
      country: { type: String, default: 'India' },
    },
    phone: { type: String, required: true },
    email: { type: String, required: true },
    website: String,
    licenseNumber: { type: String, required: true },
    inventory: [InventorySchema],
    operatingHours: [OperatingHoursSchema],
    facilities: [String],
    rating: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    appointmentSlots: { type: Number, default: 20 },
    bookedSlots: { type: Number, default: 0 },
    emergencyService: { type: Boolean, default: false },
  },
  { timestamps: true }
);

BloodBankSchema.index({ location: '2dsphere' });
BloodBankSchema.index({ 'inventory.bloodType': 1, 'inventory.units': 1 });

BloodBankSchema.methods.getInventoryByType = function (bloodType: BloodType) {
  return this.inventory.find((item: IInventoryItem) => item.bloodType === bloodType);
};

export default mongoose.model<IBloodBank>('BloodBank', BloodBankSchema);
