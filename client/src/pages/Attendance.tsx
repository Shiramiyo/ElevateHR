import React, { useState, useEffect } from 'react';
import { Search, FileSpreadsheet, Building, Laptop } from 'lucide-react';
import { Badge } from '../components/Badge';
import { AttendanceRecord } from '../types';
import { api } from '../services/api';
import { exportService } from '../services/exportService';

export const Attendance: React.FC = () => {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [search, setSearch] = useState('');

  const fetchAttendance = async () => {
    try {
      setLoading(true);
      const data = await api.getAttendance(selectedDate ? { date: selectedDate } : undefined);
      setRecords(data);
    } catch (err) {
      console.error('Failed to fetch attendance:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, [selectedDate]);

  const filteredRecords = records.filter(r =>
    r.employeeName.toLowerCase().includes(search.toLowerCase()) ||
    r.employeeId.toLowerCase().includes(search.toLowerCase()) ||
    r.department.toLowerCase().includes(search.toLowerCase())
  );

  const presentCount = filteredRecords.filter(r => r.status === 'Present').length;
  const lateCount = filteredRecords.filter(r => r.status === 'Late').length;
  const attendanceRate = filteredRecords.length > 0
    ? `${(((presentCount + lateCount) / filteredRecords.length) * 100).toFixed(1)}%`
    : '—';

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Attendance log</h1>
          <p className="text-xs text-zinc-500 mt-1">
            Daily punch records, hours worked, and office/remote status (standard shift 08:00–17:00)
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportService.exportAttendanceToExcel(filteredRecords)}
          disabled={filteredRecords.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-stone-50 disabled:opacity-50 text-zinc-800 text-xs font-medium rounded-md border border-stone-200 transition-colors self-start sm:self-auto"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
          <span>Export Excel</span>
        </button>
      </div>

      {/* Unified hairline summary */}
      <div className="bg-white border border-stone-200 rounded-lg grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
        <div className="p-5">
          <div className="text-xs font-medium text-zinc-500">On-time check-ins</div>
          <div className="text-2xl font-semibold text-zinc-900 tabular-nums mt-1.5">{presentCount}</div>
          <div className="text-xs text-zinc-500 mt-1">Clocked in by 08:15</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-zinc-500">Late arrivals</div>
          <div className="text-2xl font-semibold text-zinc-900 tabular-nums mt-1.5">{lateCount}</div>
          <div className="text-xs text-zinc-500 mt-1">Clocked in after 08:15</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-zinc-500">Logged attendance rate</div>
          <div className="text-2xl font-semibold text-zinc-900 tabular-nums mt-1.5">{attendanceRate}</div>
          <div className="text-xs text-zinc-500 mt-1 tabular-nums">
            {filteredRecords.length} {filteredRecords.length === 1 ? 'record' : 'records'} in view
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter by employee, ID, or department..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-stone-200 rounded-md text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}
            className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
              selectedDate === new Date().toISOString().split('T')[0]
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-white text-zinc-700 border-stone-200 hover:bg-stone-50'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate('')}
            className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
              selectedDate === ''
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-white text-zinc-700 border-stone-200 hover:bg-stone-50'
            }`}
          >
            All dates
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-stone-200 rounded-md text-zinc-800 focus:outline-none focus:border-accent-600 tabular-nums"
          />
        </div>
      </div>

      {/* Attendance Table */}
      <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-zinc-500 text-xs">Loading attendance logs...</div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 text-xs">
            No attendance records found{selectedDate ? ` for ${selectedDate}` : ''}. Use the top-bar Clock in button or select All dates to view history.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 text-zinc-500 border-b border-stone-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Department</th>
                  <th className="px-4 py-3 font-medium">Clock in</th>
                  <th className="px-4 py-3 font-medium">Clock out</th>
                  <th className="px-4 py-3 font-medium text-right">Hours</th>
                  <th className="px-4 py-3 font-medium">Mode</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredRecords.map(rec => (
                  <tr key={rec.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-zinc-900">{rec.employeeName}</div>
                      <div className="text-zinc-500 font-mono">{rec.employeeId}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-zinc-600 tabular-nums">{rec.date}</td>
                    <td className="px-4 py-3.5 text-zinc-700">{rec.department}</td>
                    <td className="px-4 py-3.5 font-mono font-medium text-zinc-900 tabular-nums">
                      {rec.clockIn || '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-zinc-600 tabular-nums">
                      {rec.clockOut || 'In progress'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-medium text-zinc-900 tabular-nums">
                      {rec.loggedHours > 0 ? `${rec.loggedHours}h` : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-zinc-700">
                      <span className="inline-flex items-center gap-1.5">
                        {rec.workType === 'Remote' ? (
                          <Laptop className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                        ) : (
                          <Building className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                        )}
                        <span>{rec.workType}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge status={rec.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
