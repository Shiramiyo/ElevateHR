import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Employee, Role } from '../types';
import { api, getStoredToken, setStoredToken } from '../services/api';

interface AuthContextType {
  currentUser: Employee | null;
  role: Role;
  isAuthenticated: boolean;
  authLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isClockedIn: boolean;
  setIsClockedIn: (val: boolean) => void;
  clockInTime: string | null;
  setClockInTime: (val: string | null) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<Employee | null>(null);
  const [role, setRole] = useState<Role>('employee');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isClockedIn, setIsClockedIn] = useState<boolean>(false);
  const [clockInTime, setClockInTime] = useState<string | null>(null);

  const logout = useCallback(() => {
    setStoredToken(null);
    setIsAuthenticated(false);
    setCurrentUser(null);
    setRole('employee');
    setIsClockedIn(false);
    setClockInTime(null);
  }, []);

  const hydrateTodayClockState = useCallback(async (employeeId: string) => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const records = await api.getAttendance({ employeeId, date: todayStr });
      const todayRec = records[0];
      if (todayRec && todayRec.clockIn && !todayRec.clockOut) {
        setIsClockedIn(true);
        setClockInTime(todayRec.clockIn);
      } else {
        setIsClockedIn(false);
        setClockInTime(todayRec?.clockIn || null);
      }
    } catch {
      // Non-blocking: leave default clock state
    }
  }, []);

  // Restore server-verified JWT session on page load
  useEffect(() => {
    const restoreSession = async () => {
      const token = getStoredToken();
      if (!token) {
        setAuthLoading(false);
        return;
      }
      try {
        const me = await api.getMe();
        setCurrentUser(me);
        setRole(me.role);
        setIsAuthenticated(true);
        hydrateTodayClockState(me.id);
      } catch {
        setStoredToken(null);
        setIsAuthenticated(false);
        setCurrentUser(null);
      } finally {
        setAuthLoading(false);
      }
    };

    restoreSession();
  }, [hydrateTodayClockState]);

  // Automatically sign out if any API call receives 401 Unauthorized
  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener('ehr:unauthorized', onUnauthorized);
    return () => window.removeEventListener('ehr:unauthorized', onUnauthorized);
  }, [logout]);

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    setStoredToken(res.token);
    setCurrentUser(res.user);
    setRole(res.user.role);
    setIsAuthenticated(true);
    hydrateTodayClockState(res.user.id);
  };

  const refreshUser = async () => {
    if (!getStoredToken()) return;
    try {
      const me = await api.getMe();
      setCurrentUser(me);
      setRole(me.role);
    } catch (err) {
      console.error('Failed to refresh authenticated user:', err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        role,
        isAuthenticated,
        authLoading,
        login,
        logout,
        isClockedIn,
        setIsClockedIn,
        clockInTime,
        setClockInTime,
        refreshUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
