import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;

// Auth
export const authApi = {
  register: (data: unknown) => api.post('/auth/register', data),
  login: (data: unknown) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  updateProfile: (data: unknown) => api.patch('/auth/me', data),
};

// Donors
export const donorApi = {
  toggleAvailability: (data: { available: boolean; location?: { coordinates: [number, number]; address?: string } }) =>
    api.patch('/donors/availability', data),
  getNearby: (params: { lat: number; lng: number; radius?: number; bloodType?: string }) =>
    api.get('/donors/nearby', { params }),
  getHistory: (params?: { page?: number; limit?: number }) =>
    api.get('/donors/history', { params }),
  getLeaderboard: () => api.get('/donors/leaderboard'),
};

// Requests
export const requestApi = {
  create: (data: unknown) => api.post('/requests', data),
  getMy: () => api.get('/requests/my'),
  getNearby: (params: { lat: number; lng: number; radius?: number }) =>
    api.get('/requests/nearby', { params }),
  getById: (id: string) => api.get(`/requests/${id}`),
  respond: (id: string, data: { action: 'accept' | 'decline'; unitsCommitted?: number }) =>
    api.patch(`/requests/${id}/respond`, data),
  cancel: (id: string) => api.patch(`/requests/${id}/cancel`),
  getAll: (params?: Record<string, unknown>) => api.get('/requests', { params }),
};

// Blood Banks
export const bloodBankApi = {
  getNearby: (params: { lat: number; lng: number; radius?: number; bloodType?: string }) =>
    api.get('/blood-banks/nearby', { params }),
  getById: (id: string) => api.get(`/blood-banks/${id}`),
  create: (data: unknown) => api.post('/blood-banks', data),
  updateInventory: (id: string, data: unknown) => api.patch(`/blood-banks/${id}/inventory`, data),
  getDashboard: (id: string) => api.get(`/blood-banks/${id}/dashboard`),
};

// Notifications
export const notificationApi = {
  getAll: (params?: { page?: number; limit?: number; unread?: boolean }) =>
    api.get('/notifications', { params }),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  delete: (id: string) => api.delete(`/notifications/${id}`),
};
