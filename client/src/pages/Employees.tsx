import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  Search,
  Plus,
  Filter,
  Download,
  FileSpreadsheet,
  FileText,
  Edit2,
  Trash2,
  UserX,
  Eye,
  Mail,
  Phone,
  Building,
  ShieldCheck,
  Calendar,
  DollarSign,
  Camera,
  Upload,
  Globe,
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Briefcase,
  Copy,
  Check,
  KeyRound,
  RefreshCw,
  X
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { Employee, OnboardingCredentials, WorkPermitStatus } from '../types';
import { api } from '../services/api';
import { exportService } from '../services/exportService';
import { pdfService } from '../services/pdfService';
import { compressAndValidateImage } from '../services/imageUtils';

const PRESET_AVATARS = [
  { label: 'Female 1 (Sophea)', url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80' },
  { label: 'Male 1 (Vannak)', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80' },
  { label: 'Male 2 (Jean-Luc)', url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80' },
  { label: 'Female 2 (Sarah)', url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&auto=format&fit=crop&q=80' },
  { label: 'Male 3 (Darith)', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80' },
  { label: 'Female 3 (Bopha)', url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80' },
  { label: 'Male 4 (Kosal)', url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80' },
  { label: 'Female 4 (Sokha)', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&auto=format&fit=crop&q=80' },
];

const NATIONALITIES = [
  { code: 'Cambodian', label: '🇰🇭 Cambodian', isForeign: false },
  { code: 'French', label: '🇫🇷 French', isForeign: true },
  { code: 'Australian', label: '🇦🇺 Australian', isForeign: true },
  { code: 'Malaysian', label: '🇲🇾 Malaysian', isForeign: true },
  { code: 'Singaporean', label: '🇸🇬 Singaporean', isForeign: true },
  { code: 'Chinese', label: '🇨🇳 Chinese', isForeign: true },
  { code: 'Vietnamese', label: '🇻🇳 Vietnamese', isForeign: true },
  { code: 'American', label: '🇺🇸 American', isForeign: true },
  { code: 'British', label: '🇬🇧 British', isForeign: true },
  { code: 'Japanese', label: '🇯🇵 Japanese', isForeign: true },
  { code: 'Other', label: '🌐 Other Expatriate', isForeign: true },
];

export const Employees: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedOrigin, setSelectedOrigin] = useState('All');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [activeEmployee, setActiveEmployee] = useState<Employee | null>(null);
  const [onboardingResult, setOnboardingResult] = useState<{ employee: Employee; credentials: OnboardingCredentials } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [formError, setFormError] = useState('');

  // File input refs for Add and Edit
  const addFileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  // Form State for Add / Edit
  const [formData, setFormData] = useState<Partial<Employee>>({
    firstName: '',
    lastName: '',
    email: '',
    personalEmail: '',
    phone: '',
    gender: 'Male',
    dateOfBirth: '1995-01-01',
    position: '',
    department: 'Engineering',
    role: 'employee',
    status: 'Active',
    contractType: 'Full-time',
    contractStartDate: new Date().toISOString().split('T')[0],
    contractEndDate: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
    baseSalary: 1200,
    currency: 'USD',
    nssfNumber: '',
    nationalId: '',
    address: 'Phnom Penh, Cambodia',
    bankName: 'ABA Bank',
    bankAccountNumber: '',
    avatar: '',
    nationality: 'Cambodian',
    isForeignWorker: false,
    passportNumber: '',
    passportExpiryDate: '',
    visaType: 'EB Business Visa (1-Year)',
    visaExpiryDate: '',
    workPermitNumber: '',
    workPermitIssueDate: '',
    workPermitExpiryDate: '',
    emergencyContact: {
      name: '',
      relationship: 'Family',
      phone: ''
    }
  });

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const data = await api.getEmployees({
        search,
        department: selectedDept,
        status: selectedStatus,
        origin: selectedOrigin
      });
      setEmployees(data);
    } catch (err) {
      console.error('Failed to fetch employees:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEmployees();
    }, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [search, selectedDept, selectedStatus, selectedOrigin]);

  const generateTempPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return `Ehr-${code}!`;
  };

  const handleOpenAdd = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const nextYearStr = new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0];
    setFormError('');
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      personalEmail: '',
      phone: '',
      gender: 'Male',
      dateOfBirth: '1995-01-01',
      position: '',
      department: 'Engineering',
      role: 'employee',
      status: 'Active',
      contractType: 'Full-time',
      contractStartDate: todayStr,
      contractEndDate: nextYearStr,
      baseSalary: 1200,
      currency: 'USD',
      password: '',
      nssfNumber: `NSSF-${Math.floor(10000000 + Math.random() * 90000000)}`,
      nationalId: `${Math.floor(100000000 + Math.random() * 900000000)}`,
      address: 'Phnom Penh, Cambodia',
      bankName: 'ABA Bank',
      bankAccountNumber: `00${Math.floor(1000000 + Math.random() * 9000000)}`,
      avatar: '',
      nationality: 'Cambodian',
      isForeignWorker: false,
      passportNumber: '',
      passportExpiryDate: '',
      visaType: 'EB Business Visa (1-Year)',
      visaExpiryDate: '',
      workPermitNumber: '',
      workPermitIssueDate: '',
      workPermitExpiryDate: '',
      emergencyContact: {
        name: 'Emergency Contact',
        relationship: 'Family',
        phone: '+855 12 000 111'
      }
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (emp: Employee) => {
    setActiveEmployee(emp);
    setFormData(emp);
    setIsEditModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressedDataUrl = await compressAndValidateImage(file);
      setFormData(prev => ({ ...prev, avatar: compressedDataUrl }));
    } catch (err: any) {
      alert(err.message || 'Image processing failed');
    }
  };

  const handleNationalityChange = (nat: string) => {
    const isForeign = nat !== 'Cambodian';
    setFormData(prev => ({
      ...prev,
      nationality: nat,
      isForeignWorker: isForeign,
      visaType: isForeign && !prev.visaType ? 'EB Business Visa (1-Year)' : prev.visaType,
      workPermitNumber: isForeign && !prev.workPermitNumber ? `FWCMS-2026-${Math.floor(100000 + Math.random() * 900000)}` : prev.workPermitNumber
    }));
  };

  const validateWorkerCompliance = (): boolean => {
    if (formData.isForeignWorker) {
      if (!formData.workPermitNumber?.trim()) {
        alert('Work permit number is required for foreign workers under Cambodia MoLVT regulations.');
        return false;
      }
      if (formData.workPermitIssueDate && formData.workPermitExpiryDate) {
        if (new Date(formData.workPermitExpiryDate) <= new Date(formData.workPermitIssueDate)) {
          alert('Work permit expiry date must be strictly after the issue date.');
          return false;
        }
      }
    }
    return true;
  };

  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateWorkerCompliance()) return;
    setFormError('');
    try {
      const created = await api.createEmployee(formData);
      setIsAddModalOpen(false);
      fetchEmployees();
      if (created.onboardingCredentials) {
        setCopiedCreds(false);
        setOnboardingResult({
          employee: created,
          credentials: created.onboardingCredentials
        });
      }
    } catch (err: any) {
      console.error('Failed to create employee:', err);
      setFormError(err?.message || 'Failed to create employee.');
    }
  };

  const buildWelcomeMessage = (emp: Employee, creds: OnboardingCredentials) => {
    const origin = creds.loginUrl || window.location.origin;
    return [
      `Hi ${emp.firstName},`,
      '',
      `Welcome to the team! Your ElevateHR account (${emp.id}) is ready.`,
      '',
      `Sign-in URL: ${origin}`,
      `Work Email (Login ID): ${creds.workEmail}`,
      `Temporary Password: ${creds.temporaryPassword}`,
      '',
      'Please sign in and update your password from the top-right profile menu (Change password).',
      '',
      'Best regards,',
      'Human Resources'
    ].join('\n');
  };

  const handleCopyCredentials = async () => {
    if (!onboardingResult) return;
    const text = buildWelcomeMessage(onboardingResult.employee, onboardingResult.credentials);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      alert(text);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmployee) return;
    if (!validateWorkerCompliance()) return;
    try {
      await api.updateEmployee(activeEmployee.id, formData);
      setIsEditModalOpen(false);
      fetchEmployees();
    } catch (err) {
      console.error('Failed to update employee:', err);
    }
  };

  const handleArchive = async (id: string, name: string) => {
    if (!window.confirm(`Archive account for ${name}? The employee will be deactivated and unable to log in, but historical records will be preserved.`)) return;
    try {
      await api.deleteEmployee(id, false);
      fetchEmployees();
    } catch (err) {
      console.error('Failed to archive employee:', err);
    }
  };

  const handlePermanentDelete = async (id: string, name: string) => {
    if (!window.confirm(`⚠️ PERMANENT DELETE: Are you sure you want to permanently delete ${name} from the database? This action CANNOT be undone.`)) return;
    try {
      await api.deleteEmployee(id, true);
      fetchEmployees();
    } catch (err) {
      console.error('Failed to permanently delete employee:', err);
    }
  };

  const handleView = (emp: Employee) => {
    setActiveEmployee(emp);
    setIsViewModalOpen(true);
  };

  const departments = ['All', 'Human Resources', 'Engineering', 'Design', 'Finance', 'Marketing', 'Quality Assurance'];
  const statuses = ['All', 'Active', 'Probation', 'Archived'];
  const originFilters = [
    { value: 'All', label: 'All nationalities' },
    { value: 'Cambodian', label: 'Cambodian nationals' },
    { value: 'Foreign', label: 'Foreign workers' },
    { value: 'ExpiringPermits', label: 'Expiring permits' },
  ];

  const expiringPermitsCount = employees.filter(e => e.isForeignWorker && (e.workPermitStatus === 'Expiring Soon' || e.workPermitStatus === 'Expired')).length;

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold text-zinc-900 tracking-tight">Employees</h1>
            {expiringPermitsCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-amber-50 text-amber-900 text-xs font-medium rounded-md border border-amber-200">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                {expiringPermitsCount} permit{expiringPermitsCount > 1 ? 's' : ''} expiring
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            Staff records, employment contracts, NSSF numbers, and MoLVT foreign work permit tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportService.exportEmployeesToExcel(employees)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-50 text-zinc-700 text-xs font-medium rounded-md border border-stone-200 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => pdfService.generateEmployeeRosterPDF(employees)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-50 text-zinc-700 text-xs font-medium rounded-md border border-stone-200 transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-accent-600 hover:bg-accent-700 text-white text-xs font-medium rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Add employee</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, ID, position, nationality, or work permit..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-stone-200 rounded-md text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedOrigin}
            onChange={e => setSelectedOrigin(e.target.value)}
            className="bg-white border border-stone-200 rounded-md px-3 py-2 text-xs font-medium text-zinc-700 focus:outline-none focus:border-accent-600"
          >
            {originFilters.map(o => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={selectedDept}
            onChange={e => setSelectedDept(e.target.value)}
            className="bg-white border border-stone-200 rounded-md px-3 py-2 text-xs font-medium text-zinc-700 focus:outline-none focus:border-accent-600"
          >
            {departments.map(d => (
              <option key={d} value={d}>
                {d === 'All' ? 'All departments' : d}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
            className="bg-white border border-stone-200 rounded-md px-3 py-2 text-xs font-medium text-zinc-700 focus:outline-none focus:border-accent-600"
          >
            {statuses.map(s => (
              <option key={s} value={s}>
                {s === 'All' ? 'All statuses' : s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Employees Table */}
      <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-zinc-500 text-xs">Loading employee records...</div>
        ) : employees.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 text-xs">No employees match the current filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 text-zinc-500 border-b border-stone-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Role &amp; position</th>
                  <th className="px-4 py-3 font-medium">Nationality &amp; permit</th>
                  <th className="px-4 py-3 font-medium">Department</th>
                  <th className="px-4 py-3 font-medium text-right">Base salary</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {employees.map(emp => (
                  <tr key={emp.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {emp.avatar ? (
                          <img
                            src={emp.avatar}
                            alt={`${emp.firstName} ${emp.lastName}`}
                            className="w-8 h-8 rounded-md object-cover border border-stone-200"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-md bg-stone-100 text-zinc-700 font-semibold flex items-center justify-center text-xs border border-stone-200">
                            {emp.firstName[0]}
                            {emp.lastName[0]}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-zinc-900 flex items-center gap-1.5">
                            <span>{emp.firstName} {emp.lastName}</span>
                            {emp.isForeignWorker && (
                              <span className="text-[11px] px-1.5 py-0.5 bg-stone-100 text-zinc-700 rounded border border-stone-200 font-normal">
                                Expat
                              </span>
                            )}
                          </div>
                          <div className="text-zinc-500 font-mono">{emp.id}</div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-medium text-zinc-800">{emp.position}</div>
                      <div className="text-zinc-500 capitalize">{emp.role}</div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-medium text-zinc-800">{emp.nationality || 'Cambodian'}</div>
                      {emp.isForeignWorker ? (
                        <div className="mt-1">
                          {emp.workPermitStatus === 'Valid' && (
                            <Badge status="Valid" />
                          )}
                          {emp.workPermitStatus === 'Expiring Soon' && (
                            <Badge status={`Expiring ${emp.workPermitExpiryDate}`} />
                          )}
                          {emp.workPermitStatus === 'Expired' && (
                            <Badge status="Expired" />
                          )}
                          {emp.workPermitStatus === 'Pending Renewal' && (
                            <Badge status="Pending Renewal" />
                          )}
                        </div>
                      ) : (
                        <span className="text-zinc-400">Local (NSSF)</span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-zinc-700">{emp.department}</td>

                    <td className="px-4 py-3.5 text-right font-mono font-medium text-zinc-900 tabular-nums">${emp.baseSalary.toLocaleString()}</td>

                    <td className="px-4 py-3.5">
                      <Badge status={emp.status} />
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => handleView(emp)}
                          className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="View Profile Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(emp)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit Profile"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {emp.status !== 'Archived' && (
                          <button
                            onClick={() => handleArchive(emp.id, `${emp.firstName} ${emp.lastName}`)}
                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Archive / Deactivate Employee"
                          >
                            <UserX className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handlePermanentDelete(emp.id, `${emp.firstName} ${emp.lastName}`)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Permanently Delete from Database"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Employee Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Onboard New Employee"
        subtitle="Create an employee profile with portrait, contract, and Cambodia compliance tracking"
        maxWidth="3xl"
      >
        <form onSubmit={handleSaveAdd} className="space-y-5">
          {/* Portrait Photo Uploader in Add */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-800">Employee Portrait (Photo)</label>
              <span className="text-[11px] text-slate-500 font-medium">Click "Upload Portrait File" or pick a preset</span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="relative group shrink-0">
                {formData.avatar ? (
                  <img
                    src={formData.avatar}
                    alt="Preview"
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-500 shadow-sm"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-slate-200 text-slate-500 flex flex-col items-center justify-center text-xs font-semibold border-2 border-dashed border-slate-300">
                    <Camera className="w-6 h-6 mb-1 text-slate-400" />
                    <span>No Photo</span>
                  </div>
                )}
                {formData.avatar && (
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, avatar: '' }))}
                    className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full p-1 shadow-xs hover:bg-rose-700 transition-colors"
                    title="Remove Photo"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex-1 space-y-2.5 text-center sm:text-left w-full">
                <div className="flex items-center gap-2 justify-center sm:justify-start">
                  <input
                    type="file"
                    ref={addFileInputRef}
                    onChange={handleImageUpload}
                    accept="image/*"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => addFileInputRef.current?.click()}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Portrait File</span>
                  </button>
                  <span className="text-[11px] text-slate-400">PNG, JPG, WebP up to 5MB</span>
                </div>

                {/* Quick Presets Gallery */}
                <div>
                  <span className="text-[11px] text-slate-500 block mb-1 font-medium">Or choose a preset persona photo:</span>
                  <div className="flex items-center gap-1.5 justify-center sm:justify-start flex-wrap">
                    {PRESET_AVATARS.map((p, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => setFormData(prev => ({ ...prev, avatar: p.url }))}
                        className={`p-0.5 rounded-lg border-2 transition-all ${
                          formData.avatar === p.url ? 'border-emerald-600 ring-2 ring-emerald-500/30 scale-110' : 'border-transparent opacity-70 hover:opacity-100 hover:border-slate-300'
                        }`}
                        title={p.label}
                      >
                        <img
                          src={p.url}
                          alt={p.label}
                          className="w-7 h-7 rounded-md object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-medium">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
              <input
                required
                type="text"
                value={formData.firstName}
                onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
              <input
                required
                type="text"
                value={formData.lastName}
                onChange={e => setFormData({ ...formData, lastName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email (Login ID) *</label>
              <input
                required
                type="email"
                placeholder="e.g. name@elevatehr.com"
                value={formData.email}
                onChange={e => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Personal Email (Welcome Email)</label>
              <input
                type="email"
                placeholder="Optional: e.g. name@gmail.com"
                value={formData.personalEmail || ''}
                onChange={e => setFormData({ ...formData, personalEmail: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Temporary Login Password</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Blank = default (password123)"
                  value={formData.password || ''}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, password: generateTempPassword() })}
                  className="px-2.5 py-2 text-xs font-medium text-zinc-700 bg-stone-100 hover:bg-stone-200 border border-stone-200 rounded-xl inline-flex items-center gap-1 shrink-0 transition-colors"
                  title="Generate a random temporary password"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Generate</span>
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                required
                type="text"
                value={formData.phone}
                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Position / Title *</label>
              <input
                required
                type="text"
                value={formData.position}
                onChange={e => setFormData({ ...formData, position: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department *</label>
              <select
                value={formData.department}
                onChange={e => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none font-semibold text-slate-700"
              >
                {departments.filter(d => d !== 'All').map(d => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Base Monthly Salary (USD) *</label>
              <input
                required
                type="number"
                min="100"
                value={formData.baseSalary}
                onChange={e => setFormData({ ...formData, baseSalary: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nationality *</label>
              <select
                value={formData.nationality || 'Cambodian'}
                onChange={e => handleNationalityChange(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none font-semibold text-slate-700"
              >
                {NATIONALITIES.map(n => (
                  <option key={n.code} value={n.code}>
                    {n.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Cambodia MoLVT Foreign Worker Work Permit Section */}
          {formData.isForeignWorker && (
            <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                  <Globe className="w-4 h-4 text-blue-600" />
                  <span>Cambodia Foreign Worker & Work Permit Compliance (MoLVT / FWCMS)</span>
                </div>
                <span className="text-[11px] px-2 py-0.5 bg-blue-200/60 text-blue-800 rounded font-semibold">
                  Required by Cambodia Labour Law Arts. 261-265
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Passport Number *</label>
                  <input
                    type="text"
                    placeholder="e.g. FR-9821039A"
                    value={formData.passportNumber || ''}
                    onChange={e => setFormData({ ...formData, passportNumber: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Passport Expiry Date</label>
                  <input
                    type="date"
                    value={formData.passportExpiryDate || ''}
                    onChange={e => setFormData({ ...formData, passportExpiryDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Cambodia Visa Type</label>
                  <input
                    type="text"
                    placeholder="e.g. EB Business Visa (1-Year)"
                    value={formData.visaType || 'EB Business Visa (1-Year)'}
                    onChange={e => setFormData({ ...formData, visaType: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Visa Expiry Date</label>
                  <input
                    type="date"
                    value={formData.visaExpiryDate || ''}
                    onChange={e => setFormData({ ...formData, visaExpiryDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">MoLVT / FWCMS Work Permit Card # *</label>
                  <input
                    type="text"
                    placeholder="e.g. FWCMS-2026-881920"
                    value={formData.workPermitNumber || ''}
                    onChange={e => setFormData({ ...formData, workPermitNumber: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Work Permit Issue Date</label>
                  <input
                    type="date"
                    value={formData.workPermitIssueDate || ''}
                    onChange={e => setFormData({ ...formData, workPermitIssueDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Work Permit Expiry Date *</label>
                  <input
                    type="date"
                    value={formData.workPermitExpiryDate || ''}
                    onChange={e => setFormData({ ...formData, workPermitExpiryDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">MoLVT Work Permit Card Scan (.pdf, .jpg, .png)</label>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        setFormData(prev => ({
                          ...prev,
                          workPermitDocument: {
                            fileName: file.name,
                            fileData: reader.result as string,
                            fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`
                          } as any
                        }));
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="w-full text-xs text-slate-500 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer"
                  />
                  {(formData as any).workPermitDocument?.fileName && (
                    <span className="text-[11px] text-emerald-700 font-semibold mt-1 inline-block">
                      ✓ Attached: {(formData as any).workPermitDocument.fileName}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contract Start Date *</label>
              <input
                required
                type="date"
                value={formData.contractStartDate}
                onChange={e => setFormData({ ...formData, contractStartDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contract End Date</label>
              <input
                type="date"
                value={formData.contractEndDate}
                onChange={e => setFormData({ ...formData, contractEndDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NSSF Number (Cambodia)</label>
              <input
                type="text"
                value={formData.nssfNumber}
                onChange={e => setFormData({ ...formData, nssfNumber: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">National ID / Resident Card</label>
              <input
                type="text"
                value={formData.nationalId}
                onChange={e => setFormData({ ...formData, nationalId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-700/20 transition-all"
            >
              Save Employee Profile
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Edit Profile: ${activeEmployee?.firstName} ${activeEmployee?.lastName}`}
        subtitle={`ID: ${activeEmployee?.id}`}
        maxWidth="3xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-5">
          {/* Portrait Photo Uploader in Edit */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-800">Update Employee Portrait</label>
              <span className="text-[11px] text-slate-500 font-medium">Click "Change Photo" or pick a preset</span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="relative group shrink-0">
                {formData.avatar ? (
                  <img
                    src={formData.avatar}
                    alt="Preview"
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-500 shadow-sm"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-slate-200 text-slate-500 flex flex-col items-center justify-center text-xs font-semibold border-2 border-dashed border-slate-300">
                    <Camera className="w-6 h-6 mb-1 text-slate-400" />
                    <span>No Photo</span>
                  </div>
                )}
                {formData.avatar && (
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, avatar: '' }))}
                    className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full p-1 shadow-xs hover:bg-rose-700 transition-colors"
                    title="Remove Photo"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex-1 space-y-2.5 text-center sm:text-left w-full">
                <div className="flex items-center gap-2 justify-center sm:justify-start">
                  <input
                    type="file"
                    ref={editFileInputRef}
                    onChange={handleImageUpload}
                    accept="image/*"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => editFileInputRef.current?.click()}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload New Photo</span>
                  </button>
                  <span className="text-[11px] text-slate-400">PNG, JPG, WebP up to 5MB</span>
                </div>

                <div className="flex items-center gap-1.5 justify-center sm:justify-start flex-wrap">
                  {PRESET_AVATARS.map((p, idx) => (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => setFormData(prev => ({ ...prev, avatar: p.url }))}
                      className={`p-0.5 rounded-lg border-2 transition-all ${
                        formData.avatar === p.url ? 'border-emerald-600 ring-2 ring-emerald-500/30 scale-110' : 'border-transparent opacity-70 hover:opacity-100 hover:border-slate-300'
                      }`}
                      title={p.label}
                    >
                      <img
                        src={p.url}
                        alt={p.label}
                        className="w-7 h-7 rounded-md object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
              <input
                required
                type="text"
                value={formData.firstName || ''}
                onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
              <input
                required
                type="text"
                value={formData.lastName || ''}
                onChange={e => setFormData({ ...formData, lastName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Personal Email (Welcome / Recovery)</label>
              <input
                type="email"
                placeholder="Optional: e.g. name@gmail.com"
                value={formData.personalEmail || ''}
                onChange={e => setFormData({ ...formData, personalEmail: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Position *</label>
              <input
                required
                type="text"
                value={formData.position || ''}
                onChange={e => setFormData({ ...formData, position: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department *</label>
              <select
                value={formData.department}
                onChange={e => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none font-semibold text-slate-700"
              >
                {departments.filter(d => d !== 'All').map(d => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Base Monthly Salary (USD) *</label>
              <input
                required
                type="number"
                min="100"
                value={formData.baseSalary || 0}
                onChange={e => setFormData({ ...formData, baseSalary: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nationality *</label>
              <select
                value={formData.nationality || 'Cambodian'}
                onChange={e => handleNationalityChange(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:outline-none font-semibold text-slate-700"
              >
                {NATIONALITIES.map(n => (
                  <option key={n.code} value={n.code}>
                    {n.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Cambodia Work Permit in Edit */}
          {formData.isForeignWorker && (
            <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                  <Globe className="w-4 h-4 text-blue-600" />
                  <span>Cambodia Foreign Worker & Work Permit Compliance (MoLVT / FWCMS)</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Passport Number</label>
                  <input
                    type="text"
                    value={formData.passportNumber || ''}
                    onChange={e => setFormData({ ...formData, passportNumber: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Passport Expiry Date</label>
                  <input
                    type="date"
                    value={formData.passportExpiryDate || ''}
                    onChange={e => setFormData({ ...formData, passportExpiryDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">MoLVT Work Permit Card #</label>
                  <input
                    type="text"
                    value={formData.workPermitNumber || ''}
                    onChange={e => setFormData({ ...formData, workPermitNumber: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Work Permit Issue Date</label>
                  <input
                    type="date"
                    value={formData.workPermitIssueDate || ''}
                    onChange={e => setFormData({ ...formData, workPermitIssueDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">Work Permit Expiry Date</label>
                  <input
                    type="date"
                    value={formData.workPermitExpiryDate || ''}
                    onChange={e => setFormData({ ...formData, workPermitExpiryDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded-xl"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-blue-950 mb-1">MoLVT Work Permit Card Scan (.pdf, .jpg, .png)</label>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        setFormData(prev => ({
                          ...prev,
                          workPermitDocument: {
                            fileName: file.name,
                            fileData: reader.result as string,
                            fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`
                          } as any
                        }));
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="w-full text-xs text-slate-500 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer"
                  />
                  {(formData as any).workPermitDocument?.fileName && (
                    <span className="text-[11px] text-emerald-700 font-semibold mt-1 inline-block">
                      ✓ Attached: {(formData as any).workPermitDocument.fileName}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-700/20 transition-all"
            >
              Update Employee
            </button>
          </div>
        </form>
      </Modal>

      {/* View Full Profile Modal */}
      <Modal
        isOpen={isViewModalOpen}
        onClose={() => setIsViewModalOpen(false)}
        title="Employee Master Record"
        subtitle={activeEmployee ? `${activeEmployee.firstName} ${activeEmployee.lastName} (${activeEmployee.id})` : ''}
        maxWidth="3xl"
      >
        {activeEmployee && (
          <div className="space-y-6">
            {/* Top Identity Card with Portrait Photo */}
            <div className="flex items-center space-x-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
              {activeEmployee.avatar ? (
                <img
                  src={activeEmployee.avatar}
                  alt={`${activeEmployee.firstName} ${activeEmployee.lastName}`}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-500 shadow-md"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-emerald-600 text-white font-black text-2xl flex items-center justify-center shadow-md shadow-emerald-600/20">
                  {activeEmployee.firstName[0]}
                  {activeEmployee.lastName[0]}
                </div>
              )}
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-bold text-slate-900">
                    {activeEmployee.firstName} {activeEmployee.lastName}
                  </h3>
                  <Badge status={activeEmployee.status} />
                  {activeEmployee.isForeignWorker ? (
                    <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-800 rounded-md font-medium border border-blue-200">
                      Foreign Worker ({activeEmployee.nationality})
                    </span>
                  ) : (
                    <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded-md font-medium border border-emerald-200">
                      Cambodian National
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 font-medium mt-0.5">{activeEmployee.position} • {activeEmployee.department}</p>
                <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>Work: {activeEmployee.email}</span>
                  {activeEmployee.personalEmail && <span>Personal: {activeEmployee.personalEmail}</span>}
                  <span>{activeEmployee.phone}</span>
                </p>
              </div>
            </div>


            {/* Profile Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-slate-100 bg-white space-y-2.5">
                <div className="font-bold text-slate-900 border-b pb-2 flex items-center gap-1.5 text-sm">
                  <Building className="w-4 h-4 text-emerald-600" /> Contract & Position
                </div>
                <div className="flex justify-between"><span className="text-slate-500">Employee ID:</span><span className="font-bold font-mono">{activeEmployee.id}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Contract Type:</span><span className="font-semibold">{activeEmployee.contractType}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Start Date:</span><span>{activeEmployee.contractStartDate}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">End Date:</span><span>{activeEmployee.contractEndDate}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Base Salary:</span><span className="font-bold text-emerald-600">${activeEmployee.baseSalary.toLocaleString()} USD</span></div>
              </div>

              <div className="p-4 rounded-xl border border-slate-100 bg-white space-y-2.5">
                <div className="font-bold text-slate-900 border-b pb-2 flex items-center gap-1.5 text-sm">
                  <ShieldCheck className="w-4 h-4 text-blue-600" /> Compliance & Banking
                </div>
                <div className="flex justify-between"><span className="text-slate-500">NSSF Number:</span><span className="font-mono font-semibold">{activeEmployee.nssfNumber}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">National ID / Passport:</span><span className="font-mono">{activeEmployee.nationalId}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Bank Account:</span><span>{activeEmployee.bankAccountNumber} ({activeEmployee.bankName})</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Emergency Contact:</span><span>{activeEmployee.emergencyContact?.name} ({activeEmployee.emergencyContact?.phone})</span></div>
              </div>
            </div>

            {/* Foreign Worker Compliance Card */}
            {activeEmployee.isForeignWorker && (
              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-3">
                <div className="font-bold text-blue-950 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-blue-600" />
                    <span>Cambodia MoLVT Foreign Work Permit Record</span>
                  </div>
                  {activeEmployee.workPermitStatus === 'Valid' && (
                    <span className="text-xs px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-bold border border-emerald-300">
                      FWCMS Valid
                    </span>
                  )}
                  {activeEmployee.workPermitStatus === 'Expiring Soon' && (
                    <span className="text-xs px-2.5 py-0.5 bg-amber-100 text-amber-900 rounded-full font-bold border border-amber-300 animate-pulse">
                      ⚠️ Expiring Soon
                    </span>
                  )}
                  {activeEmployee.workPermitStatus === 'Expired' && (
                    <span className="text-xs px-2.5 py-0.5 bg-rose-100 text-rose-800 rounded-full font-bold border border-rose-300">
                      Expired
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                    <span className="text-[10px] text-slate-400 block">Passport #</span>
                    <span className="font-bold font-mono text-slate-900">{activeEmployee.passportNumber || 'N/A'}</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Exp: {activeEmployee.passportExpiryDate || 'N/A'}</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                    <span className="text-[10px] text-slate-400 block">Visa Type</span>
                    <span className="font-bold text-slate-900">{activeEmployee.visaType || 'EB Business'}</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Exp: {activeEmployee.visaExpiryDate || 'N/A'}</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                    <span className="text-[10px] text-slate-400 block">FWCMS Permit Card #</span>
                    <span className="font-bold font-mono text-blue-700">{activeEmployee.workPermitNumber || 'N/A'}</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Issued: {activeEmployee.workPermitIssueDate || 'N/A'}</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                    <span className="text-[10px] text-slate-400 block">Work Permit Expiry</span>
                    <span className={`font-bold ${activeEmployee.workPermitStatus === 'Expiring Soon' ? 'text-amber-600' : 'text-slate-900'}`}>
                      {activeEmployee.workPermitExpiryDate || 'N/A'}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">MoLVT Quota Compliant</span>
                  </div>
                </div>
              </div>
            )}

            {/* Cambodia Statutory Leave Balance Quotas */}
            <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/70">
              <div className="font-bold text-slate-900 mb-1 text-sm flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span>Statutory Leave Quotas & Balances (Cambodia Labour Law)</span>
                </div>
                <span className="text-[11px] text-slate-400 font-normal">Arts. 166-171, Prakas 267</span>
              </div>
              <p className="text-[11px] text-slate-500 mb-3">
                Includes Annual Leave (+1 day per 3 yrs continuous service) and Special/Family Event Leave.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-3 rounded-xl border border-slate-200/80 text-center">
                  <div className="text-[11px] font-semibold text-slate-500">Annual Leave (Art. 166)</div>
                  <div className="text-lg font-bold text-emerald-600 mt-0.5">{activeEmployee.leaveBalance?.annual?.remaining || 15} days</div>
                  <div className="text-[10px] text-slate-400">{activeEmployee.leaveBalance?.annual?.used || 0} taken of {activeEmployee.leaveBalance?.annual?.total || 18}</div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200/80 text-center">
                  <div className="text-[11px] font-semibold text-slate-500">Special Leave (Prakas 267)</div>
                  <div className="text-lg font-bold text-purple-600 mt-0.5">
                    {activeEmployee.leaveBalance?.special?.remaining ?? activeEmployee.leaveBalance?.casual?.remaining ?? 6} days
                  </div>
                  <div className="text-[10px] text-slate-400">7 days/yr family events</div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200/80 text-center">
                  <div className="text-[11px] font-semibold text-slate-500">Sick Leave (Medical)</div>
                  <div className="text-lg font-bold text-blue-600 mt-0.5">{activeEmployee.leaveBalance?.sick?.remaining || 9} days</div>
                  <div className="text-[10px] text-slate-400">{activeEmployee.leaveBalance?.sick?.used || 0} taken of {activeEmployee.leaveBalance?.sick?.total || 10}</div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200/80 text-center">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {activeEmployee.gender === 'Female' ? 'Maternity Leave (Art. 182)' : 'Paternity Leave'}
                  </div>
                  <div className="text-lg font-bold text-pink-600 mt-0.5">
                    {activeEmployee.gender === 'Female' ? `${activeEmployee.leaveBalance?.maternity?.remaining || 90} days` : `${activeEmployee.leaveBalance?.paternity?.remaining || 3} days`}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {activeEmployee.gender === 'Female' ? '90 calendar days' : '3 days event leave'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors"
              >
                Close Record
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* One-Time Onboarding Credentials Modal */}
      <Modal
        isOpen={Boolean(onboardingResult)}
        onClose={() => setOnboardingResult(null)}
        title="Employee Account Created"
        subtitle={onboardingResult ? `${onboardingResult.employee.firstName} ${onboardingResult.employee.lastName} (${onboardingResult.employee.id})` : ''}
        maxWidth="lg"
      >
        {onboardingResult && (
          <div className="space-y-4 text-xs">
            {onboardingResult.credentials.emailSent ? (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" />
                <div>
                  <p className="font-semibold">Welcome email sent to {onboardingResult.credentials.deliveryEmail}</p>
                  <p className="text-emerald-800 mt-0.5">
                    The new employee received their sign-in URL, work email, and temporary password automatically. The password is stored as a bcrypt hash in PostgreSQL and will not be shown again.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" />
                <div>
                  <p className="font-semibold">Share these login details with the new employee</p>
                  <p className="text-emerald-800 mt-0.5">
                    This temporary password is shown once only and stored as a bcrypt hash in PostgreSQL. Remind the employee to update it from their profile menu after signing in.
                  </p>
                  {onboardingResult.credentials.emailStatus && (
                    <p className="text-emerald-700/90 mt-1 text-[11px]">
                      Auto-email note: {onboardingResult.credentials.emailStatus}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="bg-stone-50 border border-stone-200 rounded-lg divide-y divide-stone-200">
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-zinc-500">Sign-in URL</span>
                <span className="font-mono text-zinc-900 truncate">{onboardingResult.credentials.loginUrl || window.location.origin}</span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-zinc-500">Work Email (Login ID)</span>
                <span className="font-mono font-semibold text-zinc-900">{onboardingResult.credentials.workEmail}</span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-zinc-500">Temporary Password</span>
                <span className="font-mono font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {onboardingResult.credentials.temporaryPassword}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-zinc-500">Send Welcome Email To</span>
                <span className="font-medium text-zinc-900">
                  {onboardingResult.credentials.deliveryEmail}
                  {onboardingResult.employee.personalEmail ? ' (Personal email)' : ' (Work email)'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-stone-100 text-zinc-800 border border-stone-300 rounded-md font-medium transition-colors"
                >
                  {copiedCreds ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCreds ? 'Copied!' : 'Copy login details'}</span>
                </button>
                <a
                  href={`mailto:${encodeURIComponent(onboardingResult.credentials.deliveryEmail)}?subject=${encodeURIComponent('Welcome to ElevateHR - Your Account Login Details')}&body=${encodeURIComponent(buildWelcomeMessage(onboardingResult.employee, onboardingResult.credentials))}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-accent-600 hover:bg-accent-700 text-white rounded-md font-medium transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Open email draft</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => setOnboardingResult(null)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-md font-medium transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
