import { useState } from 'react';
import { User, Mail, Phone, MapPin, Award, Heart, Star, Calendar } from 'lucide-react';
import { useAppSelector, useAppDispatch } from '../hooks/useAppDispatch';
import { updateUser } from '../store/slices/authSlice';
import { authApi } from '../services/api';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { BloodTypeBadge } from '../components/ui/BloodTypeBadge';
import { formatDate, BADGE_COLORS } from '../utils';
import toast from 'react-hot-toast';

export const Profile = () => {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await authApi.updateProfile(form);
      dispatch(updateUser(res.data.user));
      setEditing(false);
      toast.success('Profile updated');
    } catch { toast.error('Failed to update profile'); } finally { setSaving(false); }
  };

  if (!user) return null;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Your Profile</h1>

      {/* Profile header */}
      <Card>
        <CardBody>
          <div className="flex items-start gap-5">
            <div className="h-20 w-20 rounded-2xl bg-primary-100 flex items-center justify-center flex-shrink-0">
              <span className="text-3xl font-bold text-primary-700">{user.fullName?.charAt(0)}</span>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-1">
                <h2 className="text-xl font-bold text-gray-900">{user.fullName}</h2>
                <BloodTypeBadge type={user.bloodType} />
              </div>
              <p className="text-gray-500 capitalize mb-2">{user.userType.replace('_', ' ')}</p>
              <div className="flex flex-wrap gap-3 text-sm text-gray-500">
                <span className="flex items-center gap-1"><Mail className="h-4 w-4" />{user.email}</span>
                <span className="flex items-center gap-1"><Phone className="h-4 w-4" />{user.phone}</span>
                {user.location?.city && (
                  <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{user.location.city}</span>
                )}
              </div>
            </div>
            {!editing && (
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Edit</Button>
            )}
          </div>

          {editing && (
            <div className="mt-4 pt-4 border-t border-gray-100 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  value={form.fullName}
                  onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                />
                <Input
                  label="Phone"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSave} loading={saving}>Save Changes</Button>
                <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Donor stats */}
      {user.userType === 'donor' && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardBody className="text-center py-4">
                <Heart className="h-7 w-7 text-primary-600 mx-auto mb-1" />
                <p className="text-2xl font-bold text-gray-900">{user.donationCount}</p>
                <p className="text-xs text-gray-500">Donations</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="text-center py-4">
                <Star className="h-7 w-7 text-yellow-500 mx-auto mb-1" />
                <p className="text-2xl font-bold text-gray-900">{user.rating.toFixed(1)}</p>
                <p className="text-xs text-gray-500">Rating</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="text-center py-4">
                <Award className="h-7 w-7 text-purple-600 mx-auto mb-1" />
                <p className="text-2xl font-bold text-gray-900">{user.badges.length}</p>
                <p className="text-xs text-gray-500">Badges</p>
              </CardBody>
            </Card>
          </div>

          {user.lastDonationDate && (
            <Card>
              <CardBody className="flex items-center gap-3">
                <Calendar className="h-6 w-6 text-gray-400" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Last Donation</p>
                  <p className="text-sm text-gray-500">{formatDate(user.lastDonationDate)}</p>
                </div>
              </CardBody>
            </Card>
          )}

          {user.badges.length > 0 && (
            <Card>
              <CardHeader><h2 className="font-semibold text-gray-900">Achievements</h2></CardHeader>
              <CardBody>
                <div className="flex flex-wrap gap-2">
                  {user.badges.map((badge) => (
                    <span key={badge} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${BADGE_COLORS[badge] || 'bg-gray-100 text-gray-800'}`}>
                      <Award className="h-3.5 w-3.5" /> {badge}
                    </span>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}
        </>
      )}

      {/* Verification status */}
      <Card>
        <CardHeader><h2 className="font-semibold text-gray-900">Verification Status</h2></CardHeader>
        <CardBody className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-gray-400" />
              <span className="text-sm text-gray-700">Email Verification</span>
            </div>
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${user.isEmailVerified ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
              {user.isEmailVerified ? '✓ Verified' : 'Pending'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-gray-400" />
              <span className="text-sm text-gray-700">Phone Verification</span>
            </div>
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${user.isPhoneVerified ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
              {user.isPhoneVerified ? '✓ Verified' : 'Pending'}
            </span>
          </div>
        </CardBody>
      </Card>
    </div>
  );
};
