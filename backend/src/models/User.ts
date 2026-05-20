import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type UserType = 'donor' | 'receiver' | 'blood_bank_admin' | 'hospital';

export interface ILocation {
  type: 'Point';
  coordinates: [number, number]; // [lng, lat]
  address?: string;
  city?: string;
  state?: string;
  country?: string;
}

export interface IUser extends Document {
  email: string;
  phone: string;
  password: string;
  userType: UserType;
  fullName: string;
  bloodType: BloodType;
  dateOfBirth?: Date;
  location: ILocation;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isDonorAvailable: boolean;
  lastDonationDate?: Date;
  donationCount: number;
  rating: number;
  ratingCount: number;
  fcmToken?: string;
  emergencyContact?: {
    name: string;
    phone: string;
    relation: string;
  };
  healthStatus?: {
    weight?: number;
    hemoglobin?: number;
    lastCheckup?: Date;
    conditions?: string[];
  };
  badges: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(password: string): Promise<boolean>;
  canDonate(): boolean;
  nextEligibleDate(): Date | null;
}

const LocationSchema = new Schema<ILocation>(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true, default: [0, 0] },
    address: String,
    city: String,
    state: String,
    country: String,
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    userType: {
      type: String,
      enum: ['donor', 'receiver', 'blood_bank_admin', 'hospital'],
      required: true,
    },
    fullName: { type: String, required: true, trim: true },
    bloodType: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      required: true,
    },
    dateOfBirth: Date,
    location: { type: LocationSchema, required: true },
    isEmailVerified: { type: Boolean, default: false },
    isPhoneVerified: { type: Boolean, default: false },
    isDonorAvailable: { type: Boolean, default: false },
    lastDonationDate: Date,
    donationCount: { type: Number, default: 0 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0 },
    fcmToken: String,
    emergencyContact: {
      name: String,
      phone: String,
      relation: String,
    },
    healthStatus: {
      weight: Number,
      hemoglobin: Number,
      lastCheckup: Date,
      conditions: [String],
    },
    badges: [String],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

UserSchema.index({ location: '2dsphere' });
UserSchema.index({ bloodType: 1, isDonorAvailable: 1 });
UserSchema.index({ userType: 1, isActive: 1 });

UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

UserSchema.methods.comparePassword = async function (password: string): Promise<boolean> {
  return bcrypt.compare(password, this.password);
};

UserSchema.methods.canDonate = function (): boolean {
  if (!this.lastDonationDate) return true;
  const daysSinceLast = Math.floor(
    (Date.now() - this.lastDonationDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  return daysSinceLast >= 56;
};

UserSchema.methods.nextEligibleDate = function (): Date | null {
  if (!this.lastDonationDate) return null;
  const next = new Date(this.lastDonationDate);
  next.setDate(next.getDate() + 56);
  return next;
};

UserSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

export default mongoose.model<IUser>('User', UserSchema);
