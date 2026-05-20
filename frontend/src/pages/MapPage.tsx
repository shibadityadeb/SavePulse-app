import { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Droplets, Clock, Users, Phone, Filter } from 'lucide-react';
import { donorApi, requestApi, bloodBankApi } from '../services/api';
import { useGeolocation } from '../hooks/useGeolocation';
import { useAppSelector } from '../hooks/useAppDispatch';
import { Card, CardBody } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { BloodTypeBadge } from '../components/ui/BloodTypeBadge';
import { UrgencyBadge } from '../components/ui/UrgencyBadge';
import { BloodBank, BloodRequest, User } from '../types';
import { BLOOD_TYPES, formatTimeRemaining } from '../utils';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet icon issue with Vite
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const createIcon = (color: string, symbol: string) =>
  L.divIcon({
    className: '',
    html: `<div style="background:${color};width:32px;height:32px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;">
      <span style="transform:rotate(45deg);font-size:14px;">${symbol}</span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -36],
  });

const donorIcon = createIcon('#16a34a', '💉');
const bankIcon = createIcon('#2563eb', '🏥');
const requestIcon = (level: string) => {
  const colors: Record<string, string> = { CRITICAL: '#dc2626', HIGH: '#ea580c', MODERATE: '#ca8a04', LOW: '#16a34a' };
  return createIcon(colors[level] || '#dc2626', '🩸');
};

const RecenterMap = ({ lat, lng }: { lat: number; lng: number }) => {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], 13); }, [lat, lng, map]);
  return null;
};

type MapLayer = 'donors' | 'banks' | 'requests';

export const MapPage = () => {
  const { lat, lng } = useGeolocation();
  const { user } = useAppSelector((s) => s.auth);
  const [donors, setDonors] = useState<User[]>([]);
  const [banks, setBanks] = useState<BloodBank[]>([]);
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [activeLayers, setActiveLayers] = useState<MapLayer[]>(['donors', 'banks', 'requests']);
  const [radius, setRadius] = useState(25);
  const [filterBloodType, setFilterBloodType] = useState('');
  const [loading, setLoading] = useState(false);

  const defaultLat = lat || 18.5204;
  const defaultLng = lng || 73.8567;

  useEffect(() => {
    if (!lat || !lng) return;
    setLoading(true);
    Promise.allSettled([
      donorApi.getNearby({ lat, lng, radius, bloodType: filterBloodType || undefined }),
      bloodBankApi.getNearby({ lat, lng, radius, bloodType: filterBloodType || undefined }),
      requestApi.getNearby({ lat, lng, radius }),
    ]).then(([d, b, r]) => {
      if (d.status === 'fulfilled') setDonors(d.value.data.donors || []);
      if (b.status === 'fulfilled') setBanks(b.value.data.bloodBanks || []);
      if (r.status === 'fulfilled') setRequests(r.value.data.requests || []);
      setLoading(false);
    });
  }, [lat, lng, radius, filterBloodType]);

  const toggleLayer = (layer: MapLayer) =>
    setActiveLayers((prev) =>
      prev.includes(layer) ? prev.filter((l) => l !== layer) : [...prev, layer]
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Live Map</h1>
          <p className="text-gray-500 text-sm">
            {loading ? 'Loading...' : `${donors.length} donors • ${banks.length} blood banks • ${requests.length} requests`}
          </p>
        </div>
      </div>

      {/* Controls */}
      <Card>
        <CardBody className="flex flex-wrap items-center gap-4 py-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">Radius:</span>
            {[5, 10, 25, 50].map((r) => (
              <button key={r} onClick={() => setRadius(r)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${radius === r ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {r}km
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">Blood type:</span>
            <select value={filterBloodType} onChange={(e) => setFilterBloodType(e.target.value)}
              className="text-xs border border-gray-300 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-500">
              <option value="">All types</option>
              {BLOOD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            {(['donors', 'banks', 'requests'] as MapLayer[]).map((layer) => (
              <button key={layer} onClick={() => toggleLayer(layer)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors ${
                  activeLayers.includes(layer) ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500'
                }`}>
                {layer}
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Map */}
      <div className="rounded-xl overflow-hidden border border-gray-200 shadow-sm" style={{ height: '500px' }}>
        <MapContainer center={[defaultLat, defaultLng]} zoom={13} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {lat && lng && <RecenterMap lat={lat} lng={lng} />}

          {/* My location */}
          {lat && lng && (
            <>
              <Marker position={[lat, lng]} icon={createIcon('#7c3aed', '📍')}>
                <Popup><b>You are here</b></Popup>
              </Marker>
              <Circle center={[lat, lng]} radius={radius * 1000} pathOptions={{ color: '#7c3aed', fillOpacity: 0.05, dashArray: '5,5' }} />
            </>
          )}

          {/* Available donors */}
          {activeLayers.includes('donors') && donors.map((donor) => (
            <Marker key={donor.id} position={[donor.location.coordinates[1], donor.location.coordinates[0]]} icon={donorIcon}>
              <Popup>
                <div className="min-w-[180px]">
                  <p className="font-semibold text-gray-900">{donor.fullName}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <BloodTypeBadge type={donor.bloodType} size="sm" />
                    <span className="text-xs text-gray-500">{donor.donationCount} donations</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    {'★'.repeat(Math.round(donor.rating))} <span className="text-xs text-gray-500">({donor.rating.toFixed(1)})</span>
                  </div>
                  {user?.userType !== 'donor' && (
                    <p className="text-xs text-green-600 mt-1 font-medium">✓ Available now</p>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Blood banks */}
          {activeLayers.includes('banks') && banks.map((bank) => (
            <Marker key={bank._id} position={[bank.location.coordinates[1], bank.location.coordinates[0]]} icon={bankIcon}>
              <Popup>
                <div className="min-w-[200px]">
                  <p className="font-semibold text-gray-900">{bank.name}</p>
                  <p className="text-xs text-gray-500 mb-2">{bank.location.address}</p>
                  {bank.emergencyService && <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">24/7 Emergency</span>}
                  <div className="mt-2 grid grid-cols-4 gap-1">
                    {bank.inventory?.slice(0, 8).map((item) => (
                      <div key={item.bloodType} className={`text-center p-1 rounded text-xs ${item.units > 5 ? 'bg-green-100 text-green-800' : item.units > 0 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                        <div className="font-bold">{item.bloodType}</div>
                        <div>{item.units}</div>
                      </div>
                    ))}
                  </div>
                  <a href={`tel:${bank.phone}`} className="flex items-center gap-1 text-xs text-primary-600 mt-2 hover:underline">
                    <Phone className="h-3 w-3" /> {bank.phone}
                  </a>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Active requests */}
          {activeLayers.includes('requests') && requests.map((req) => (
            <Marker key={req._id} position={[req.location.coordinates[1], req.location.coordinates[0]]} icon={requestIcon(req.urgencyLevel)}>
              <Popup>
                <div className="min-w-[180px]">
                  <div className="flex items-center gap-2 mb-1">
                    <BloodTypeBadge type={req.bloodType} size="sm" />
                    <UrgencyBadge level={req.urgencyLevel} size="sm" />
                  </div>
                  <p className="font-semibold text-sm">{req.hospital}</p>
                  <p className="text-xs text-gray-500">{req.unitsNeeded - req.unitsCommitted} unit(s) still needed</p>
                  <p className="text-xs text-gray-400">{formatTimeRemaining(req.expiresAt)}</p>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-sm text-gray-600">
        <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-green-600" />Available Donors ({donors.length})</div>
        <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-blue-600" />Blood Banks ({banks.length})</div>
        <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-red-600" />Active Requests ({requests.length})</div>
        <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-purple-600" />Your Location</div>
      </div>
    </div>
  );
};
