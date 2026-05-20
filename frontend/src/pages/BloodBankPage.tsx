import { useEffect, useState } from 'react';
import { Package, TrendingUp, TrendingDown, AlertTriangle, RefreshCw, Clock, Users } from 'lucide-react';
import { bloodBankApi } from '../services/api';
import { useGeolocation } from '../hooks/useGeolocation';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { BloodBank, InventoryItem } from '../types';
import { BloodType, BLOOD_TYPES } from '../utils';
import toast from 'react-hot-toast';

const InventoryBar = ({ item }: { item: InventoryItem }) => {
  const max = 50;
  const pct = Math.min((item.units / max) * 100, 100);
  const color = item.units <= 5 ? 'bg-red-500' : item.units <= 10 ? 'bg-orange-500' : item.units <= 20 ? 'bg-yellow-500' : 'bg-green-500';

  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-sm font-semibold text-gray-900">{item.bloodType}</span>
        <div className="flex items-center gap-2">
          {item.expiringUnits > 0 && (
            <span className="text-xs text-orange-600 font-medium">{item.expiringUnits} expiring</span>
          )}
          <span className={`text-sm font-bold ${item.units <= 5 ? 'text-red-600' : item.units <= 10 ? 'text-orange-600' : 'text-gray-900'}`}>
            {item.units} units
          </span>
        </div>
      </div>
      <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
      {item.units <= 5 && (
        <p className="text-xs text-red-600 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" /> Low stock — urgent donors needed
        </p>
      )}
    </div>
  );
};

export const BloodBankPage = () => {
  const { lat, lng } = useGeolocation();
  const [banks, setBanks] = useState<BloodBank[]>([]);
  const [selectedBank, setSelectedBank] = useState<BloodBank | null>(null);
  const [dashboard, setDashboard] = useState<{ totalUnits: number; alerts: { critical: InventoryItem[]; expiring: InventoryItem[] }; appointmentAvailability: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);

  useEffect(() => {
    if (!lat || !lng) return;
    bloodBankApi.getNearby({ lat, lng, radius: 100 }).then((r) => {
      const bankList = r.data.bloodBanks || [];
      setBanks(bankList);
      if (bankList.length > 0) setSelectedBank(bankList[0]);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [lat, lng]);

  useEffect(() => {
    if (!selectedBank) return;
    bloodBankApi.getDashboard(selectedBank._id).then((r) => setDashboard(r.data.dashboard)).catch(() => {});
  }, [selectedBank]);

  const handleInventoryUpdate = async (bankId: string, bloodType: string, operation: string, units: number) => {
    setUpdating(bloodType);
    try {
      const res = await bloodBankApi.updateInventory(bankId, { bloodType, operation, units });
      setBanks((prev) => prev.map((b) => b._id === bankId ? { ...b, inventory: res.data.inventory } : b));
      if (selectedBank?._id === bankId) setSelectedBank((prev) => prev ? { ...prev, inventory: res.data.inventory } : prev);
      toast.success('Inventory updated');
    } catch { toast.error('Failed to update inventory'); } finally { setUpdating(null); }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin h-8 w-8 border-4 border-primary-600 border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Blood Bank Management</h1>
        <p className="text-gray-500">Monitor and manage blood inventory</p>
      </div>

      {banks.length === 0 ? (
        <Card><CardBody className="text-center py-12"><p className="text-gray-500">No blood banks found near you</p></CardBody></Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Bank selector */}
          <div className="space-y-3">
            <h2 className="font-semibold text-gray-900">Blood Banks</h2>
            {banks.map((bank) => (
              <Card key={bank._id} hover onClick={() => setSelectedBank(bank)} className={selectedBank?._id === bank._id ? 'border-primary-500 ring-2 ring-primary-100' : ''}>
                <CardBody className="py-3">
                  <p className="font-medium text-gray-900 text-sm">{bank.name}</p>
                  <p className="text-xs text-gray-500">{bank.location.city}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    {bank.emergencyService && <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded">24/7</span>}
                    <span className="text-xs text-gray-500">
                      {bank.inventory?.reduce((s, i) => s + i.units, 0) || 0} total units
                    </span>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>

          {/* Dashboard */}
          {selectedBank && (
            <div className="lg:col-span-2 space-y-4">
              {/* Stats */}
              {dashboard && (
                <div className="grid grid-cols-3 gap-3">
                  <Card><CardBody className="text-center py-3">
                    <p className="text-2xl font-bold text-gray-900">{dashboard.totalUnits}</p>
                    <p className="text-xs text-gray-500">Total Units</p>
                  </CardBody></Card>
                  <Card><CardBody className="text-center py-3">
                    <p className={`text-2xl font-bold ${dashboard.alerts.critical.length > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {dashboard.alerts.critical.length}
                    </p>
                    <p className="text-xs text-gray-500">Low Stock Alerts</p>
                  </CardBody></Card>
                  <Card><CardBody className="text-center py-3">
                    <p className="text-2xl font-bold text-blue-600">{dashboard.appointmentAvailability}</p>
                    <p className="text-xs text-gray-500">Slots Available</p>
                  </CardBody></Card>
                </div>
              )}

              {/* Inventory */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900">Blood Inventory — {selectedBank.name}</h2>
                    <Button size="sm" variant="ghost" onClick={() => bloodBankApi.getDashboard(selectedBank._id).then((r) => setDashboard(r.data.dashboard))}>
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardBody>
                  <div className="space-y-5">
                    {selectedBank.inventory?.map((item) => (
                      <div key={item.bloodType}>
                        <InventoryBar item={item} />
                        <div className="flex gap-2 mt-2">
                          <button
                            disabled={!!updating}
                            onClick={() => handleInventoryUpdate(selectedBank._id, item.bloodType, 'add', 1)}
                            className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-green-100 text-green-700 hover:bg-green-200 disabled:opacity-50"
                          >
                            <TrendingUp className="h-3 w-3" /> +1 Unit
                          </button>
                          <button
                            disabled={!!updating || item.units === 0}
                            onClick={() => handleInventoryUpdate(selectedBank._id, item.bloodType, 'subtract', 1)}
                            className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-red-100 text-red-700 hover:bg-red-200 disabled:opacity-50"
                          >
                            <TrendingDown className="h-3 w-3" /> -1 Unit
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardBody>
              </Card>

              {/* Operating hours */}
              <Card>
                <CardHeader><h2 className="font-semibold text-gray-900">Operating Hours</h2></CardHeader>
                <CardBody>
                  <div className="divide-y divide-gray-50">
                    {selectedBank.operatingHours?.map((h) => (
                      <div key={h.day} className="flex items-center justify-between py-2 text-sm">
                        <span className="font-medium text-gray-700 w-24">{h.day}</span>
                        {h.isClosed
                          ? <span className="text-gray-400">Closed</span>
                          : <span className="text-gray-600">{h.open} – {h.close}</span>
                        }
                      </div>
                    ))}
                  </div>
                </CardBody>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
