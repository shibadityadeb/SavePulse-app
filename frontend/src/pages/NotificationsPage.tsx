import { useEffect } from 'react';
import { Bell, CheckCheck, Trash2, AlertCircle, Heart, CheckCircle2, Package, Award, MessageSquare } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../hooks/useAppDispatch';
import { setNotifications, markRead, markAllRead, removeNotification } from '../store/slices/notificationSlice';
import { notificationApi } from '../services/api';
import { Card, CardBody } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Notification } from '../types';
import { formatRelativeTime } from '../utils';
import toast from 'react-hot-toast';

const NotificationIcon = ({ type }: { type: string }) => {
  const iconMap: Record<string, { icon: React.ElementType; color: string }> = {
    EMERGENCY_REQUEST: { icon: AlertCircle, color: 'text-red-500 bg-red-50' },
    DONOR_ACCEPTED: { icon: Heart, color: 'text-green-500 bg-green-50' },
    REQUEST_FULFILLED: { icon: CheckCircle2, color: 'text-green-500 bg-green-50' },
    LOW_INVENTORY: { icon: Package, color: 'text-orange-500 bg-orange-50' },
    BADGE_EARNED: { icon: Award, color: 'text-purple-500 bg-purple-50' },
    CHAT_MESSAGE: { icon: MessageSquare, color: 'text-blue-500 bg-blue-50' },
    DONATION_COMPLETE: { icon: Heart, color: 'text-primary-500 bg-primary-50' },
  };
  const cfg = iconMap[type] || { icon: Bell, color: 'text-gray-500 bg-gray-50' };
  const Icon = cfg.icon;
  return (
    <div className={`h-10 w-10 rounded-full flex items-center justify-center flex-shrink-0 ${cfg.color}`}>
      <Icon className="h-5 w-5" />
    </div>
  );
};

export const NotificationsPage = () => {
  const dispatch = useAppDispatch();
  const { notifications, unreadCount } = useAppSelector((s) => s.notifications);

  useEffect(() => {
    notificationApi.getAll({ limit: 50 }).then((res) => {
      dispatch(setNotifications({
        notifications: res.data.notifications,
        unreadCount: res.data.unreadCount,
      }));
    }).catch(() => {});
  }, [dispatch]);

  const handleMarkAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      dispatch(markAllRead());
    } catch { toast.error('Failed to mark as read'); }
  };

  const handleMarkRead = async (n: Notification) => {
    if (n.read) return;
    try {
      await notificationApi.markRead(n.id);
      dispatch(markRead(n.id));
    } catch { /* silent */ }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await notificationApi.delete(id);
      dispatch(removeNotification(id));
    } catch { toast.error('Failed to delete'); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-gray-500">{unreadCount} unread</p>
          )}
        </div>
        {unreadCount > 0 && (
          <Button variant="ghost" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="h-4 w-4" /> Mark all read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <Card>
          <CardBody className="text-center py-12">
            <Bell className="h-12 w-12 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500">No notifications yet</p>
            <p className="text-sm text-gray-400 mt-1">You'll be notified about blood requests and updates</p>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <Card
              key={n.id}
              hover
              onClick={() => handleMarkRead(n)}
              className={!n.read ? 'border-primary-200 bg-primary-50/30' : ''}
            >
              <CardBody className="flex items-start gap-3 py-3">
                <NotificationIcon type={n.type} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm font-medium ${n.read ? 'text-gray-700' : 'text-gray-900'}`}>
                      {n.title}
                    </p>
                    <span className="text-xs text-gray-400 flex-shrink-0">{formatRelativeTime(n.createdAt)}</span>
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">{n.body}</p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {!n.read && <span className="h-2 w-2 rounded-full bg-primary-600" />}
                  <button onClick={(e) => handleDelete(n.id, e)} className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
