import React, { useState, useEffect } from 'react';
import {
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Edit3
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { PayrollRun, PayrollItem } from '../types';
import { api } from '../services/api';
import { pdfService } from '../services/pdfService';
import { exportService } from '../services/exportService';

export const Payroll: React.FC = () => {
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [currentRun, setCurrentRun] = useState<PayrollRun | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const [editingItem, setEditingItem] = useState<PayrollItem | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const fetchPayrollHistory = async () => {
    try {
      setLoading(true);
      const data = await api.getPayrollRuns();
      setRuns(data);
      if (data.length > 0) {
        setCurrentRun(data[0]);
      }
    } catch (err) {
      console.error('Failed to fetch payroll runs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayrollHistory();
  }, []);

  const handleCalculate = async () => {
    try {
      setLoading(true);
      const draft = await api.calculatePayroll(selectedMonth);
      setCurrentRun(draft);
    } catch (err: any) {
      alert(err.message || 'Failed to generate payroll draft.');
    } finally {
      setLoading(false);
    }
  };

  const handleFinalize = async () => {
    if (!currentRun) return;
    if (!window.confirm(`Finalize payroll for ${currentRun.monthLabel}? Net total: $${currentRun.totalNet.toLocaleString()}`)) return;

    try {
      setFinalizing(true);
      const finalized = await api.finalizePayroll(currentRun);
      setCurrentRun(finalized);
      fetchPayrollHistory();
    } catch (err: any) {
      alert(err.message || 'Failed to finalize payroll.');
    } finally {
      setFinalizing(false);
    }
  };

  const handleOpenEditItem = (item: PayrollItem) => {
    setEditingItem({ ...item });
    setIsEditModalOpen(true);
  };

  const handleSaveItemEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !currentRun) return;

    const base = Number(editingItem.baseSalary) || 0;
    const allow = Number(editingItem.allowances) || 0;
    const otHours = Number(editingItem.overtimeHours) || 0;
    const otPay = Number((otHours * (base / 160) * 1.5).toFixed(2));
    const bonus = Number(editingItem.bonus) || 0;
    const ded = Number(editingItem.deductions) || 0;
    const gross = Number(Math.max(0, base + allow + otPay + bonus - ded).toFixed(2));

    let taxRate = 0;
    let taxAmount = 0;
    if (gross > 3125) { taxRate = 20; taxAmount = 318.75 + (gross - 3125) * 0.20; }
    else if (gross > 2125) { taxRate = 15; taxAmount = 168.75 + (gross - 2125) * 0.15; }
    else if (gross > 500) { taxRate = 10; taxAmount = 6.25 + (gross - 500) * 0.10; }
    else if (gross > 375) { taxRate = 5; taxAmount = (gross - 375) * 0.05; }
    taxAmount = Number(taxAmount.toFixed(2));

    const nssf = Number((Math.min(base, 3000) * 0.04).toFixed(2));
    const net = Number(Math.max(0, gross - taxAmount - nssf).toFixed(2));

    const updatedItem: PayrollItem = {
      ...editingItem,
      overtimePay: otPay,
      grossSalary: gross,
      taxRate,
      taxAmount,
      nssfContribution: nssf,
      netPay: net
    };

    const updatedItems = currentRun.items.map(it => it.employeeId === updatedItem.employeeId ? updatedItem : it);
    setCurrentRun({
      ...currentRun,
      totalGross: Number(updatedItems.reduce((s, i) => s + i.grossSalary, 0).toFixed(2)),
      totalNet: Number(updatedItems.reduce((s, i) => s + i.netPay, 0).toFixed(2)),
      totalTax: Number(updatedItems.reduce((s, i) => s + i.taxAmount, 0).toFixed(2)),
      totalNssf: Number(updatedItems.reduce((s, i) => s + i.nssfContribution, 0).toFixed(2)),
      items: updatedItems
    });

    setIsEditModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Payroll ledger</h1>
          <p className="text-xs text-zinc-500 mt-1">
            Monthly salary runs factoring progressive tax brackets, 4% NSSF cap, overtime (1.5x), and unpaid leave.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {runs.length > 0 && (
            <select
              value={currentRun?.status === 'Finalized' ? currentRun.id : ''}
              onChange={e => {
                const found = runs.find(r => r.id === e.target.value);
                if (found) setCurrentRun(found);
              }}
              className="bg-white px-3 py-2 rounded-md border border-stone-200 text-xs font-medium text-zinc-700 focus:outline-none focus:border-accent-600"
              title="Select finalized payroll cycle"
            >
              <option value="" disabled>History ({runs.length})</option>
              {runs.map(r => (
                <option key={r.id} value={r.id}>
                  {r.monthLabel} ({r.status})
                </option>
              ))}
            </select>
          )}

          <input
            type="month"
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-stone-200 rounded-md text-zinc-800 focus:outline-none focus:border-accent-600 tabular-nums"
          />

          <button
            type="button"
            onClick={handleCalculate}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-accent-600 hover:bg-accent-700 disabled:opacity-60 text-white text-xs font-medium rounded-md transition-colors"
          >
            <Calculator className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{loading ? 'Calculating...' : 'Generate draft'}</span>
          </button>

          {currentRun && (
            <>
              <button
                type="button"
                onClick={() => exportService.exportPayrollToExcel(currentRun)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-50 text-zinc-700 text-xs font-medium rounded-md border border-stone-200 transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() => pdfService.generatePayrollSummaryPDF(currentRun)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-50 text-zinc-700 text-xs font-medium rounded-md border border-stone-200 transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
                <span>PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {currentRun && (
        <>
          {/* Unified 4-cell hairline totals strip */}
          <div className="bg-white border border-stone-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-stone-200">
            <div className="p-5">
              <div className="text-xs font-medium text-zinc-500">Gross payroll</div>
              <div className="text-2xl font-semibold text-zinc-900 tabular-nums mt-1.5">
                ${currentRun.totalGross.toLocaleString()}
              </div>
              <div className="text-xs text-zinc-500 mt-1">Base, allowances &amp; OT</div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-zinc-500">Net disbursement</div>
              <div className="text-2xl font-semibold text-accent-600 tabular-nums mt-1.5">
                ${currentRun.totalNet.toLocaleString()}
              </div>
              <div className="text-xs text-zinc-500 mt-1">Take-home via bank transfer</div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-zinc-500">Salary tax withheld</div>
              <div className="text-2xl font-semibold text-zinc-900 tabular-nums mt-1.5">
                ${currentRun.totalTax.toLocaleString()}
              </div>
              <div className="text-xs text-zinc-500 mt-1">Cambodia TOS brackets</div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-zinc-500">NSSF contribution</div>
              <div className="text-2xl font-semibold text-zinc-900 tabular-nums mt-1.5">
                ${currentRun.totalNssf.toLocaleString()}
              </div>
              <div className="text-xs text-zinc-500 mt-1">4% statutory cap</div>
            </div>
          </div>

          {/* Cycle Status Bar */}
          <div className="bg-white border border-stone-200 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-zinc-900">{currentRun.monthLabel}</h2>
                <Badge status={currentRun.status} />
              </div>
              <p className="text-xs text-zinc-500 tabular-nums">
                Processed by {currentRun.processedBy} on {currentRun.processedDate} • {currentRun.items.length} employees
              </p>
            </div>

            {currentRun.status === 'Draft' ? (
              <button
                type="button"
                onClick={handleFinalize}
                disabled={finalizing}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white font-medium text-xs rounded-md transition-colors self-start sm:self-auto"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{finalizing ? 'Finalizing...' : 'Finalize payroll run'}</span>
              </button>
            ) : (
              <span className="text-xs text-zinc-500 font-medium">Finalized &amp; recorded in PostgreSQL</span>
            )}
          </div>

          {/* Breakdown Table */}
          <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-zinc-500 border-b border-stone-200">
                  <tr>
                    <th className="px-5 py-3 font-medium">Employee</th>
                    <th className="px-3 py-3 font-medium text-right">Base</th>
                    <th className="px-3 py-3 font-medium text-right">Allow.</th>
                    <th className="px-3 py-3 font-medium text-right">OT</th>
                    <th className="px-3 py-3 font-medium text-right">Gross</th>
                    <th className="px-3 py-3 font-medium text-right">Tax</th>
                    <th className="px-3 py-3 font-medium text-right">NSSF</th>
                    <th className="px-3 py-3 font-medium text-right">Net pay</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 tabular-nums">
                  {currentRun.items.map(item => (
                    <tr key={item.employeeId} className="hover:bg-stone-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-zinc-900">{item.employeeName}</div>
                        <div className="text-zinc-500 font-mono">{item.employeeId} • {item.department}</div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-zinc-800">${item.baseSalary.toFixed(2)}</td>
                      <td className="px-3 py-3.5 text-right font-mono text-zinc-600">${item.allowances.toFixed(2)}</td>
                      <td className="px-3 py-3.5 text-right font-mono text-zinc-600">
                        {item.overtimeHours > 0 ? `${item.overtimeHours}h ($${item.overtimePay.toFixed(2)})` : '0h'}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono font-medium text-zinc-900">${item.grossSalary.toFixed(2)}</td>
                      <td className="px-3 py-3.5 text-right font-mono text-zinc-600">
                        ${item.taxAmount.toFixed(2)} <span className="text-zinc-400">({item.taxRate}%)</span>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-zinc-600">${item.nssfContribution.toFixed(2)}</td>
                      <td className="px-3 py-3.5 text-right font-mono font-semibold text-zinc-900">${item.netPay.toFixed(2)}</td>
                      <td className="px-3 py-3.5">
                        <Badge status={item.paymentStatus} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {currentRun.status === 'Draft' && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditItem(item)}
                              className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-stone-100 rounded-md transition-colors"
                              title="Adjust compensation"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => pdfService.generatePayslipPDF(item, currentRun.monthLabel)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-stone-50 text-zinc-700 rounded-md font-medium border border-stone-200 transition-colors"
                          >
                            <Download className="w-3 h-3 text-zinc-500" />
                            <span>Payslip</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Manual Adjustment Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Adjust compensation — ${editingItem?.employeeName}`}
        subtitle={`Employee ID: ${editingItem?.employeeId}`}
        maxWidth="md"
      >
        {editingItem && (
          <form onSubmit={handleSaveItemEdit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Base salary (USD)</label>
                <input
                  type="number"
                  value={editingItem.baseSalary}
                  onChange={e => setEditingItem({ ...editingItem, baseSalary: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-accent-600 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Allowances (USD)</label>
                <input
                  type="number"
                  value={editingItem.allowances}
                  onChange={e => setEditingItem({ ...editingItem, allowances: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-accent-600 tabular-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Overtime hours (1.5x)</label>
                <input
                  type="number"
                  min="0"
                  value={editingItem.overtimeHours}
                  onChange={e => setEditingItem({ ...editingItem, overtimeHours: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-accent-600 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Bonus (USD)</label>
                <input
                  type="number"
                  min="0"
                  value={editingItem.bonus}
                  onChange={e => setEditingItem({ ...editingItem, bonus: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-accent-600 tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Deductions / unpaid leave (USD)</label>
              <input
                type="number"
                min="0"
                value={editingItem.deductions}
                onChange={e => setEditingItem({ ...editingItem, deductions: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-accent-600 tabular-nums"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-stone-100 rounded-md border border-stone-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-accent-600 hover:bg-accent-700 rounded-md"
              >
                Apply override
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
