import { BloodType, UrgencyLevel } from '../types';

export const BLOOD_TYPES: BloodType[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const URGENCY_CONFIG: Record<UrgencyLevel, { label: string; color: string; bg: string; border: string; text: string; dot: string }> = {
  CRITICAL: { label: 'Critical', color: 'red', bg: 'bg-red-600', border: 'border-red-600', text: 'text-red-600', dot: 'bg-red-600' },
  HIGH: { label: 'High', color: 'orange', bg: 'bg-orange-500', border: 'border-orange-500', text: 'text-orange-600', dot: 'bg-orange-500' },
  MODERATE: { label: 'Moderate', color: 'yellow', bg: 'bg-yellow-500', border: 'border-yellow-500', text: 'text-yellow-600', dot: 'bg-yellow-500' },
  LOW: { label: 'Low', color: 'green', bg: 'bg-green-500', border: 'border-green-500', text: 'text-green-600', dot: 'bg-green-500' },
};

export const BLOOD_TYPE_COLORS: Record<BloodType, string> = {
  'A+': 'bg-red-100 text-red-800',
  'A-': 'bg-red-200 text-red-900',
  'B+': 'bg-blue-100 text-blue-800',
  'B-': 'bg-blue-200 text-blue-900',
  'AB+': 'bg-purple-100 text-purple-800',
  'AB-': 'bg-purple-200 text-purple-900',
  'O+': 'bg-green-100 text-green-800',
  'O-': 'bg-green-200 text-green-900',
};

export const BADGE_COLORS: Record<string, string> = {
  'First Donation': 'bg-yellow-100 text-yellow-800',
  'Regular Donor': 'bg-blue-100 text-blue-800',
  'Super Donor': 'bg-purple-100 text-purple-800',
  'Emergency Hero': 'bg-red-100 text-red-800',
};

export const formatDate = (date: string | Date): string => {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date));
};

export const formatRelativeTime = (date: string | Date): string => {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

export const formatTimeRemaining = (expiresAt: string): string => {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const hours = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (hours > 0) return `${hours}h ${mins}m remaining`;
  return `${mins}m remaining`;
};

export const getDistanceKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};
