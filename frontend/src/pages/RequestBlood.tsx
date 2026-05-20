import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, MapPin, Phone, User, Droplets, FileText } from 'lucide-react';
import { useGeolocation } from '../hooks/useGeolocation';
import { requestApi } from '../services/api';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { UrgencyBadge } from '../components/ui/UrgencyBadge';
import { BLOOD_TYPES, URGENCY_CONFIG } from '../utils';
import { UrgencyLevel } from '../types';
import toast from 'react-hot-toast';

const URGENCY_DESCRIPTIONS: Record<UrgencyLevel, string> = {
  CRITICAL: 'Emergency surgery, severe trauma — broadcasts to ALL donors every 2 min',
  HIGH: 'Severe bleeding, major surgery — wider radius, 5-min rebroadcast',
  MODERATE: 'Planned surgery within 24h — normal radius broadcast',
  LOW: 'Routine transfusion — business hours notification',
};

export const RequestBlood = () => {
  const navigate = useNavigate();
  const { lat, lng } = useGeolocation();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    bloodType: '',
    unitsNeeded: '1',
    urgencyLevel: '' as UrgencyLevel | '',
    hospital: '',
    contactName: '',
    contactPhone: '',
    patientName: '',
    medicalNotes: '',
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.bloodType || !form.urgencyLevel) {
      toast.error('Please select blood type and urgency level');
      return;
    }

    if (!lat || !lng) {
      toast.error('Location access required to find nearby donors');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestApi.create({
        ...form,
        unitsNeeded: parseInt(form.unitsNeeded),
        location: {
          coordinates: [lng, lat],
          city: 'Current Location',
        },
      });

      toast.success('Blood request created! Notifying nearby donors...');
      navigate(`/requests/${res.data.request._id}`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Failed to create request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Emergency Blood Request</h1>
        <p className="text-gray-500">Your request will be broadcast to available donors immediately</p>
      </div>

      {/* Urgency selector */}
      <Card>
        <CardHeader>
          <h2 className="font-semibold text-gray-900">Select Urgency Level</h2>
        </CardHeader>
        <CardBody className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(Object.keys(URGENCY_CONFIG) as UrgencyLevel[]).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => set('urgencyLevel', level)}
              className={`p-4 rounded-xl border-2 text-left transition-all ${
                form.urgencyLevel === level
                  ? `${URGENCY_CONFIG[level].border} bg-gray-50`
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="mb-2">
                <UrgencyBadge level={level} pulse={level === 'CRITICAL'} />
              </div>
              <p className="text-xs text-gray-500">{URGENCY_DESCRIPTIONS[level]}</p>
            </button>
          ))}
        </CardBody>
      </Card>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-gray-900">Blood Requirements</h2>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Select
                label="Blood Type Required"
                value={form.bloodType}
                onChange={(e) => set('bloodType', e.target.value)}
                options={BLOOD_TYPES.map((t) => ({ value: t, label: t }))}
                placeholder="Select type..."
                required
              />
              <Input
                label="Units Needed"
                type="number"
                value={form.unitsNeeded}
                onChange={(e) => set('unitsNeeded', e.target.value)}
                min={1}
                max={50}
                leftIcon={<Droplets className="h-4 w-4" />}
                required
              />
            </div>
            <Input
              label="Hospital / Location"
              value={form.hospital}
              onChange={(e) => set('hospital', e.target.value)}
              placeholder="Apollo Hospital, Ward 3"
              leftIcon={<MapPin className="h-4 w-4" />}
              required
            />
            <Input
              label="Patient Name (optional)"
              value={form.patientName}
              onChange={(e) => set('patientName', e.target.value)}
              placeholder="Patient name"
              leftIcon={<User className="h-4 w-4" />}
            />
          </CardBody>
        </Card>

        <Card className="mt-4">
          <CardHeader>
            <h2 className="font-semibold text-gray-900">Contact Information</h2>
          </CardHeader>
          <CardBody className="space-y-4">
            <Input
              label="Contact Name"
              value={form.contactName}
              onChange={(e) => set('contactName', e.target.value)}
              placeholder="Dr. Sharma / Patient relative"
              leftIcon={<User className="h-4 w-4" />}
              required
            />
            <Input
              label="Contact Phone"
              type="tel"
              value={form.contactPhone}
              onChange={(e) => set('contactPhone', e.target.value)}
              placeholder="+91 9000000000"
              leftIcon={<Phone className="h-4 w-4" />}
              required
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Medical Notes (optional)
              </label>
              <div className="relative">
                <FileText className="absolute top-3 left-3 h-4 w-4 text-gray-400" />
                <textarea
                  value={form.medicalNotes}
                  onChange={(e) => set('medicalNotes', e.target.value)}
                  placeholder="Any relevant medical information..."
                  rows={3}
                  className="block w-full pl-10 pr-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Warning for critical */}
        {form.urgencyLevel === 'CRITICAL' && (
          <div className="mt-4 flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
            <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-900">CRITICAL Priority</p>
              <p className="text-xs text-red-700 mt-0.5">
                This request will immediately broadcast to ALL available donors within 50km
                and re-broadcast every 2 minutes until fulfilled.
              </p>
            </div>
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          loading={submitting}
          variant={form.urgencyLevel === 'CRITICAL' ? 'danger' : 'primary'}
          className="w-full mt-6"
        >
          <AlertCircle className="h-5 w-5" />
          {form.urgencyLevel === 'CRITICAL' ? 'Send Emergency Alert' : 'Create Blood Request'}
        </Button>
      </form>
    </div>
  );
};
