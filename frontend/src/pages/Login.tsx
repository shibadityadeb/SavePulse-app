import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Droplets, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../hooks/useAppDispatch';
import { loginUser } from '../store/slices/authSlice';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import toast from 'react-hot-toast';

export const Login = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { isLoading } = useAppSelector((s) => s.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const result = await dispatch(loginUser({ email, password }));
    if (loginUser.fulfilled.match(result)) {
      toast.success('Welcome back!');
      navigate('/dashboard');
    } else {
      toast.error(result.payload as string || 'Login failed');
    }
  };

  const fillDemo = (type: string) => {
    const creds: Record<string, [string, string]> = {
      donor: ['donor1@savepulse.demo', 'demo1234'],
      receiver: ['receiver1@savepulse.demo', 'demo1234'],
      hospital: ['hospital1@savepulse.demo', 'demo1234'],
      admin: ['bbadmin@savepulse.demo', 'demo1234'],
    };
    const [e, p] = creds[type];
    setEmail(e); setPassword(p);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-red-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-600 mb-4 shadow-lg">
            <Droplets className="h-9 w-9 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">
            Save<span className="text-primary-600">Pulse</span>
          </h1>
          <p className="text-gray-500 mt-1">Emergency Blood Donation Management</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Sign in to your account</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              leftIcon={<Mail className="h-4 w-4" />}
              required
            />
            <Input
              label="Password"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              leftIcon={<Lock className="h-4 w-4" />}
              rightIcon={
                <button type="button" onClick={() => setShowPw(!showPw)} className="pointer-events-auto">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              required
            />

            <Button type="submit" loading={isLoading} size="lg" className="w-full mt-2">
              Sign in
            </Button>
          </form>

          <div className="mt-4 text-center">
            <p className="text-sm text-gray-500">
              Don't have an account?{' '}
              <Link to="/register" className="text-primary-600 font-medium hover:underline">
                Sign up
              </Link>
            </p>
          </div>

          {/* Demo credentials */}
          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs font-medium text-gray-500 mb-2 text-center">Try demo accounts</p>
            <div className="grid grid-cols-2 gap-2">
              {['donor', 'receiver', 'hospital', 'admin'].map((type) => (
                <button
                  key={type}
                  onClick={() => fillDemo(type)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 hover:bg-gray-50 capitalize text-gray-600 transition-colors"
                >
                  {type === 'admin' ? 'Blood Bank' : type}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
