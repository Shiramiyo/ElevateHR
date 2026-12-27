import { Employee, CreatedEmployeeResponse, LeaveRequest, AttendanceRecord, PayrollRun, DocumentItem, DashboardStats, CloudHealthStatus } from '../types';

const API_BASE = '/api';
const TOKEN_KEY = 'ehr_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function authFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401 && path !== '/auth/login') {
    setStoredToken(null);
    window.dispatchEvent(new Event('ehr:unauthorized'));
  }
  return res;
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    return data?.error || fallback;
  } catch {
    return fallback;
  }
}

export const api = {
  // Public Cloud Health
  async getHealth(): Promise<CloudHealthStatus> {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error('Health check failed');
    return res.json();
  },

  // Auth (bcrypt + JWT)
  async login(email: string, password: string): Promise<{ user: Employee; token: string }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Login failed'));
    }
    return res.json();
  },

  async getMe(): Promise<Employee> {
    const res = await authFetch('/auth/me');
    if (!res.ok) throw new Error(await parseError(res, 'Session expired'));
    return res.json();
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
    const res = await authFetch('/auth/change-password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to change password'));
    return res.json();
  },

  // Stats
  async getStats(): Promise<DashboardStats> {
    const res = await authFetch('/stats');
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch stats'));
    return res.json();
  },

  // Employees
  async getEmployees(params?: { search?: string; department?: string; status?: string; role?: string; origin?: string }): Promise<Employee[]> {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.department) query.append('department', params.department);
    if (params?.status) query.append('status', params.status);
    if (params?.role) query.append('role', params.role);
    if (params?.origin) query.append('origin', params.origin);

    const qs = query.toString();
    const res = await authFetch(`/employees${qs ? `?${qs}` : ''}`);
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch employees'));
    return res.json();
  },

  async getEmployeeById(id: string): Promise<Employee> {
    const res = await authFetch(`/employees/${id}`);
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch employee details'));
    return res.json();
  },

  async createEmployee(data: Partial<Employee>): Promise<CreatedEmployeeResponse> {
    const res = await authFetch('/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to create employee'));
    return res.json();
  },

  async updateEmployee(id: string, data: Partial<Employee>): Promise<Employee> {
    const res = await authFetch(`/employees/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to update employee'));
    return res.json();
  },

  async deleteEmployee(id: string, permanent?: boolean): Promise<{ message: string }> {
    const res = await authFetch(`/employees/${id}${permanent ? '?permanent=true' : ''}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to delete employee'));
    return res.json();
  },

  // Leaves
  async getLeaves(params?: { employeeId?: string; status?: string }): Promise<LeaveRequest[]> {
    const query = new URLSearchParams();
    if (params?.employeeId) query.append('employeeId', params.employeeId);
    if (params?.status) query.append('status', params.status);

    const qs = query.toString();
    const res = await authFetch(`/leaves${qs ? `?${qs}` : ''}`);
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch leave requests'));
    return res.json();
  },

  async applyLeave(data: { employeeId: string; leaveType: string; startDate: string; endDate: string; totalDays: number; reason: string }): Promise<LeaveRequest> {
    const res = await authFetch('/leaves', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to submit leave request'));
    return res.json();
  },

  async updateLeaveStatus(id: string, data: { status: 'Approved' | 'Rejected'; approverName?: string; approverRemarks?: string }): Promise<LeaveRequest> {
    const res = await authFetch(`/leaves/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to update leave status'));
    return res.json();
  },

  // Payroll
  async getPayrollRuns(): Promise<PayrollRun[]> {
    const res = await authFetch('/payroll');
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch payroll history'));
    return res.json();
  },

  async calculatePayroll(month: string): Promise<PayrollRun> {
    const res = await authFetch('/payroll/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ month }),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to calculate payroll'));
    return res.json();
  },

  async finalizePayroll(payrollRun: PayrollRun): Promise<PayrollRun> {
    const res = await authFetch('/payroll/finalize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payrollRun),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to finalize payroll'));
    return res.json();
  },

  // Attendance
  async getAttendance(params?: { employeeId?: string; date?: string }): Promise<AttendanceRecord[]> {
    const query = new URLSearchParams();
    if (params?.employeeId) query.append('employeeId', params.employeeId);
    if (params?.date) query.append('date', params.date);

    const qs = query.toString();
    const res = await authFetch(`/attendance${qs ? `?${qs}` : ''}`);
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch attendance logs'));
    return res.json();
  },

  async clockAttendance(employeeId: string, action: 'clock-in' | 'clock-out', workType?: string): Promise<AttendanceRecord> {
    const res = await authFetch('/attendance/clock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ employeeId, action, workType }),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to clock attendance'));
    return res.json();
  },

  // Documents (PostgreSQL Metadata + Supabase Storage Signed URLs)
  async getDocuments(params?: { employeeId?: string }): Promise<DocumentItem[]> {
    const query = new URLSearchParams();
    if (params?.employeeId) query.append('employeeId', params.employeeId);

    const qs = query.toString();
    const res = await authFetch(`/documents${qs ? `?${qs}` : ''}`);
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch documents'));
    return res.json();
  },

  async uploadDocument(data: { employeeId: string; docType: string; fileName: string; fileSize?: string; category?: string; fileData?: string }): Promise<DocumentItem> {
    const res = await authFetch('/documents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to upload document'));
    return res.json();
  },

  async getDocumentDownload(id: string): Promise<{ mode: string; signedUrl?: string; fileData?: string; fileName: string }> {
    const res = await authFetch(`/documents/${id}/download`);
    if (!res.ok) throw new Error(await parseError(res, 'Failed to prepare document download'));
    return res.json();
  },

  async verifyDocument(id: string, status: 'Verified' | 'Rejected', verifiedBy?: string): Promise<DocumentItem> {
    const res = await authFetch(`/documents/${id}/verify`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, verifiedBy }),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to verify document'));
    return res.json();
  },

  async deleteDocument(id: string): Promise<{ message: string; id: string }> {
    const res = await authFetch(`/documents/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to delete document'));
    return res.json();
  }
};
