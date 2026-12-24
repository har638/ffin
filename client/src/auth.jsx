import { createContext, useContext, useEffect, useState } from 'react';
import api from './api.js';

const AuthContext = createContext(null);

function readUser() {
  try {
    return JSON.parse(localStorage.getItem('ffin_user') || 'null');
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [token, setToken] = useState(() => localStorage.getItem('ffin_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('ffin_token')));

  // Validate the stored session against the API on first load
  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    api
      .get('/profile')
      .then((res) => {
        if (!alive) return;
        setUser(res.data.user);
        localStorage.setItem('ffin_user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        /* interceptor clears the session on 401 */
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [token]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: t, user: u } = res.data;
    localStorage.setItem('ffin_token', t);
    localStorage.setItem('ffin_user', JSON.stringify(u));
    setToken(t);
    setUser(u);
    return u;
  };

  const logout = () => {
    localStorage.removeItem('ffin_token');
    localStorage.removeItem('ffin_user');
    setToken(null);
    setUser(null);
  };

  const persistUser = (u) => {
    setUser(u);
    localStorage.setItem('ffin_user', JSON.stringify(u));
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, persistUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
