import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (name, email, password, role) =>
    api.post('/auth/register', { name, email, password, role }),
};

export const resourcesAPI = {
  getAll: () => api.get('/resources'),
  getById: (id) => api.get(`/resources/${id}`),
  // Backend expects week param in format YYYY-WW (e.g., 2025-W42)
  getAvailability: (id, week) =>
    api.get(`/resources/${id}/availability`, {
      params: { week },
    }),
  create: (data) => api.post('/resources', data),
  update: (id, data) => api.put(`/resources/${id}`, data),
  delete: (id) => api.delete(`/resources/${id}`),
};

export const bookingsAPI = {
  getAll: (params) => api.get('/bookings', { params }),
  getById: (id) => api.get(`/bookings/${id}`),
  create: (resourceId, startTime, endTime) =>
    api.post('/bookings', { resourceId, startTime, endTime }),
  createRecurring: (data) => api.post('/bookings/recurring', data),
  getRecurringSeries: (recurringBookingId) =>
    api.get(`/bookings/recurring/${recurringBookingId}`),
  cancelRecurringSeries: (recurringBookingId, cancelFuture = false) =>
    api.delete(`/bookings/recurring/${recurringBookingId}`, {
      params: { cancelFuture },
    }),
  cancel: (id) => api.delete(`/bookings/${id}`),
};

export default api;
