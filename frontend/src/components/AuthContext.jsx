import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('hms_user')); } catch { return null; } });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('hms_token')));
  useEffect(() => { if (!localStorage.getItem('hms_token')) return; api.get('/auth/me').then(({ data }) => setUser(data.user)).catch(() => { localStorage.removeItem('hms_token'); localStorage.removeItem('hms_user'); setUser(null); }).finally(() => setLoading(false)); }, []);
  useEffect(() => { const clearSession = () => setUser(null); window.addEventListener('hms:unauthorized', clearSession); return () => window.removeEventListener('hms:unauthorized', clearSession); }, []);
  const saveSession = ({ user: nextUser, token }) => { if (token) localStorage.setItem('hms_token', token); localStorage.setItem('hms_user', JSON.stringify(nextUser)); setUser(nextUser); };
  const logout = () => { localStorage.removeItem('hms_token'); localStorage.removeItem('hms_user'); setUser(null); };
  return <AuthContext.Provider value={{ user, loading, saveSession, logout }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
