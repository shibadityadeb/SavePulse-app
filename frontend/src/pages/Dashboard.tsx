import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Droplets, MapPin, Bell, Clock, TrendingUp, Heart, AlertCircle, Award } from 'lucide-react';
import { useAppSelector } from '../hooks/useAppDispatch';
import { useGeolocation } from '../hooks/useGeolocation';
import { requestApi, donorApi } from '../services/api';
import { Card, CardBody } from '../components/ui/Card';
import { BloodTypeBadge } from '../components/ui/BloodTypeBadge';
import { UrgencyBadge } from '../components/ui/UrgencyBadge';
import { Button } from '../components/ui/Button';
import { BloodRequest, BloodBank } from '../types';
import { formatRelativeTime, formatTimeRemaining, BADGE_COLORS } from '../utils';

const StatCard = ({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color: string;
}) => (
  <Card>
    <CardBody className="flex items-center gap-4">
      <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="h-6 w-6 text-white" />
      </div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        {sub && <p className="text-xs text-gray-400">{sub}</p>}
      </div>
    </CardBody>
  </Card>
);

export const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAppSelector((s) => s.auth);
  const { lat, lng } = useGeolocation();
  const [nearbyRequests, setNearbyRequests] = useState<BloodRequest[]>([]);
  const [nearbyBanks, setNearbyBanks] = useState<BloodBank[]>([]);
  const [nearbyDonors, setNearbyDonors] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!lat || !lng) return;
    const fetchData = async () => {
      try {
        setLoading(false);
        const [reqRes, bankRes] = await Promise.allSettled([
          requestApi.getNearby({ lat, lng, radius: 50 }),
          donorApi.getNearby({ lat, lng, radius: 25 }),
        ]);

        if (reqRes.status === 'fulfilled') setNearbyRequests(reqRes.value.data.requests?.slice(0, 5) || []);
        if (bankRes.status === 'fulfilled') setNearbyDonors(bankRes.value.data.count || 0);
      } catch { /* ignore */ }
    };
    fetchData();
  }, [lat, lng]);

  const criticalRequests = nearbyRequests.filter((r) => r.urgencyLevel === 'CRITICAL');

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'},{' '}
            {user?.fullName?.split(' ')[0]}!
          </h1>
          <p className="text-gray-500 mt-0.5">
            {criticalRequests.length > 0
              ? `${criticalRequests.length} critical blood request${criticalRequests.length > 1 ? 's' : ''} nearby`
              : 'Monitoring your area for blood requests'}
          </p>
        </div>
        {user?.bloodType && <BloodTypeBadge type={user.bloodType} size="lg" />}
      </div>

      {/* Critical alert banner */}
      {criticalRequests.length > 0 && (
        <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 flex items-center gap-3 animate-pulse-fast">
          <div className="h-10 w-10 rounded-full bg-red-600 flex items-center justify-center flex-shrink-0">
            <AlertCircle className="h-5 w-5 text-white" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-red-900">Emergency Alert</p>
            <p className="text-sm text-red-700">
              {criticalRequests[0].bloodType} blood critically needed at {criticalRequests[0].hospital}
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => navigate(user?.userType === 'donor' ? '/donate' : `/requests/${criticalRequests[0]._id}`)}
          >
            {user?.userType === 'donor' ? 'Help Now' : 'View'}
          </Button>
        </div>
      )}

      {/* Stats */}
      {user?.userType === 'donor' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Heart} label="Donations" value={user.donationCount} sub="lifetime" color="bg-primary-600" />
          <StatCard icon={Activity} label="Available Donors" value={nearbyDonors} sub="nearby" color="bg-blue-600" />
          <StatCard icon={Droplets} label="Requests Nearby" value={nearbyRequests.length} sub="active" color="bg-orange-500" />
          <StatCard icon={Award} label="Badges" value={user.badges.length} sub="earned" color="bg-purple-600" />
        </div>
      )}

      {user?.userType === 'receiver' || user?.userType === 'hospital' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Activity} label="Active Donors" value={nearbyDonors} sub="available now" color="bg-green-600" />
          <StatCard icon={Droplets} label="Open Requests" value={nearbyRequests.length} sub="nearby" color="bg-orange-500" />
          <StatCard icon={MapPin} label="Blood Banks" value={nearbyBanks.length} sub="near you" color="bg-blue-600" />
          <StatCard icon={Clock} label="Avg Response" value="<30m" sub="critical cases" color="bg-primary-600" />
        </div>
      ) : null}

      {/* Quick actions */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {user?.userType === 'donor' && (
            <>
              <button
                onClick={() => navigate('/donate')}
                className="flex flex-col items-center gap-2 p-4 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors"
              >
                <Droplets className="h-7 w-7" />
                <span className="text-sm font-medium">Toggle Availability</span>
              </button>
              <button
                onClick={() => navigate('/map')}
                className="flex flex-col items-center gap-2 p-4 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-gray-700"
              >
                <MapPin className="h-7 w-7 text-blue-600" />
                <span className="text-sm font-medium">Find Blood Banks</span>
              </button>
            </>
          )}
          {(user?.userType === 'receiver' || user?.userType === 'hospital') && (
            <>
              <button
                onClick={() => navigate('/request')}
                className="flex flex-col items-center gap-2 p-4 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors"
              >
                <AlertCircle className="h-7 w-7" />
                <span className="text-sm font-medium">Emergency Request</span>
              </button>
              <button
                onClick={() => navigate('/map')}
                className="flex flex-col items-center gap-2 p-4 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-gray-700"
              >
                <MapPin className="h-7 w-7 text-blue-600" />
                <span className="text-sm font-medium">Donor Map</span>
              </button>
            </>
          )}
          <button
            onClick={() => navigate('/notifications')}
            className="flex flex-col items-center gap-2 p-4 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-gray-700"
          >
            <Bell className="h-7 w-7 text-orange-500" />
            <span className="text-sm font-medium">Notifications</span>
          </button>
          <button
            onClick={() => navigate('/map')}
            className="flex flex-col items-center gap-2 p-4 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-gray-700"
          >
            <TrendingUp className="h-7 w-7 text-green-600" />
            <span className="text-sm font-medium">Live Map</span>
          </button>
        </div>
      </div>

      {/* Nearby requests */}
      {nearbyRequests.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-gray-900">Active Requests Nearby</h2>
            <button onClick={() => navigate('/map')} className="text-sm text-primary-600 hover:underline">
              View on map
            </button>
          </div>
          <div className="space-y-3">
            {nearbyRequests.map((req) => (
              <Card key={req._id} hover onClick={() => navigate(`/requests/${req._id}`)}>
                <CardBody className="flex items-center gap-4">
                  <div className="flex-shrink-0">
                    <BloodTypeBadge type={req.bloodType} size="lg" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <UrgencyBadge level={req.urgencyLevel} size="sm" pulse={req.urgencyLevel === 'CRITICAL'} />
                      <span className="text-sm font-medium text-gray-900 truncate">{req.hospital}</span>
                    </div>
                    <p className="text-xs text-gray-500">
                      {req.unitsNeeded - req.unitsCommitted} of {req.unitsNeeded} units still needed •{' '}
                      {formatTimeRemaining(req.expiresAt)}
                    </p>
                  </div>
                  <span className="text-xs text-gray-400 flex-shrink-0">{formatRelativeTime(req.createdAt)}</span>
                </CardBody>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Badges */}
      {user?.userType === 'donor' && user.badges.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Your Badges</h2>
          <div className="flex flex-wrap gap-2">
            {user.badges.map((badge) => (
              <span
                key={badge}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${BADGE_COLORS[badge] || 'bg-gray-100 text-gray-800'}`}
              >
                <Award className="h-3.5 w-3.5" /> {badge}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
