import React, { useState, useEffect } from 'react';
import {
  Clock,
  ChevronDown,
  LogOut,
  ShieldCheck,
  Cloud,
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
  onRefreshAll?: () => void;
  onToggleMobileMenu?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onToggleMobileMenu }) => {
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
      <header className="h-16 bg-white border-b border-slate-200/90 px-4 md:px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        {/* Mobile Hamburger & Cloud Status Badge */}
        <div className="flex items-center space-x-3">
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              className="md:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors border border-slate-200"
              title="Open Navigation Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <div className="flex items-center space-x-2.5">
            <img src="/ElevateHR.png" alt="ElevateHR" className="w-7 h-7 object-contain rounded-md" />
            <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200">
              ElevateHR Cloud
            </span>
            {health && (
              <span
                className={`hidden lg:inline-flex items-center space-x-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md border ${
                  isCloudDb
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
                title={`Database: ${health.database.provider} (${health.database.latencyMs}ms) | Storage: ${health.storage.provider}`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>
                  {isCloudDb ? 'PostgreSQL Cloud' : 'Local Dev DB'}
                  {isCloudStorage ? ' • Cloud Storage' : ''}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Right Controls: Punch Clock & Authenticated Profile */}
        <div className="flex items-center space-x-3">
          <button
            onClick={handleClockToggle}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
              isClockedIn
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
            title="Toggle Daily Attendance Clock In / Out"
          >
            <Clock className={`w-3.5 h-3.5 ${isClockedIn ? 'text-emerald-700' : 'text-slate-400'}`} />
            <span className="hidden sm:inline">
              {isClockedIn ? `In (${clockInTime || 'Active'})` : 'Clock In'}
            </span>
            <span className="sm:hidden">
              {isClockedIn ? 'In' : 'Clock'}
            </span>
          </button>

          {/* Authenticated User Profile Menu */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center space-x-2 p-1.5 sm:pr-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors text-left"
            >
              {currentUser?.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.firstName}
                  className="w-8 h-8 rounded-lg object-cover border border-slate-200"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                  {currentUser ? currentUser.firstName[0] : 'U'}
                </div>
              )}
              <div className="hidden md:block leading-tight">
                <div className="text-xs font-semibold text-slate-900">
                  {currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'User'}
                </div>
                <div className="text-[10px] text-slate-500 capitalize">
                  {role} • {currentUser?.department || 'Operations'}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-50">
                <div className="px-4 py-2.5 border-b border-slate-100 space-y-1">
                  <div className="text-xs font-bold text-slate-900">
                    {currentUser?.firstName} {currentUser?.lastName}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{currentUser?.email}</div>
                  <div className="inline-flex items-center space-x-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 mt-1">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Role: {role}</span>
                  </div>
                </div>

                <div className="p-2 space-y-1.5">
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      setPwError('');
                      setPwSuccess('');
                      setIsPasswordModalOpen(true);
                    }}
                    className="w-full flex items-center justify-center space-x-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Change Password</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      logout();
                    }}
                    className="w-full flex items-center justify-center space-x-2 px-3 py-2 text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors border border-rose-200/60"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Change Password Modal */}
      <Modal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
        title="Change Account Password"
        subtitle="Update your password securely (stored with bcrypt hashing)"
        maxWidth="md"
      >
        <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
          {pwError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{pwError}</span>
            </div>
          )}
          {pwSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{pwSuccess}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password *</label>
            <input
              required
              type="password"
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password (min 8 chars) *</label>
            <input
              required
              minLength={8}
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password *</label>
            <input
              required
              minLength={8}
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pwSaving}
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl"
            >
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
