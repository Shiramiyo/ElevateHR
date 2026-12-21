import React, { useState, useEffect } from 'react';
import {
  Clock,
  ChevronDown,
  LogOut,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Menu
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { CloudHealthStatus } from '../types';
import { Modal } from './Modal';

interface NavbarProps {
  activeTab?: string;
  onRefreshAll?: () => void;
  onToggleMobileMenu?: () => void;
}

const TAB_TITLES: Record<string, string> = {
  dashboard: 'Overview',
  employees: 'Employees',
  leaves: 'Leave Management',
  payroll: 'Payroll',
  attendance: 'Attendance',
  documents: 'Documents',
  reports: 'Reports',
  portal: 'My Portal'
};

export const Navbar: React.FC<NavbarProps> = ({ activeTab = 'dashboard', onToggleMobileMenu }) => {
  const { currentUser, role, isClockedIn, setIsClockedIn, clockInTime, setClockInTime, logout } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [health, setHealth] = useState<CloudHealthStatus | null>(null);

  // Change Password Modal State
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  const handleClockToggle = async () => {
    if (!currentUser) return;
    try {
      const action = isClockedIn ? 'clock-out' : 'clock-in';
      const rec = await api.clockAttendance(currentUser.id, action);
      if (action === 'clock-in') {
        setClockInTime(rec.clockIn || new Date().toLocaleTimeString());
        setIsClockedIn(true);
      } else {
        setIsClockedIn(false);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update attendance punch.');
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    try {
      setPwSaving(true);
      const res = await api.changePassword(currentPassword, newPassword);
      setPwSuccess(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setIsPasswordModalOpen(false);
        setPwSuccess('');
      }, 1200);
    } catch (err: any) {
      setPwError(err.message || 'Failed to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const isCloudDb = health?.database?.provider === 'postgresql';
  const isCloudStorage = Boolean(health?.storage?.configured);

  return (
    <>
      <header className="h-14 bg-white border-b border-stone-200 px-4 md:px-8 flex items-center justify-between sticky top-0 z-30">
        {/* Left: Mobile Menu + Current Workspace Section */}
        <div className="flex items-center gap-3">
          {onToggleMobileMenu && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              className="md:hidden p-1.5 rounded-md text-zinc-600 hover:text-zinc-900 hover:bg-stone-100 border border-stone-200"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          <span className="text-sm font-semibold text-zinc-900">
            {TAB_TITLES[activeTab] || 'Overview'}
          </span>

          {health && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-500 pl-3 border-l border-stone-200"
              title={`Database: ${health.database.provider} (${health.database.latencyMs}ms) | Storage: ${health.storage.provider}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isCloudDb ? 'bg-emerald-600' : 'bg-amber-500'}`} />
              <span>
                {isCloudDb ? 'PostgreSQL' : 'Local DB'}
                {isCloudStorage ? ' / Storage' : ''}
              </span>
            </span>
          )}
        </div>

        {/* Right: Punch Clock & Account */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleClockToggle}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors tabular-nums ${
              isClockedIn
                ? 'bg-accent-50 border-accent-200 text-accent-700 hover:bg-accent-100'
                : 'bg-white border-stone-200 text-zinc-700 hover:bg-stone-50'
            }`}
            title="Toggle daily attendance clock in or out"
          >
            <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">
              {isClockedIn ? `Clocked in ${clockInTime || ''}` : 'Clock in'}
            </span>
            <span className="sm:hidden">{isClockedIn ? 'In' : 'Clock'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 py-1 pl-1.5 pr-2.5 rounded-md border border-stone-200 bg-white hover:bg-stone-50 transition-colors text-left"
            >
              {currentUser?.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.firstName}
                  className="w-6 h-6 rounded object-cover"
                />
              ) : (
                <div className="w-6 h-6 rounded bg-stone-200 text-zinc-800 flex items-center justify-center font-semibold text-xs">
                  {currentUser ? currentUser.firstName[0] : 'U'}
                </div>
              )}
              <span className="hidden md:inline text-xs font-medium text-zinc-900">
                {currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'Account'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-lg shadow-lg border border-stone-200 py-1.5 z-50">
                <div className="px-3.5 py-2 border-b border-stone-100">
                  <div className="text-xs font-semibold text-zinc-900">
                    {currentUser?.firstName} {currentUser?.lastName}
                  </div>
                  <div className="text-xs text-zinc-500 truncate mt-0.5">{currentUser?.email}</div>
                  <div className="text-xs text-zinc-500 capitalize mt-1">
                    {role === 'admin' ? 'HR Administrator' : role} • {currentUser?.department}
                  </div>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      setPwError('');
                      setPwSuccess('');
                      setIsPasswordModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-100 rounded-md transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Change password</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-md transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <Modal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
        title="Change password"
        subtitle="Use at least 8 characters. Your password is stored with bcrypt hashing."
        maxWidth="md"
      >
        <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
          {pwError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-md text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{pwError}</span>
            </div>
          )}
          {pwSuccess && (
            <div className="p-3 bg-accent-50 border border-accent-200 text-accent-700 rounded-md text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{pwSuccess}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Current password</label>
            <input
              required
              type="password"
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">New password</label>
            <input
              required
              minLength={8}
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Confirm new password</label>
            <input
              required
              minLength={8}
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-stone-100 rounded-md border border-stone-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pwSaving}
              className="px-4 py-2 text-xs font-medium text-white bg-accent-600 hover:bg-accent-700 disabled:opacity-60 rounded-md"
            >
              {pwSaving ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
