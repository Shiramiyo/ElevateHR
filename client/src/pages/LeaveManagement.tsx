import React, { useState, useEffect } from 'react';
import { Plus, FileSpreadsheet, FileText, AlertCircle } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { LeaveRequest, Employee } from '../types';
import { api } from '../services/api';
import { exportService } from '../services/exportService';
import { pdfService } from '../services/pdfService';
import { useAuth } from '../context/AuthContext';

export const LeaveManagement: React.FC = () => {
  const { currentUser } = useAuth();
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  // Action Modal State
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequest | null>(null);
  const [actionType, setActionType] = useState<'Approved' | 'Rejected'>('Approved');
  const [approverRemarks, setApproverRemarks] = useState('');
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);

  // New Request Modal State
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newLeaveData, setNewLeaveData] = useState({
    employeeId: '',
    leaveType: 'Annual Leave',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    totalDays: 1,
    reason: ''
  });
  const [submitError, setSubmitError] = useState('');

  const fetchLeaves = async () => {
    try {
      setLoading(true);
      const [leaveData, empData] = await Promise.all([
        api.getLeaves({ status: statusFilter }),
        api.getEmployees()
      ]);
      setLeaves(leaveData);
      setEmployees(empData);
      if (empData.length > 0 && !newLeaveData.employeeId) {
        setNewLeaveData(prev => ({ ...prev, employeeId: empData[0].id }));
      }
    } catch (err) {
      console.error('Failed to fetch leaves:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, [statusFilter]);

  const handleOpenActionModal = (leave: LeaveRequest, type: 'Approved' | 'Rejected') => {
    setSelectedLeave(leave);
    setActionType(type);
    setApproverRemarks(type === 'Approved' ? 'Approved by management' : 'Unable to approve due to team schedule');
    setIsActionModalOpen(true);
  };

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeave) return;
    try {
      await api.updateLeaveStatus(selectedLeave.id, {
        status: actionType,
        approverName: currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'HR Manager',
        approverRemarks
      });
      setIsActionModalOpen(false);
      fetchLeaves();
    } catch (err: any) {
      alert(err.message || 'Failed to process leave request');
    }
  };

  const handleCreateLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    try {
      await api.applyLeave(newLeaveData);
      setIsNewModalOpen(false);
      const today = new Date().toISOString().split('T')[0];
      setNewLeaveData({
        employeeId: employees[0]?.id || '',
        leaveType: 'Annual Leave',
        startDate: today,
        endDate: today,
        totalDays: 1,
        reason: ''
      });
      fetchLeaves();
    } catch (err: any) {
      setSubmitError(err.message || 'Failed to submit leave request');
    }
  };

  const pendingCount = leaves.filter(l => l.status === 'Pending').length;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Leave requests {pendingCount > 0 ? <span className="text-zinc-400 font-normal tabular-nums">({pendingCount} pending)</span> : null}
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            Review employee leave requests with automatic statutory balance validation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportService.exportLeavesToExcel(leaves)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-50 text-zinc-700 text-xs font-medium rounded-md border border-stone-200 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => pdfService.generateLeaveReportPDF(leaves)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-50 text-zinc-700 text-xs font-medium rounded-md border border-stone-200 transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-accent-600 hover:bg-accent-700 text-white text-xs font-medium rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>New request</span>
          </button>
        </div>
      </div>

      {/* Quiet collapsible reference for Cambodia Labour Law standards */}
      <details className="bg-white border border-stone-200 rounded-lg px-4 py-3 text-xs text-zinc-600">
        <summary className="cursor-pointer font-medium text-zinc-800 select-none">
          Statutory leave policy reference (Cambodia Labour Law / MoLVT)
        </summary>
        <div className="mt-2.5 pt-2.5 border-t border-stone-100 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <span className="font-medium text-zinc-900">Annual leave (Art. 166):</span> 18 days/year plus 1 extra day per 3 continuous years of service.
          </div>
          <div>
            <span className="font-medium text-zinc-900">Special leave (Prakas 267):</span> Up to 7 days/year for family events (marriage, paternity, bereavement).
          </div>
          <div>
            <span className="font-medium text-zinc-900">Sick &amp; maternity (Art. 182):</span> 10 paid sick days (Prakas 084) and 90 calendar days maternity leave.
          </div>
        </div>
      </details>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1.5 border-b border-stone-200 pb-3">
        {['All', 'Pending', 'Approved', 'Rejected'].map(status => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              statusFilter === status
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:bg-stone-100 hover:text-zinc-900'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Leaves Table */}
      <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-zinc-500 text-xs">Loading leave requests...</div>
        ) : leaves.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 text-xs">No leave requests match this filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 text-zinc-500 border-b border-stone-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Dates &amp; duration</th>
                  <th className="px-4 py-3 font-medium">Reason</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Reviewer</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {leaves.map(leave => (
                  <tr key={leave.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-zinc-900">{leave.employeeName}</div>
                      <div className="text-zinc-500">{leave.department} • <span className="font-mono">{leave.employeeId}</span></div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-zinc-800">{leave.leaveType}</div>
                      <div className="text-zinc-500 tabular-nums">Applied {leave.appliedDate}</div>
                    </td>
                    <td className="px-4 py-3.5 tabular-nums">
                      <div className="font-medium text-zinc-900">{leave.totalDays} {leave.totalDays === 1 ? 'day' : 'days'}</div>
                      <div className="text-zinc-500">{leave.startDate} to {leave.endDate}</div>
                    </td>
                    <td className="px-4 py-3.5 text-zinc-600 max-w-xs">{leave.reason}</td>
                    <td className="px-4 py-3.5">
                      <Badge status={leave.status} />
                    </td>
                    <td className="px-4 py-3.5 text-zinc-600">
                      {leave.approverName ? (
                        <div>
                          <div className="font-medium text-zinc-800">{leave.approverName}</div>
                          {leave.approverRemarks && (
                            <div className="text-zinc-500">{leave.approverRemarks}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-zinc-400">Pending</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {leave.status === 'Pending' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenActionModal(leave, 'Approved')}
                            className="px-2.5 py-1 bg-accent-600 hover:bg-accent-700 text-white rounded-md font-medium transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenActionModal(leave, 'Rejected')}
                            className="px-2.5 py-1 bg-white hover:bg-rose-50 text-rose-700 rounded-md font-medium border border-stone-200 hover:border-rose-200 transition-colors"
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <span className="text-zinc-400">Closed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Decision Modal */}
      <Modal
        isOpen={isActionModalOpen}
        onClose={() => setIsActionModalOpen(false)}
        title={`${actionType === 'Approved' ? 'Approve' : 'Decline'} leave request`}
        subtitle={selectedLeave ? `${selectedLeave.employeeName} — ${selectedLeave.leaveType} (${selectedLeave.totalDays} days)` : ''}
        maxWidth="md"
      >
        <form onSubmit={handleConfirmAction} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Reviewer note</label>
            <textarea
              required
              rows={3}
              value={approverRemarks}
              onChange={e => setApproverRemarks(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600 focus:outline-none"
              placeholder="Add remarks for the employee record..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setIsActionModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-stone-100 rounded-md border border-stone-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-4 py-2 text-xs font-medium text-white rounded-md transition-colors ${
                actionType === 'Approved'
                  ? 'bg-accent-600 hover:bg-accent-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              Confirm {actionType === 'Approved' ? 'approval' : 'decline'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Submit Leave Modal */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="New leave request"
        subtitle="Balances are verified automatically against remaining statutory quotas."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateLeave} className="space-y-4">
          {submitError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-md text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Employee</label>
            <select
              value={newLeaveData.employeeId}
              onChange={e => setNewLeaveData({ ...newLeaveData, employeeId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600 focus:outline-none"
            >
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName} ({emp.position} — {emp.department})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Leave category</label>
            <select
              value={newLeaveData.leaveType}
              onChange={e => setNewLeaveData({ ...newLeaveData, leaveType: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600 focus:outline-none"
            >
              <option value="Annual Leave">Annual Leave (Art. 166: 18 days/yr + seniority)</option>
              <option value="Special Leave (Family Events)">Special Leave (Prakas 267: 7 days/yr)</option>
              <option value="Sick Leave">Sick Leave (Prakas 084: 10 days paid)</option>
              <option value="Maternity Leave">Maternity Leave (Art. 182: 90 days)</option>
              <option value="Paternity Leave">Paternity Leave (3 days)</option>
              <option value="Marriage Leave">Marriage Leave (3 days)</option>
              <option value="Bereavement Leave">Bereavement Leave (3 days)</option>
              <option value="Unpaid Leave">Unpaid Leave</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Start date</label>
              <input
                required
                type="date"
                value={newLeaveData.startDate}
                onChange={e => {
                  const start = e.target.value;
                  const end = newLeaveData.endDate < start ? start : newLeaveData.endDate;
                  const diff = Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000) + 1);
                  setNewLeaveData({ ...newLeaveData, startDate: start, endDate: end, totalDays: diff });
                }}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600 focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">End date</label>
              <input
                required
                type="date"
                min={newLeaveData.startDate}
                value={newLeaveData.endDate}
                onChange={e => {
                  const end = e.target.value;
                  const diff = Math.max(1, Math.round((new Date(end).getTime() - new Date(newLeaveData.startDate).getTime()) / 86400000) + 1);
                  setNewLeaveData({ ...newLeaveData, endDate: end, totalDays: diff });
                }}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600 focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Total days</label>
            <input
              required
              type="number"
              min="0.5"
              step="0.5"
              value={newLeaveData.totalDays}
              onChange={e => setNewLeaveData({ ...newLeaveData, totalDays: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600 focus:outline-none tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Reason</label>
            <textarea
              required
              rows={2}
              value={newLeaveData.reason}
              onChange={e => setNewLeaveData({ ...newLeaveData, reason: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600 focus:outline-none"
              placeholder="Briefly explain the leave request..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setIsNewModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-stone-100 rounded-md border border-stone-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-accent-600 hover:bg-accent-700 rounded-md"
            >
              Submit request
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
