import axios from 'axios';

const RAW_API_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'
)
  .trim()
  .replace(/\/+$/, '');

const BACKEND_ORIGIN = RAW_API_URL.replace(/\/api$/i, '');
const API_BASE_URL = `${BACKEND_ORIGIN}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to add token and ensure FormData sets multipart boundary cleanly
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ownerToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.data instanceof FormData) {
    if (typeof config.headers.delete === 'function') {
      config.headers.delete('Content-Type');
    } else {
      delete config.headers['Content-Type'];
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export const resolveImageUrl = (url) => {
  if (!url) return '/images/hostel1.jpeg';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  return `${BACKEND_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
};

// Auth & Owner Profile APIs
export const registerOwner = async (data) => {
  const isFormData = data instanceof FormData;
  return await api.post('/auth/register', data, isFormData ? {
    headers: { 'Content-Type': 'multipart/form-data' }
  } : {});
};

export const verifyOTP = async (data) => await api.post('/auth/verify-otp', data);
export const resendOTP = async (data) => await api.post('/auth/resend-otp', data);
export const loginOwner = async (data) => await api.post('/auth/login', data);
export const forgotPassword = async (data) => await api.post('/auth/forgot-password', data);
export const resetPassword = async (data) => await api.post('/auth/reset-password', data);
export const getMe = async () => await api.get('/auth/me');

export const updateProfile = async (data) => {
  const isFormData = data instanceof FormData;
  return await api.put('/auth/profile', data, isFormData ? {
    headers: { 'Content-Type': 'multipart/form-data' }
  } : {});
};

export const changePassword = async (data) => await api.put('/auth/change-password', data);

export const fetchOwnDocumentBlob = async () => {
  return await api.get('/auth/document', { responseType: 'blob' });
};

// Property APIs
export const getProperties = async (params = {}) => await api.get('/properties', { params });
export const getMyProperties = async () => await api.get('/properties/mine');
export const getPropertyById = async (id) => await api.get(`/properties/${id}`);

export const createProperty = async (formData) => {
  return await api.post('/properties', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export const updateProperty = async (id, formData) => {
  return await api.put(`/properties/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export const togglePropertyAvailability = async (id, isAvailable) => {
  return await api.patch(`/properties/${id}/availability`, { isAvailable });
};

export const deleteProperty = async (id) => await api.delete(`/properties/${id}`);
export const reportProperty = async (id, data) => await api.post(`/properties/${id}/report`, data);

// Enquiry APIs
export const createEnquiry = async (data) => await api.post('/enquiries', data);
export const getOwnerEnquiries = async () => await api.get('/enquiries/owner');
export const updateEnquiryStatus = async (id, status) => await api.patch(`/enquiries/${id}/status`, { status });
export const deleteEnquiry = async (id) => await api.delete(`/enquiries/${id}`);

// Admin APIs
export const getAdminStats = async () => await api.get('/admin/stats');
export const getAdminOwners = async (params = {}) => await api.get('/admin/owners', { params });
export const fetchOwnerDocumentBlob = async (ownerId) => {
  return await api.get(`/admin/owners/${ownerId}/document`, { responseType: 'blob' });
};
export const updateOwnerVerification = async (ownerId, data) => {
  return await api.patch(`/admin/owners/${ownerId}/verification`, data);
};
export const getReportedProperties = async () => await api.get('/admin/reports');
export const handleReportedProperty = async (propertyId, action) => {
  return await api.patch(`/admin/reports/${propertyId}`, { action });
};
export const sendAdminMessage = async (data) => await api.post('/admin/messages', data);
export const getAdminMessages = async () => await api.get('/admin/messages');
export const updateAdminMessage = async (id, data) => await api.patch(`/admin/messages/${id}`, data);
export const deleteAdminMessage = async (id) => await api.delete(`/admin/messages/${id}`);

export default api;
