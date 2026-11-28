import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);

  // On first load, ask the server who we are (the cookie is invisible to JavaScript)
  useEffect(() => {
    api
      .get('/customer/auth/me')
      .then((res) => setCustomer(res.data.customer))
      .catch(() => setCustomer(null))
      .finally(() => setLoading(false));

    const onLogout = () => setCustomer(null);
    window.addEventListener('auth:logout', onLogout);
    return () => window.removeEventListener('auth:logout', onLogout);
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/customer/auth/login', { email, password });
    setCustomer(res.data.customer);
  };

  const logout = async () => {
    try {
      await api.post('/customer/auth/logout');
    } finally {
      setCustomer(null);
    }
  };

  const reload = async () => {
    const res = await api.get('/customer/auth/me');
    setCustomer(res.data.customer);
  };

  return (
    <AuthContext.Provider value={{ customer, loading, login, logout, reload, setCustomer }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
