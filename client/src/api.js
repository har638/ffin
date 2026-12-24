import axios from 'axios';

/**
 * Shared axios instance. In dev, Vite proxies /api to the Express server,
 * so the app always talks to the same origin (no CORS needed in the browser).
 */
const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ffin_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // Session expired -> clear credentials and let the router bounce to login
    if (err.response?.status === 401 && localStorage.getItem('ffin_token')) {
      localStorage.removeItem('ffin_token');
      localStorage.removeItem('ffin_user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export const errMsg = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.response?.data?.message || err?.message || fallback;

export default api;
