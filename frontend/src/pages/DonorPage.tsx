import { useState, useEffect } from 'react';
import { Power, Heart, Clock, Award, AlertCircle, CheckCircle2, MapPin, Droplets } from 'lucide-react';
import { useAppSelector, useAppDispatch } from '../hooks/useAppDispatch';
import { updateUser } from '../store/slices/authSlice';
import { useGeolocation } from '../hooks/useGeolocation';
import { donorApi, requestApi } from '../services/api';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { BloodTypeBadge } from '../components/ui/BloodTypeBadge';
import { UrgencyBadge } from '../components/ui/UrgencyBadge';
import { BloodRequest } from '../types';
import { formatDate, formatRelativeTime, formatTimeRemaining, BADGE_COLORS } from '../utils';
import toast from 'react-hot-toast';

const HealthChecklist = ({ onComplete }: { onComplete: () => void }) => {
  const questions = [
    'I am at least 18 years old and weigh over 45 kg',
    'I have not donated blood in the last 56 days',
    'I am not taking any antibiotics or blood thinners',
    'I do not have a fever or active infection',
    'I feel healthy and well-rested',
  ];
  const [checked, setChecked] = useState<boolean[]>(new Array(questions.length).fill(false));
  const toggle = (i: number) => setChecked((c) => { const n = [...c]; n[i] = !n[i]; return n; });
  const allChecked = checked.every(Boolean);

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">Please confirm before marking yourself available:</p>
      <div className="space-y-3">
        {questions.map((q, i) => (
          <label key={i} className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" checked={checked[i]} onChange={() => toggle(i)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-600" />
            <span className="text-sm text-gray-700">{q}</span>
          </label>
        ))}
      </div>
      <Button onClick={onComplete} disabled={!allChecked} className="w-full">
        Confirm &amp; Go Live
      </Button>
    </div>
  );
};

const RequestCard = ({ request, onAccept }: { request: BloodRequest; onAccept: (id: string) => void }) => {
  const [responding, setResponding] = useState(false);

  const handleAccept = async () => {
    setResponding(true);
    try {
      await requestApi.respond(request._id, { action: 'accept', unitsCommitted: 1 });
      toast.success('Accepted! The receiver has been notified.');
      onAccept(request._id);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Failed to respond');
    } finally {
      setResponding(false);
    }
  };

  return (
    <Card>
      <CardBody>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <BloodTypeBadge type={request.bloodType} size="lg" />
            <div>
              <div className="flex items-center gap-2 mb-1">
                <UrgencyBadge level={request.urgencyLevel} pulse={request.urgencyLevel === 'CRITICAL'} />
                <span className="text-sm font-medium text-gray-900">{request.hospital}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <MapPin className="h-3.5 w-3.5" />
                <span>{request.location.city || request.location.address}</span>
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                <span><Droplets className="h-3 w-3 inline mr-0.5" />{request.unitsNeeded - request.unitsCommitted} units needed</span>
                <span><Clock className="h-3 w-3 inline mr-0.5" />{formatTimeRemaining(request.expiresAt)}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Button size="sm" loading={responding} onClick={handleAccept}>Accept</Button>
            <Button size="sm" variant="ghost">Decline</Button>
          </div>
        </div>
      </CardBody>
    </Card>
  );
};

