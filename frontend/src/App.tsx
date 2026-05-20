import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import { store } from './store';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { DonorPage } from './pages/DonorPage';
import { RequestBlood } from './pages/RequestBlood';
import { RequestDetail } from './pages/RequestDetail';
import { MapPage } from './pages/MapPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { BloodBankPage } from './pages/BloodBankPage';
import { Profile } from './pages/Profile';
import { fetchMe } from './store/slices/authSlice';
import { setNotifications } from './store/slices/notificationSlice';
import { addNotification } from './store/slices/notificationSlice';
import { connectSocket, onNotification, offNotification } from './services/socket';
import { notificationApi } from './services/api';
import { useAppDispatch, useAppSelector } from './hooks/useAppDispatch';
import { Notification } from './types';
import toast from 'react-hot-toast';

const AppInit = () => {
  const dispatch = useAppDispatch();
  const { isAuthenticated, token } = useAppSelector((s) => s.auth);

  useEffect(() => {
    if (isAuthenticated && token) {
      dispatch(fetchMe());
      connectSocket(token);

      notificationApi.getAll({ limit: 20 }).then((res) => {
        dispatch(setNotifications({
          notifications: res.data.notifications,
          unreadCount: res.data.unreadCount,
        }));
      }).catch(() => {});
    }
  }, [isAuthenticated, token, dispatch]);

  useEffect(() => {
    const handler = (n: Notification) => {
      dispatch(addNotification(n));
      toast(n.body, {
        icon: n.type === 'EMERGENCY_REQUEST' ? '🚨' : n.type === 'DONOR_ACCEPTED' ? '💉' : '🔔',
        duration: 5000,
      });
    };
    onNotification(handler);
    return () => offNotification(handler);
  }, [dispatch]);

  return null;
};

const AppRoutes = () => {
  const { isAuthenticated } = useAppSelector((s) => s.auth);

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" /> : <Login />} />
      <Route path="/register" element={isAuthenticated ? <Navigate to="/dashboard" /> : <Register />} />

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/requests/:id" element={<RequestDetail />} />
        <Route path="/donate" element={
          <ProtectedRoute allowedRoles={['donor']}>
            <DonorPage />
          </ProtectedRoute>
        } />
        <Route path="/request" element={
          <ProtectedRoute allowedRoles={['receiver', 'hospital']}>
            <RequestBlood />
          </ProtectedRoute>
        } />
        <Route path="/blood-bank" element={
          <ProtectedRoute allowedRoles={['blood_bank_admin']}>
            <BloodBankPage />
          </ProtectedRoute>
        } />
      </Route>

      <Route path="/" element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
};

export default function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <AppInit />
        <AppRoutes />
        <Toaster
          position="top-right"
          toastOptions={{
            style: { borderRadius: '12px', fontSize: '14px' },
            success: { iconTheme: { primary: '#16a34a', secondary: '#fff' } },
            error: { iconTheme: { primary: '#dc2626', secondary: '#fff' } },
          }}
        />
      </BrowserRouter>
    </Provider>
  );
}
