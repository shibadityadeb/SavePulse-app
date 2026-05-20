export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type UserType = 'donor' | 'receiver' | 'blood_bank_admin' | 'hospital';
export type UrgencyLevel = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
export type RequestStatus = 'ACTIVE' | 'PARTIALLY_FULFILLED' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';

export interface Location {
  type: 'Point';
  coordinates: [number, number]; // [lng, lat]
  address?: string;
  city?: string;
  state?: string;
  country?: string;
}

export interface User {
  id: string;
  email: string;
  phone: string;
  fullName: string;
  bloodType: BloodType;
  userType: UserType;
  location: Location;
  isDonorAvailable: boolean;
  lastDonationDate?: string;
  donationCount: number;
  rating: number;
  ratingCount: number;
  badges: string[];
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  emergencyContact?: { name: string; phone: string; relation: string };
  healthStatus?: { weight?: number; hemoglobin?: number; lastCheckup?: string; conditions?: string[] };
  createdAt: string;
}

export interface AcceptedDonor {
  donorId: User;
  acceptedAt: string;
  status: 'ACCEPTED' | 'COMPLETED' | 'CANCELLED';
  unitsCommitted: number;
}

export interface BloodRequest {
  _id: string;
  requestId: string;
  receiverId: User;
  bloodType: BloodType;
  unitsNeeded: number;
  unitsCommitted: number;
  urgencyLevel: UrgencyLevel;
  location: Location;
  hospital: string;
  contactName: string;
  contactPhone: string;
  patientName?: string;
  medicalNotes?: string;
  status: RequestStatus;
  acceptedDonors: AcceptedDonor[];
  broadcastRadius: number;
  expiresAt: string;
  fulfilledAt?: string;
  createdAt: string;
}

export interface InventoryItem {
  bloodType: BloodType;
  units: number;
  lastUpdated: string;
  expiringUnits: number;
  reservedUnits: number;
}

export interface OperatingHours {
  day: string;
  open: string;
  close: string;
  isClosed: boolean;
}

export interface BloodBank {
  _id: string;
  bankId: string;
  name: string;
  location: Location;
  phone: string;
  email: string;
  website?: string;
  inventory: InventoryItem[];
  operatingHours: OperatingHours[];
  facilities: string[];
  rating: number;
  ratingCount: number;
  isActive: boolean;
  appointmentSlots: number;
  bookedSlots: number;
  emergencyService: boolean;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  relatedId?: string;
  relatedType?: string;
  read: boolean;
  createdAt: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}
