import React from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck2,
  Receipt,
  Clock,
  FileText,
  BarChart3,
  UserCheck,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  pendingLeavesCount?: number;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  pendingLeavesCount = 0,
  mobileOpen,
  setMobileOpen
}) => {
  const { role } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, roles: ['admin', 'manager'] },
    { id: 'employees', label: 'Employees', icon: Users, roles: ['admin', 'manager'] },
    { id: 'leaves', label: 'Leave', icon: CalendarCheck2, badge: pendingLeavesCount > 0 ? pendingLeavesCount : undefined, roles: ['admin', 'manager'] },
    { id: 'payroll', label: 'Payroll', icon: Receipt, roles: ['admin'] },
    { id: 'attendance', label: 'Attendance', icon: Clock, roles: ['admin', 'manager'] },
    { id: 'documents', label: 'Documents', icon: FileText, roles: ['admin', 'manager'] },
    { id: 'reports', label: 'Reports', icon: BarChart3, roles: ['admin', 'manager'] },
    { id: 'portal', label: 'My Portal', icon: UserCheck, roles: ['admin', 'manager', 'employee'] }
  ];

  const visibleItems = navItems.filter(item => item.roles.includes(role));

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="w-60 bg-white text-zinc-700 flex flex-col shrink-0 border-r border-stone-200 select-none h-full">
      {/* Brand Header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-stone-200">
        <div className="flex items-center gap-2.5">
          <img src="/ElevateHR.png" alt="ElevateHR" className="w-7 h-7 rounded-md object-contain" />
          <span className="font-semibold text-sm tracking-tight text-zinc-900">ElevateHR</span>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="md:hidden p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-stone-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto" aria-label="Main navigation">
        {visibleItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                isActive
                  ? 'bg-stone-100 text-zinc-900 font-medium'
                  : 'text-zinc-600 hover:text-zinc-900 hover:bg-stone-50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`w-4 h-4 ${isActive ? 'text-accent-600' : 'text-zinc-400'}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span className="px-1.5 py-0.5 rounded text-xs font-medium tabular-nums bg-amber-100 text-amber-900">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Role Footer */}
      <div className="px-5 py-3.5 border-t border-stone-200 flex items-center justify-between text-xs text-zinc-500">
        <span>Access</span>
        <span className="font-medium text-zinc-800 capitalize">
          {role === 'admin' ? 'HR Admin' : role}
        </span>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:flex md:h-screen md:sticky md:top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex-1 flex flex-col max-w-[240px] w-full bg-white z-10 shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
