import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { Login } from './pages/Login';
import { api } from './services/api';

// Route-level code splitting: pages load on demand instead of upfront
const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const Employees = lazy(() => import('./pages/Employees').then(m => ({ default: m.Employees })));
const LeaveManagement = lazy(() => import('./pages/LeaveManagement').then(m => ({ default: m.LeaveManagement })));
const Payroll = lazy(() => import('./pages/Payroll').then(m => ({ default: m.Payroll })));
const Attendance = lazy(() => import('./pages/Attendance').then(m => ({ default: m.Attendance })));
const Documents = lazy(() => import('./pages/Documents').then(m => ({ default: m.Documents })));
const Reports = lazy(() => import('./pages/Reports').then(m => ({ default: m.Reports })));
const EmployeePortal = lazy(() => import('./pages/EmployeePortal').then(m => ({ default: m.EmployeePortal })));

const PageLoader: React.FC = () => (
  <div className="p-12 flex items-center justify-center min-h-[300px]">
    <div className="flex items-center gap-2.5 text-xs text-zinc-500">
      <div className="w-4 h-4 border-2 border-accent-600 border-t-transparent rounded-full animate-spin" />
      <span>Loading...</span>
    </div>
  </div>
);

const AppContent: React.FC = () => {
  const { role, isAuthenticated, authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [pendingLeavesCount, setPendingLeavesCount] = useState<number>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Set default landing tab when role changes (without blocking admin/manager from visiting Employee Self-Service)
  useEffect(() => {
    if (role === 'employee') {
      setActiveTab('portal');
    } else if (role === 'manager') {
      setActiveTab(prev => (prev === 'payroll' ? 'dashboard' : prev));
    } else if (role === 'admin') {
      setActiveTab(prev => (prev === 'portal' ? 'dashboard' : prev));
    }
  }, [role]);

  const loadPendingCount = async () => {
    if (!isAuthenticated || role === 'employee') return;
    try {
      const leaves = await api.getLeaves({ status: 'Pending' });
      setPendingLeavesCount(leaves.length);
    } catch (err) {
      console.error('Failed to load pending count:', err);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || role === 'employee') {
      setPendingLeavesCount(0);
      return;
    }
    loadPendingCount();
    const interval = setInterval(loadPendingCount, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated, role]);

  const renderActivePage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard onNavigate={setActiveTab} />;
      case 'employees':
        return <Employees />;
      case 'leaves':
        return <LeaveManagement />;
      case 'payroll':
        return <Payroll />;
      case 'attendance':
        return <Attendance />;
      case 'documents':
        return <Documents />;
      case 'reports':
        return <Reports />;
      case 'portal':
        return <EmployeePortal />;
      default:
        return <Dashboard onNavigate={setActiveTab} />;
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen w-screen bg-stone-50 flex items-center justify-center text-zinc-500 gap-2.5 font-sans">
        <div className="w-4 h-4 border-2 border-accent-600 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs">Verifying session...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  return (
    <div className="flex h-screen w-screen bg-stone-50 overflow-hidden font-sans">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        pendingLeavesCount={pendingLeavesCount}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar
          activeTab={activeTab}
          onRefreshAll={loadPendingCount}
          onToggleMobileMenu={() => setMobileMenuOpen(prev => !prev)}
        />

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 md:px-8">
          <div className="max-w-6xl mx-auto">
            <Suspense fallback={<PageLoader />}>
              {renderActivePage()}
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
