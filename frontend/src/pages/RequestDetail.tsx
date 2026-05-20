import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { MapPin, Phone, Users, Clock, CheckCircle2, Send, MessageSquare } from 'lucide-react';
import { requestApi } from '../services/api';
import { joinRequestRoom, leaveRequestRoom, sendChatMessage, onChatMessage, offChatMessage } from '../services/socket';
import { useAppSelector } from '../hooks/useAppDispatch';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { BloodTypeBadge } from '../components/ui/BloodTypeBadge';
import { UrgencyBadge } from '../components/ui/UrgencyBadge';
import { BloodRequest } from '../types';
import { formatDate, formatRelativeTime, formatTimeRemaining } from '../utils';
import toast from 'react-hot-toast';

interface ChatMessage { from: string; message: string; timestamp: string }

export const RequestDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAppSelector((s) => s.auth);
  const [request, setRequest] = useState<BloodRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [responding, setResponding] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    requestApi.getById(id).then((r) => { setRequest(r.data.request); setLoading(false); }).catch(() => setLoading(false));
    joinRequestRoom(id);
    const handler = (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev, msg]);
      setTimeout(() => chatRef.current?.scrollTo({ top: 9999, behavior: 'smooth' }), 50);
    };
    onChatMessage(handler);
    return () => { leaveRequestRoom(id); offChatMessage(handler); };
  }, [id]);

  const handleRespond = async (action: 'accept' | 'decline') => {
    if (!id) return;
    setResponding(true);
    try {
      const res = await requestApi.respond(id, { action, unitsCommitted: 1 });
      setRequest(res.data.request);
      toast.success(action === 'accept' ? 'Accepted! Receiver notified.' : 'Declined.');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Failed to respond');
    } finally { setResponding(false); }
  };

  const handleSendChat = () => {
    if (!chatInput.trim() || !id) return;
    sendChatMessage(id, chatInput.trim());
    setChatMessages((prev) => [...prev, { from: user?.id || '', message: chatInput.trim(), timestamp: new Date().toISOString() }]);
    setChatInput('');
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin h-8 w-8 border-4 border-primary-600 border-t-transparent rounded-full" /></div>;
  if (!request) return <div className="text-center py-12 text-gray-500">Request not found</div>;

  const isDonor = user?.userType === 'donor';
  const isReceiver = request.receiverId?.id === user?.id;
  const alreadyAccepted = request.acceptedDonors?.some((d) => d.donorId?.id === user?.id || (d.donorId as unknown as string) === user?.id);
  const isFulfilled = request.status === 'FULFILLED';

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Header */}
      <Card>
        <CardBody>
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <BloodTypeBadge type={request.bloodType} size="lg" />
              <UrgencyBadge level={request.urgencyLevel} pulse={request.urgencyLevel === 'CRITICAL' && !isFulfilled} />
            </div>
            <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
              isFulfilled ? 'bg-green-100 text-green-800'
              : request.status === 'PARTIALLY_FULFILLED' ? 'bg-yellow-100 text-yellow-800'
              : request.status === 'CANCELLED' ? 'bg-gray-100 text-gray-600'
              : 'bg-blue-100 text-blue-800'
            }`}>
              {request.status.replace('_', ' ')}
            </span>
          </div>

          <h1 className="text-xl font-bold text-gray-900 mb-1">{request.hospital}</h1>
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
            <MapPin className="h-4 w-4" />
            <span>{request.location.address || request.location.city}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-gray-900">{request.unitsNeeded}</p>
              <p className="text-xs text-gray-500">Units Needed</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-green-600">{request.unitsCommitted}</p>
              <p className="text-xs text-gray-500">Units Committed</p>
            </div>
          </div>

          <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
            <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{formatTimeRemaining(request.expiresAt)}</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{request.acceptedDonors?.length || 0} donors</span>
          </div>
        </CardBody>
      </Card>

      {/* Contact */}
      <Card>
        <CardHeader><h2 className="font-semibold text-gray-900">Contact Information</h2></CardHeader>
        <CardBody className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-gray-700">
            <Users className="h-4 w-4 text-gray-400" />
            <span className="font-medium">Contact:</span> {request.contactName}
          </div>
          <a href={`tel:${request.contactPhone}`} className="flex items-center gap-2 text-sm text-primary-600 hover:underline">
            <Phone className="h-4 w-4" /> {request.contactPhone}
          </a>
          {request.patientName && (
            <p className="text-sm text-gray-600"><span className="font-medium">Patient:</span> {request.patientName}</p>
          )}
          {request.medicalNotes && (
            <p className="text-sm text-gray-600"><span className="font-medium">Notes:</span> {request.medicalNotes}</p>
          )}
        </CardBody>
      </Card>

      {/* Donor action buttons */}
      {isDonor && !isFulfilled && !alreadyAccepted && (
        <div className="flex gap-3">
          <Button onClick={() => handleRespond('accept')} loading={responding} size="lg" className="flex-1">
            <CheckCircle2 className="h-5 w-5" /> Accept &amp; Help
          </Button>
          <Button onClick={() => handleRespond('decline')} variant="outline" size="lg">
            Decline
          </Button>
        </div>
      )}

      {alreadyAccepted && (
        <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-xl">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <p className="text-sm font-medium text-green-800">You have accepted this request. Please proceed to the hospital.</p>
        </div>
      )}

      {/* Accepted donors */}
      {request.acceptedDonors && request.acceptedDonors.length > 0 && (
        <Card>
          <CardHeader><h2 className="font-semibold text-gray-900">Responding Donors ({request.acceptedDonors.length})</h2></CardHeader>
          <CardBody className="divide-y divide-gray-100">
            {request.acceptedDonors.map((ad, i) => (
              <div key={i} className="py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {typeof ad.donorId === 'object' && ad.donorId?.fullName ? ad.donorId.fullName : 'Anonymous Donor'}
                  </p>
                  <p className="text-xs text-gray-500">
                    {ad.unitsCommitted} unit{ad.unitsCommitted > 1 ? 's' : ''} • Accepted {formatRelativeTime(ad.acceptedAt)}
                  </p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  ad.status === 'COMPLETED' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'
                }`}>{ad.status}</span>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {/* Chat */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-gray-500" />
            <h2 className="font-semibold text-gray-900">Coordination Chat</h2>
          </div>
        </CardHeader>
        <CardBody className="p-0">
          <div ref={chatRef} className="h-48 overflow-y-auto p-4 space-y-2">
            {chatMessages.length === 0 ? (
              <p className="text-sm text-gray-400 text-center mt-4">No messages yet. Use chat to coordinate with donors.</p>
            ) : (
              chatMessages.map((msg, i) => (
                <div key={i} className={`flex ${msg.from === user?.id ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-xs px-3 py-2 rounded-xl text-sm ${
                    msg.from === user?.id ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-900'
                  }`}>
                    {msg.message}
                    <p className="text-xs opacity-60 mt-0.5">{formatRelativeTime(msg.timestamp)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="p-3 border-t border-gray-100 flex gap-2">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
              placeholder="Type a message..."
              className="flex-1 px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <Button size="sm" onClick={handleSendChat} disabled={!chatInput.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* Receiver cancel */}
      {isReceiver && !isFulfilled && request.status !== 'CANCELLED' && (
        <Button
          variant="outline"
          className="w-full"
          onClick={async () => {
            try { await requestApi.cancel(id!); toast.success('Request cancelled'); }
            catch { toast.error('Failed to cancel'); }
          }}
        >
          Cancel Request
        </Button>
      )}
    </div>
  );
};
