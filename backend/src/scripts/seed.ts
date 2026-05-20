import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User';
import BloodBank from '../models/BloodBank';
import { v4 as uuidv4 } from 'uuid';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

// Pune, India coordinates for demo
const BASE_LAT = 18.5204;
const BASE_LNG = 73.8567;

function randomOffset() {
  return (Math.random() - 0.5) * 0.2;
}

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/savepulse');
  console.log('Connected to MongoDB');

  await User.deleteMany({});
  await BloodBank.deleteMany({});

  // Create donors
  const donors = [];
  const donorNames = ['Rahul Sharma', 'Priya Singh', 'Amit Kumar', 'Sneha Patel', 'Vikram Rao',
    'Anjali Nair', 'Deepak Joshi', 'Kavita Mehta', 'Sanjay Gupta', 'Pooja Verma'];

  for (let i = 0; i < 10; i++) {
    donors.push({
      email: `donor${i + 1}@savepulse.demo`,
      phone: `+91900000${String(i + 1).padStart(4, '0')}`,
      password: 'demo1234',
      userType: 'donor' as const,
      fullName: donorNames[i],
      bloodType: BLOOD_TYPES[i % 8],
      location: {
        type: 'Point' as const,
        coordinates: [BASE_LNG + randomOffset(), BASE_LAT + randomOffset()] as [number, number],
        address: `${100 + i} Demo Street`,
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
      },
      isDonorAvailable: i < 7,
      donationCount: Math.floor(Math.random() * 15),
      lastDonationDate: i % 3 === 0 ? new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) : undefined,
      rating: 4 + Math.random(),
      ratingCount: Math.floor(Math.random() * 10),
      badges: i < 5 ? ['Regular Donor'] : [],
      isEmailVerified: true,
      isPhoneVerified: true,
    });
  }

  // Create receivers
  const receivers = [
    {
      email: 'receiver1@savepulse.demo',
      phone: '+919100000001',
      password: 'demo1234',
      userType: 'receiver' as const,
      fullName: 'Meena Kapoor',
      bloodType: 'O+' as const,
      location: {
        type: 'Point' as const,
        coordinates: [BASE_LNG, BASE_LAT] as [number, number],
        address: 'Ruby Hall Clinic, Pune',
        city: 'Pune', state: 'Maharashtra', country: 'India',
      },
      isEmailVerified: true,
      isPhoneVerified: true,
    },
    {
      email: 'hospital1@savepulse.demo',
      phone: '+919100000002',
      password: 'demo1234',
      userType: 'hospital' as const,
      fullName: 'KEM Hospital Pune',
      bloodType: 'O+' as const,
      location: {
        type: 'Point' as const,
        coordinates: [BASE_LNG + 0.05, BASE_LAT + 0.03] as [number, number],
        address: 'Rasta Peth, Pune 411011',
        city: 'Pune', state: 'Maharashtra', country: 'India',
      },
      isEmailVerified: true,
      isPhoneVerified: true,
    },
  ];

  // Create blood bank admin
  const admin = {
    email: 'bbadmin@savepulse.demo',
    phone: '+919200000001',
    password: 'demo1234',
    userType: 'blood_bank_admin' as const,
    fullName: 'Dr. Arjun Desai',
    bloodType: 'B+' as const,
    location: {
      type: 'Point' as const,
      coordinates: [BASE_LNG + 0.02, BASE_LAT + 0.01] as [number, number],
      address: '15 Medical Square, Pune',
      city: 'Pune', state: 'Maharashtra', country: 'India',
    },
    isEmailVerified: true,
    isPhoneVerified: true,
  };

  const allUsers = await User.insertMany([...donors, ...receivers, admin]);
  const adminUser = allUsers[allUsers.length - 1];
  console.log(`Created ${allUsers.length} users`);

  // Create blood banks
  const banks = [
    {
      bankId: uuidv4(),
      name: 'Pune Central Blood Bank',
      adminId: adminUser._id,
      phone: '+912025551001',
      email: 'central@punebloodbank.org',
      licenseNumber: 'BB-MH-2023-001',
      location: {
        type: 'Point' as const,
        coordinates: [BASE_LNG, BASE_LAT + 0.02] as [number, number],
        address: '1 Shankar Seth Road',
        city: 'Pune', state: 'Maharashtra', country: 'India',
      },
      inventory: BLOOD_TYPES.map((bt) => ({
        bloodType: bt,
        units: Math.floor(Math.random() * 40) + 5,
        lastUpdated: new Date(),
        expiringUnits: Math.floor(Math.random() * 3),
        reservedUnits: 0,
      })),
      operatingHours: ['Monday','Tuesday','Wednesday','Thursday','Friday'].map((day) => ({
        day, open: '08:00', close: '20:00', isClosed: false,
      })).concat([
        { day: 'Saturday', open: '09:00', close: '17:00', isClosed: false },
        { day: 'Sunday', open: '10:00', close: '14:00', isClosed: false },
      ]),
      facilities: ['24/7 Emergency', 'Component Separation', 'Blood Testing', 'Apheresis'],
      emergencyService: true,
      appointmentSlots: 30,
      bookedSlots: 12,
      rating: 4.6,
      ratingCount: 89,
    },
    {
      bankId: uuidv4(),
      name: 'Sassoon Blood Center',
      phone: '+912025551002',
      email: 'info@sassoonblood.org',
      licenseNumber: 'BB-MH-2023-002',
      location: {
        type: 'Point' as const,
        coordinates: [BASE_LNG + 0.04, BASE_LAT - 0.03] as [number, number],
        address: 'Sassoon Road, Pune',
        city: 'Pune', state: 'Maharashtra', country: 'India',
      },
      inventory: BLOOD_TYPES.map((bt) => ({
        bloodType: bt,
        units: bt === 'O-' ? 2 : Math.floor(Math.random() * 25) + 3,
        lastUpdated: new Date(),
        expiringUnits: 0,
        reservedUnits: 0,
      })),
      operatingHours: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((day) => ({
        day, open: '09:00', close: '17:00', isClosed: false,
      })).concat([
        { day: 'Sunday', open: '09:00', close: '12:00', isClosed: false },
      ]),
      facilities: ['Blood Testing', 'Component Separation'],
      emergencyService: false,
      appointmentSlots: 20,
      bookedSlots: 5,
      rating: 4.2,
      ratingCount: 45,
    },
  ];

  await BloodBank.insertMany(banks);
  console.log(`Created ${banks.length} blood banks`);

  console.log('\n=== Demo Credentials ===');
  console.log('Donor:         donor1@savepulse.demo / demo1234');
  console.log('Receiver:      receiver1@savepulse.demo / demo1234');
  console.log('Hospital:      hospital1@savepulse.demo / demo1234');
  console.log('Blood Bank:    bbadmin@savepulse.demo / demo1234');
  console.log('========================\n');

  await mongoose.disconnect();
  console.log('Seed complete!');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
