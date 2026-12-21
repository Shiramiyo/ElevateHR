import React, { useState, useEffect } from 'react';
import { FileSpreadsheet, FileText, Users, Receipt, CalendarCheck2, Clock } from 'lucide-react';
import { api } from '../services/api';
import { exportService } from '../services/exportService';
import { pdfService } from '../services/pdfService';
import { Employee, PayrollRun, LeaveRequest, AttendanceRecord } from '../types';

export const Reports: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<PayrollRun[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAll = async () => {
      try {
        setLoading(true);
        const [eData, pData, lData, aData] = await Promise.all([
          api.getEmployees(),
          api.getPayrollRuns(),
          api.getLeaves(),
          api.getAttendance()
        ]);
        setEmployees(eData);
        setPayrollRuns(pData);
        setLeaves(lData);
        setAttendance(aData);
      } catch (err) {
        console.error('Failed to load reporting data:', err);
      } finally {
        setLoading(false);
      }
    };
    loadAll();
  }, []);

  const latestRun = payrollRuns[0];
  const approvedLeavesCount = leaves.filter(l => l.status === 'Approved').length;
  const leaveApprovalRate = leaves.length > 0 ? `${Math.round((approvedLeavesCount / leaves.length) * 100)}%` : '—';
  const onTimeAttendance = attendance.filter(a => a.status === 'Present').length;
  const punctualityRate = attendance.length > 0 ? `${((onTimeAttendance / attendance.length) * 100).toFixed(1)}%` : '—';

  if (loading) {
    return <div className="py-16 text-center text-xs text-zinc-500">Loading report datasets...</div>;
  }

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Reports &amp; exports</h1>
        <p className="text-xs text-zinc-500 mt-1">
          Download structured Excel workbooks and PDF summaries for finance, compliance, and audit review.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Employee Roster */}
        <div className="bg-white rounded-lg p-5 border border-stone-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-zinc-500" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-zinc-900">Employee master roster</h2>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Directory with positions, contracts, NSSF numbers, work permits, and leave balances.
            </p>

            <dl className="mt-4 pt-3 border-t border-stone-100 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-zinc-500">Total records</dt>
                <dd className="font-medium text-zinc-900 tabular-nums">{employees.length} employees</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Columns</dt>
                <dd className="text-zinc-700">ID, Dept, Role, Contract, NSSF, Salary</dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 pt-4 border-t border-stone-100 flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportService.exportEmployeesToExcel(employees)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 bg-white hover:bg-stone-50 text-zinc-800 text-xs font-medium rounded-md border border-stone-200 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() => pdfService.generateEmployeeRosterPDF(employees)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium rounded-md transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Payroll Summary */}
        <div className="bg-white rounded-lg p-5 border border-stone-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <Receipt className="w-4 h-4 text-zinc-500" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-zinc-900">Payroll &amp; tax summary</h2>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Gross compensation, progressive tax withholdings, NSSF contributions, and net disbursement.
            </p>

            <dl className="mt-4 pt-3 border-t border-stone-100 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-zinc-500">Latest cycle</dt>
                <dd className="font-medium text-zinc-900">{latestRun ? latestRun.monthLabel : 'No finalized runs'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Net disbursement</dt>
                <dd className="font-mono font-semibold text-accent-600 tabular-nums">
                  ${latestRun ? latestRun.totalNet.toLocaleString() : '0.00'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 pt-4 border-t border-stone-100 flex items-center gap-2">
            <button
              type="button"
              disabled={!latestRun}
              onClick={() => latestRun && exportService.exportPayrollToExcel(latestRun)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 bg-white hover:bg-stone-50 disabled:opacity-50 text-zinc-800 text-xs font-medium rounded-md border border-stone-200 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              disabled={!latestRun}
              onClick={() => latestRun && pdfService.generatePayrollSummaryPDF(latestRun)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium rounded-md transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Leave Records */}
        <div className="bg-white rounded-lg p-5 border border-stone-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <CalendarCheck2 className="w-4 h-4 text-zinc-500" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-zinc-900">Leave &amp; absence ledger</h2>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Submitted requests, approval decisions, reviewer remarks, and day totals.
            </p>

            <dl className="mt-4 pt-3 border-t border-stone-100 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-zinc-500">Logged applications</dt>
                <dd className="font-medium text-zinc-900 tabular-nums">{leaves.length} records</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Approval rate</dt>
                <dd className="font-medium text-zinc-900 tabular-nums">{leaveApprovalRate}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 pt-4 border-t border-stone-100 flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportService.exportLeavesToExcel(leaves)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 bg-white hover:bg-stone-50 text-zinc-800 text-xs font-medium rounded-md border border-stone-200 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() => pdfService.generateLeaveReportPDF(leaves)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium rounded-md transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Attendance Log */}
        <div className="bg-white rounded-lg p-5 border border-stone-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-zinc-500" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-zinc-900">Attendance &amp; hours</h2>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Clock-in/out timestamps, daily hours worked, and remote vs. office breakdown.
            </p>

            <dl className="mt-4 pt-3 border-t border-stone-100 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-zinc-500">On-time punctuality</dt>
                <dd className="font-medium text-zinc-900 tabular-nums">{punctualityRate}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Standard shift</dt>
                <dd className="text-zinc-700 tabular-nums">08:00 – 17:00</dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 pt-4 border-t border-stone-100">
            <button
              type="button"
              onClick={() => exportService.exportAttendanceToExcel(attendance)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 bg-white hover:bg-stone-50 text-zinc-800 text-xs font-medium rounded-md border border-stone-200 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" />
              <span>Export Excel log</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
