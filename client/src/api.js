import axios from 'axios';
import { isPrototype } from './prototypeConfig.js';
import { prototypeAdapter } from './prototypeApi.js';

/**
 * Shared axios instance. In dev, Vite proxies /api to the Express server.
 * The static prototype build swaps in a browser-only adapter instead.
 */
const api = axios.create({
  baseURL: '/api',
  ...(isPrototype ? { adapter: prototypeAdapter } : {}),
});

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
        if (isPrototype) window.location.hash = '/login';
        else window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export const errMsg = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.response?.data?.message || err?.message || fallback;

export default api;
