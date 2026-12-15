import axios from 'axios';
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5001/api', headers: { 'Content-Type': 'application/json' } });
api.interceptors.request.use(config => { const token = localStorage.getItem('hms_token'); const isPublicAuth = /\/auth\/(login|register)$/.test(config.url || '') || /\/admin\/(login|bootstrap)$/.test(config.url || ''); if (token && !isPublicAuth) config.headers.Authorization = `Bearer ${token}`; return config; });
api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && error.config?.headers?.Authorization) {
    localStorage.removeItem('hms_token'); localStorage.removeItem('hms_user');
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('hms:unauthorized'));
  }
  return Promise.reject(error);
});
export const getMessage = error => error.response?.data?.message || 'Unable to reach the server. Check your connection and try again.';
