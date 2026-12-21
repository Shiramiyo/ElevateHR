import React, { useEffect, useState } from 'react';
import { UserPlus, Receipt, AlertCircle } from 'lucide-react';
import { Badge } from '../components/Badge';
import { DashboardStats } from '../types';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface DashboardProps {
  onNavigate: (tab: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const { role } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const fetchStats = async () => {
    try {
      const data = await api.getStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to load dashboard stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleLeaveDecision = async (leaveId: string, status: 'Approved' | 'Rejected') => {
    setActionError('');
    setActionId(leaveId);
    try {
      await api.updateLeaveStatus(leaveId, {
        status,
        approverRemarks: status === 'Approved' ? 'Approved from Overview' : 'Declined from Overview'
      });
      await fetchStats();
    } catch (err: any) {
      setActionError(err.message || `Could not mark leave as ${status.toLowerCase()}.`);
    } finally {
      setActionId(null);
    }
  };

  if (loading || !stats) {
    return (
      <div className="py-16 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-xs text-zinc-500">
          <div className="w-4 h-4 border-2 border-accent-600 border-t-transparent rounded-full animate-spin" />
          <span>Loading workforce data...</span>
        </div>
      </div>
    );
  }

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const sortedDepts = [...stats.departmentBreakdown].sort((a, b) => b.count - a.count);
  const maxDeptCount = Math.max(1, ...sortedDepts.map(d => d.count));

  const trends = stats.payrollTrends || [];
  const maxPayroll = Math.max(1, ...trends.map(t => Number(t.amount) || 0));

  return (
    <div className="space-y-6 pb-12">
      {/* Direct operational header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Workforce overview</h1>
          <p className="text-xs text-zinc-500 mt-1">{todayFormatted}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('employees')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-accent-600 hover:bg-accent-700 text-white text-xs font-medium rounded-md transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Add employee</span>
          </button>
          {role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('payroll')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-stone-50 text-zinc-800 text-xs font-medium rounded-md border border-stone-200 transition-colors"
            >
              <Receipt className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              <span>Run payroll</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified hairline KPI ledger */}
      <div className="bg-white border border-stone-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-stone-200">
        <div className="p-5">
          <div className="text-xs font-medium text-zinc-500">Active staff</div>
          <div className="text-2xl font-semibold text-zinc-900 tracking-tight tabular-nums mt-1.5">
            {stats.totalEmployees}
          </div>
          <div className="text-xs text-zinc-500 mt-1">Full-time &amp; probation</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-zinc-500">On leave today</div>
          <div className="text-2xl font-semibold text-zinc-900 tracking-tight tabular-nums mt-1.5">
            {stats.onLeaveToday}
          </div>
          <div className="text-xs text-zinc-500 mt-1">Approved absences</div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('leaves')}
          className="p-5 text-left hover:bg-stone-50/80 transition-colors"
        >
          <div className="text-xs font-medium text-zinc-500">Pending leave</div>
          <div className="text-2xl font-semibold text-zinc-900 tracking-tight tabular-nums mt-1.5">
            {stats.pendingLeaves}
          </div>
          <div className="text-xs text-accent-600 font-medium mt-1">
            {stats.pendingLeaves > 0 ? 'Review queue' : 'All caught up'}
          </div>
        </button>

        <div className="p-5">
          <div className="text-xs font-medium text-zinc-500">Monthly base payroll</div>
          <div className="text-2xl font-semibold text-zinc-900 tracking-tight tabular-nums mt-1.5">
            ${stats.monthlyPayrollEstimate.toLocaleString()}
          </div>
          <div className="text-xs text-zinc-500 mt-1 tabular-nums">
            Attendance rate {stats.attendanceRate}%
          </div>
        </div>
      </div>

      {/* Data Pictures Row: Direct-labeled figures, zero rainbow legends */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Payroll Expenditure by Cycle */}
        <figure
          data-picture="payroll-cycles"
          className="lg:col-span-7 bg-white border border-stone-200 rounded-lg p-6 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <figcaption className="text-sm font-semibold text-zinc-900">
                Payroll expenditure by cycle
              </figcaption>
              <p className="text-xs text-zinc-500 mt-0.5">
                Gross USD across finalized runs and current base estimate
              </p>
            </div>
            {role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('payroll')}
                className="text-xs font-medium text-accent-600 hover:text-accent-700 shrink-0"
              >
                Open payroll
              </button>
            )}
          </div>

          {trends.length === 0 ? (
            <p className="text-xs text-zinc-500 py-10 text-center">No payroll cycles recorded yet.</p>
          ) : (
            <div className="space-y-4">
              {trends.map((item, idx) => {
                const isLatest = idx === trends.length - 1;
                const pct = Math.max(4, Math.round((item.amount / maxPayroll) * 100));
                return (
                  <div key={item.month} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs gap-4">
                      <span className={isLatest ? 'font-semibold text-zinc-900' : 'text-zinc-600'}>
                        {item.month}
                      </span>
                      <span className={`font-mono tabular-nums ${isLatest ? 'font-semibold text-zinc-900' : 'text-zinc-600'}`}>
                        ${Number(item.amount).toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-stone-100 rounded-sm overflow-hidden" aria-hidden="true">
                      <div
                        className={`h-full rounded-sm transition-all ${
                          isLatest ? 'bg-accent-600' : 'bg-stone-300'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-zinc-500">
            <span>Highlighted bar marks current period</span>
            <span className="tabular-nums font-mono">Currency: USD</span>
          </div>
        </figure>

        {/* Department Distribution (Direct-labeled horizontal bars) */}
        <figure
          data-picture="department-headcount"
          className="lg:col-span-5 bg-white border border-stone-200 rounded-lg p-6 flex flex-col justify-between"
        >
          <div className="mb-5">
            <figcaption className="text-sm font-semibold text-zinc-900">
              Headcount by department
            </figcaption>
            <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
              {stats.totalEmployees} active staff across {sortedDepts.length} business units
            </p>
          </div>

          <div className="space-y-3.5">
            {sortedDepts.map((dept, index) => {
              const share = stats.totalEmployees > 0
                ? Math.round((dept.count / stats.totalEmployees) * 100)
                : 0;
              const widthPct = Math.max(8, Math.round((dept.count / maxDeptCount) * 100));
              const isLargest = index === 0;

              return (
                <div key={dept.name} className="space-y-1">
                  <div className="flex items-baseline justify-between text-xs gap-2">
                    <span className={isLargest ? 'font-semibold text-zinc-900' : 'text-zinc-700'}>
                      {dept.name}
                    </span>
                    <span className="tabular-nums text-zinc-600 font-mono">
                      <strong className="text-zinc-900 font-semibold">{dept.count}</strong> ({share}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-stone-100 rounded-sm overflow-hidden" aria-hidden="true">
                    <div
                      className={`h-full rounded-sm ${isLargest ? 'bg-accent-600' : 'bg-stone-400'}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </figure>
      </div>

      {/* Recent Leave Queue */}
      <div className="bg-white border border-stone-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Recent leave requests</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Approve or decline pending requests directly; quotas update automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('leaves')}
            className="text-xs font-medium text-accent-600 hover:text-accent-700 shrink-0"
          >
            All requests ({stats.pendingLeaves} pending)
          </button>
        </div>

        {actionError && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-md text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{actionError}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 text-zinc-500 border-b border-stone-200">
              <tr>
                <th className="px-6 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">Leave type</th>
                <th className="px-4 py-3 font-medium">Period</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {stats.recentLeaves.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-zinc-500">
                    No leave requests logged yet.
                  </td>
                </tr>
              ) : (
                stats.recentLeaves.map(leave => (
                  <tr key={leave.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-zinc-900">{leave.employeeName}</div>
                      <div className="text-zinc-500">{leave.department} • <span className="font-mono">{leave.employeeId}</span></div>
                    </td>
                    <td className="px-4 py-3.5 text-zinc-800">{leave.leaveType}</td>
                    <td className="px-4 py-3.5 tabular-nums">
                      <div className="font-medium text-zinc-900">
                        {leave.totalDays} {leave.totalDays === 1 ? 'day' : 'days'}
                      </div>
                      <div className="text-zinc-500">{leave.startDate} to {leave.endDate}</div>
                    </td>
                    <td className="px-4 py-3.5 text-zinc-600 max-w-xs truncate">{leave.reason}</td>
                    <td className="px-4 py-3.5">
                      <Badge status={leave.status} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {leave.status === 'Pending' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={actionId === leave.id}
                            onClick={() => handleLeaveDecision(leave.id, 'Approved')}
                            className="px-2.5 py-1 bg-accent-600 hover:bg-accent-700 disabled:opacity-50 text-white rounded-md font-medium transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={actionId === leave.id}
                            onClick={() => handleLeaveDecision(leave.id, 'Rejected')}
                            className="px-2.5 py-1 bg-white hover:bg-rose-50 disabled:opacity-50 text-rose-700 border border-stone-200 hover:border-rose-200 rounded-md font-medium transition-colors"
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <span className="text-zinc-400">Processed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
