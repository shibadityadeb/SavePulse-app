import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Droplets, User, Mail, Phone, Lock } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../hooks/useAppDispatch';
import { registerUser } from '../store/slices/authSlice';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { BLOOD_TYPES } from '../utils';
import toast from 'react-hot-toast';

export const Register = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { isLoading } = useAppSelector((s) => s.auth);

  const [form, setForm] = useState({
    fullName: '', email: '', phone: '', password: '',
    bloodType: '', userType: '',
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.bloodType || !form.userType) {
      toast.error('Please select blood type and account type');
      return;
    }

    // Get rough geolocation
    let coords: [number, number] = [73.8567, 18.5204]; // Pune default
    try {
      const pos = await new Promise<GeolocationPosition>((res, rej) =>
        navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
      );
      coords = [pos.coords.longitude, pos.coords.latitude];
    } catch { /* use default */ }

    const result = await dispatch(registerUser({
      ...form,
      location: {
        coordinates: coords,
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
      },
    }));

    if (registerUser.fulfilled.match(result)) {
      toast.success('Account created! Welcome to SavePulse.');
      navigate('/dashboard');
    } else {
      toast.error(result.payload as string || 'Registration failed');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-red-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600 mb-3 shadow-lg">
            <Droplets className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            Save<span className="text-primary-600">Pulse</span>
          </h1>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Create your account</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name"
              value={form.fullName}
              onChange={(e) => set('fullName', e.target.value)}
              placeholder="Rahul Sharma"
              leftIcon={<User className="h-4 w-4" />}
              required
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="you@example.com"
              leftIcon={<Mail className="h-4 w-4" />}
              required
            />
            <Input
              label="Phone"
              type="tel"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder="+91 9000000000"
              leftIcon={<Phone className="h-4 w-4" />}
              required
            />
            <Input
              label="Password"
              type="password"
              value={form.password}
              onChange={(e) => set('password', e.target.value)}
              placeholder="Min. 6 characters"
              leftIcon={<Lock className="h-4 w-4" />}
              required
              minLength={6}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Blood Type"
                value={form.bloodType}
                onChange={(e) => set('bloodType', e.target.value)}
                options={BLOOD_TYPES.map((t) => ({ value: t, label: t }))}
                placeholder="Select..."
                required
              />
              <Select
                label="Account Type"
                value={form.userType}
                onChange={(e) => set('userType', e.target.value)}
                options={[
                  { value: 'donor', label: 'Donor' },
                  { value: 'receiver', label: 'Receiver/Patient' },
                  { value: 'hospital', label: 'Hospital' },
                  { value: 'blood_bank_admin', label: 'Blood Bank' },
                ]}
                placeholder="Select..."
                required
              />
            </div>

            <Button type="submit" loading={isLoading} size="lg" className="w-full mt-2">
              Create Account
            </Button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-4">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
