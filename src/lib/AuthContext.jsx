// Session state for the traveller app.
//
// Seeds itself from localStorage so a refresh keeps you signed in, then
// re-validates the token against /auth/me in the background. A rejected token
// clears the session rather than leaving a half-signed-in header.

import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import {
  getToken,
  getStoredUser,
  clearSession,
  fetchMe,
  login as apiLogin,
  signup as apiSignup,
  updateMe as apiUpdateMe,
} from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [checking, setChecking] = useState(() => Boolean(getToken()));

  useEffect(() => {
    let cancelled = false;
    if (!getToken()) {
      setChecking(false);
      return undefined;
    }
    fetchMe()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (!cancelled) {
          clearSession();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await apiLogin(email, password);
    setUser(data.user);
    return data.user;
  }, []);

  const signup = useCallback(async (payload) => {
    const data = await apiSignup(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (attrs) => {
    const updated = await apiUpdateMe(attrs);
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo(
    () => ({ user, checking, isSignedIn: Boolean(user), login, signup, logout, updateProfile }),
    [user, checking, login, signup, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
