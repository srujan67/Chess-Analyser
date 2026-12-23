import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getSession,
  loginAccount,
  logoutAccount,
  registerAccount,
} from '../services/authApi';
import { AuthContext } from './authContext';

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading');
  const [user, setUser] = useState(null);
  const [sessionError, setSessionError] = useState('');

  const refreshSession = useCallback(async () => {
    setStatus('loading');
    setSessionError('');
    try {
      const currentUser = await getSession();
      setUser(currentUser);
      setStatus(currentUser ? 'authenticated' : 'anonymous');
      return currentUser;
    } catch (error) {
      setUser(null);
      setSessionError(error.message);
      setStatus('error');
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;
    getSession()
      .then((currentUser) => {
        if (!active) return;
        setUser(currentUser);
        setStatus(currentUser ? 'authenticated' : 'anonymous');
      })
      .catch((error) => {
        if (!active) return;
        setSessionError(error.message);
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, []);

  const register = useCallback(async (credentials) => {
    const currentUser = await registerAccount(credentials);
    setUser(currentUser);
    setSessionError('');
    setStatus('authenticated');
    return currentUser;
  }, []);

  const login = useCallback(async (credentials) => {
    const currentUser = await loginAccount(credentials);
    setUser(currentUser);
    setSessionError('');
    setStatus('authenticated');
    return currentUser;
  }, []);

  const logout = useCallback(async () => {
    await logoutAccount();
    setUser(null);
    setSessionError('');
    setStatus('anonymous');
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      sessionError,
      refreshSession,
      register,
      login,
      logout,
    }),
    [status, user, sessionError, refreshSession, register, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