export const DonorPage = () => {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { lat, lng } = useGeolocation(true);
  const [toggling, setToggling] = useState(false);
  const [showHealthCheck, setShowHealthCheck] = useState(false);
  const [nearbyRequests, setNearbyRequests] = useState<BloodRequest[]>([]);
  const [history, setHistory] = useState<{
    donationCount: number; lastDonationDate?: string;
    canDonate: boolean; nextEligibleDate?: string; badges: string[];
  } | null>(null);

  useEffect(() => {
    if (!lat || !lng) return;
    requestApi.getNearby({ lat, lng, radius: 50 }).then((r) => setNearbyRequests(r.data.requests || [])).catch(() => {});
    donorApi.getHistory().then((r) => setHistory(r.data.stats)).catch(() => {});
  }, [lat, lng]);

  const handleToggleOff = async () => {
    setToggling(true);
    try {
      await donorApi.toggleAvailability({ available: false });
      dispatch(updateUser({ isDonorAvailable: false }));
      toast.success('You are now offline');
    } catch { toast.error('Failed to update'); } finally { setToggling(false); }
  };

  const handleConfirmAvailable = async () => {
    if (!lat || !lng) { toast.error('Location required'); return; }
    setToggling(true);
    setShowHealthCheck(false);
    try {
      await donorApi.toggleAvailability({ available: true, location: { coordinates: [lng, lat] } });
      dispatch(updateUser({ isDonorAvailable: true }));
      toast.success('You are now live! Receivers can see you.');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string; nextEligibleDate?: string } } };
      toast.error(e.response?.data?.message || 'Failed to update availability');
    } finally { setToggling(false); }
  };

  const handleDismissRequest = (id: string) => {
    setNearbyRequests((prev) => prev.filter((r) => r._id !== id));
  };

  const matchingRequests = nearbyRequests.filter((r) =>
    r.status === 'ACTIVE' || r.status === 'PARTIALLY_FULFILLED'
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Donor Dashboard</h1>
        <p className="text-gray-500">Manage your availability and help save lives</p>
      </div>

      {/* Main availability toggle */}
      <Card>
        <CardBody className="py-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className={`relative h-24 w-24 rounded-full flex items-center justify-center flex-shrink-0 ${
              user?.isDonorAvailable ? 'bg-green-100' : 'bg-gray-100'
            }`}>
              <Power className={`h-12 w-12 ${user?.isDonorAvailable ? 'text-green-600' : 'text-gray-400'}`} />
              {user?.isDonorAvailable && (
                <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-green-500 border-2 border-white animate-ping" />
              )}
            </div>
            <div className="flex-1 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2 mb-1">
                <h2 className="text-xl font-bold text-gray-900">
                  {user?.isDonorAvailable ? 'Available to Donate' : 'Currently Offline'}
                </h2>
                {user?.bloodType && <BloodTypeBadge type={user.bloodType} />}
              </div>
              <p className="text-sm text-gray-500 mb-4">
                {user?.isDonorAvailable
                  ? 'You are visible to receivers and blood banks in your area.'
                  : "Toggle ON to let receivers know you're available to donate."}
              </p>
              {user?.isDonorAvailable ? (
                <Button variant="secondary" onClick={handleToggleOff} loading={toggling}>
                  <Power className="h-4 w-4" /> Go Offline
                </Button>
              ) : (
                <Button onClick={() => setShowHealthCheck(true)} loading={toggling}>
                  <Power className="h-4 w-4" /> Go Live
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center p-3 bg-gray-50 rounded-xl">
                <p className="text-2xl font-bold text-primary-600">{user?.donationCount || 0}</p>
                <p className="text-xs text-gray-500">Donations</p>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded-xl">
                <p className="text-2xl font-bold text-orange-600">{matchingRequests.length}</p>
                <p className="text-xs text-gray-500">Requests</p>
              </div>
            </div>
          </div>

          {showHealthCheck && (
            <div className="mt-6 pt-6 border-t border-gray-100">
              <h3 className="font-semibold text-gray-900 mb-4">Health Eligibility Check</h3>
              <HealthChecklist onComplete={handleConfirmAvailable} />
              <button onClick={() => setShowHealthCheck(false)} className="text-sm text-gray-500 mt-3 hover:underline block">Cancel</button>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardBody className="flex items-center gap-3">
            {history?.canDonate
              ? <CheckCircle2 className="h-8 w-8 text-green-500 flex-shrink-0" />
              : <Clock className="h-8 w-8 text-orange-500 flex-shrink-0" />
            }
            <div>
              <p className="font-medium text-gray-900">{history?.canDonate ? 'Eligible to Donate' : 'Not Yet Eligible'}</p>
              <p className="text-xs text-gray-500">
                {history?.canDonate ? 'You can donate today'
                  : history?.nextEligibleDate ? `Next: ${formatDate(history.nextEligibleDate)}` : 'Checking...'}
              </p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-3">
            <Heart className="h-8 w-8 text-primary-500 flex-shrink-0" />
            <div>
              <p className="font-medium text-gray-900">{history?.donationCount || 0} Donations</p>
              <p className="text-xs text-gray-500">
                Last: {history?.lastDonationDate ? formatDate(history.lastDonationDate) : 'Never'}
              </p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-3">
            <Award className="h-8 w-8 text-purple-500 flex-shrink-0" />
            <div>
              <p className="font-medium text-gray-900">{history?.badges?.length || 0} Badges</p>
              <p className="text-xs text-gray-500">Earned through donations</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Nearby requests */}
      {matchingRequests.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-3">
            Blood Requests Nearby — {user?.bloodType}
          </h2>
          <div className="space-y-3">
            {matchingRequests.map((req) => (
              <RequestCard key={req._id} request={req} onAccept={handleDismissRequest} />
            ))}
          </div>
        </div>
      )}

      {user?.isDonorAvailable && matchingRequests.length === 0 && (
        <Card>
          <CardBody className="text-center py-8">
            <AlertCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No active requests nearby. You'll be notified when someone needs your blood type.</p>
          </CardBody>
        </Card>
      )}

      {/* Badges */}
      {user?.badges && user.badges.length > 0 && (
        <Card>
          <CardHeader><h2 className="font-semibold text-gray-900">Your Achievements</h2></CardHeader>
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
    </div>
  );
};
