const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const fs = require('fs');

const db = require('./db');
const storage = require('./services/storage');
const emailService = require('./services/email');
const { signAuthToken, requireAuth, requireRole } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust Render / reverse-proxy headers for accurate rate-limiting & HTTPS detection
app.set('trust proxy', 1);

// 1. Compression & Security Headers
app.use(compression());
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

// 2. CORS Policy
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5000',
  'https://elevatehr-st61.onrender.com'
];
if (process.env.ALLOWED_ORIGIN) {
  process.env.ALLOWED_ORIGIN.split(',').map(o => o.trim()).filter(Boolean).forEach(o => allowedOrigins.push(o));
}

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.onrender.com')) {
      callback(null, true);
    } else {
      callback(new Error('Blocked by CORS policy'));
    }
  },
  credentials: true
}));

// 3. Rate Limiting
const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP. Please try again in 15 minutes.' }
});

const sensitiveActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' }
});

app.use('/api', generalApiLimiter);
app.use('/api/auth/login', sensitiveActionLimiter);
app.use(express.json({ limit: '10mb' }));

// Async route wrapper (Express 4 error safety)
const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// 4. Input sanitization (preserves base64 data URLs while stripping HTML/script tags)
function sanitizeString(str) {
  if (typeof str !== 'string') return str;
  if (str.startsWith('data:')) return str;
  return str.replace(/<[^>]*>?/gm, '').trim();
}

function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const copy = Array.isArray(obj) ? [...obj] : { ...obj };
  for (const key of Object.keys(copy)) {
    if (key === 'password') continue;
    if (typeof copy[key] === 'string') {
      copy[key] = sanitizeString(copy[key]);
    } else if (copy[key] && typeof copy[key] === 'object') {
      copy[key] = sanitizeObject(copy[key]);
    }
  }
  return copy;
}

// 5. Strip sensitive auth fields before returning employee records
function stripSensitiveEmployee(emp) {
  if (!emp) return emp;
  const { password, passwordHash, ...safeEmp } = emp;
  return safeEmp;
}

// Helper: Work permit expiry status
function calculateWorkPermitStatus(emp) {
  if (!emp.isForeignWorker) return 'Not Applicable';
  if (!emp.workPermitExpiryDate) return 'Pending Renewal';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const expiry = new Date(emp.workPermitExpiryDate);
  const diffDays = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Expired';
  if (diffDays <= 60) return 'Expiring Soon';
  return 'Valid';
}

// Helper: Cambodia statutory leave balances
function calculateStatutoryLeaveBalances(contractStartDate, gender, existingBalance = null) {
  const start = contractStartDate ? new Date(contractStartDate) : new Date();
  const now = new Date();
  const diffMs = Math.max(0, now - start);
  const serviceYears = Math.floor(diffMs / (365.25 * 24 * 3600 * 1000));
  const seniorityBonus = Math.floor(serviceYears / 3);
  const totalAnnual = 18 + seniorityBonus;

  const isFemale = String(gender).toLowerCase() === 'female';
  const isMale = String(gender).toLowerCase() === 'male';

  const annualUsed = existingBalance?.annual?.used || 0;
  const specialUsed = existingBalance?.special?.used ?? existingBalance?.casual?.used ?? 0;
  const sickUsed = existingBalance?.sick?.used || 0;
  const maternityUsed = existingBalance?.maternity?.used || 0;
  const paternityUsed = existingBalance?.paternity?.used || 0;

  return {
    annual: {
      total: totalAnnual,
      used: annualUsed,
      remaining: Math.max(0, totalAnnual - annualUsed)
    },
    special: {
      total: 7,
      used: specialUsed,
      remaining: Math.max(0, 7 - specialUsed)
    },
    casual: {
      total: 7,
      used: specialUsed,
      remaining: Math.max(0, 7 - specialUsed)
    },
    sick: {
      total: 10,
      used: sickUsed,
      remaining: Math.max(0, 10 - sickUsed)
    },
    maternity: {
      total: isFemale ? 90 : 0,
      used: maternityUsed,
      remaining: isFemale ? Math.max(0, 90 - maternityUsed) : 0,
      isPaidFiftyPercent: isFemale && serviceYears >= 1
    },
    paternity: {
      total: isMale ? 3 : 0,
      used: paternityUsed,
      remaining: isMale ? Math.max(0, 3 - paternityUsed) : 0
    },
    unpaid: { total: 0, used: 0, remaining: 0 }
  };
}

// Helper: Upload document file to Supabase Cloud Storage when configured
async function storeDocumentBinary({ employeeId, fileName, fileData, fallbackSize }) {
  if (!fileData) {
    return {
      storagePath: null,
      mimeType: null,
      fileSize: fallbackSize || '1.0 MB',
      inlineData: null
    };
  }

  if (storage.isStorageConfigured()) {
    const uploaded = await storage.uploadBase64Document({
      employeeId,
      fileName,
      dataUrl: fileData
    });
    if (uploaded) {
      return {
        storagePath: uploaded.storagePath,
        mimeType: uploaded.mimeType,
        fileSize: uploaded.fileSize,
        inlineData: null
      };
    }
  }

  // Fallback only when Supabase Storage keys are not yet configured locally
  return {
    storagePath: null,
    mimeType: null,
    fileSize: fallbackSize || '1.2 MB',
    inlineData: fileData
  };
}

// --- HEALTH CHECK (Public for Render & Cloud Availability Monitoring) ---
app.get('/api/health', asyncHandler(async (req, res) => {
  const dbHealth = await db.checkDbHealth();
  const storageStatus = storage.getStorageStatus();
  const emailStatus = emailService.getEmailStatus();
  res.json({
    status: 'ok',
    service: 'ElevateHR Cloud API',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Math.round(process.uptime()),
    database: dbHealth,
    storage: storageStatus,
    email: emailStatus,
    timestamp: new Date().toISOString()
  });
}));

// --- AUTHENTICATION (bcrypt + JWT) ---
app.post('/api/auth/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: 'Both email and password are required.' });
  }

  const user = await db.getEmployeeByEmail(email);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  if (user.status === 'Archived' || user.status === 'Terminated') {
    return res.status(403).json({ error: 'This account has been deactivated/archived.' });
  }

  const valid = user.passwordHash ? await bcrypt.compare(String(password), user.passwordHash) : false;
  if (!valid) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const safeUser = stripSensitiveEmployee({
    ...user,
    workPermitStatus: calculateWorkPermitStatus(user)
  });

  const token = signAuthToken(safeUser);
  res.json({ user: safeUser, token });
}));

app.get('/api/auth/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await db.getEmployeeById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Account not found.' });
  }
  res.json(stripSensitiveEmployee({
    ...user,
    workPermitStatus: calculateWorkPermitStatus(user)
  }));
}));

app.put('/api/auth/change-password', requireAuth, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }
  if (String(newPassword).length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }

  const user = await db.getEmployeeById(req.user.id);
  if (!user || !user.passwordHash) {
    return res.status(404).json({ error: 'Account not found.' });
  }

  const valid = await bcrypt.compare(String(currentPassword), user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  const newHash = await bcrypt.hash(String(newPassword), 10);
  await db.updateEmployeePassword(user.id, newHash);
  res.json({ message: 'Password updated successfully.' });
}));

// --- STATS & DASHBOARD (100% Real Data Aggregations) ---
app.get('/api/stats', requireAuth, asyncHandler(async (req, res) => {
  const [employees, leaves, attendance, payrollRuns] = await Promise.all([
    db.getAllEmployees(),
    db.getAllLeaves(),
    db.getAllAttendance(),
    db.getAllPayrollRuns()
  ]);

  const activeEmployees = employees.filter(e => e.status === 'Active' || e.status === 'Probation');
  const pendingLeaves = leaves.filter(l => l.status === 'Pending');
  const todayStr = req.query.date || new Date().toISOString().split('T')[0];
  const onLeaveToday = leaves.filter(l =>
    l.status === 'Approved' && l.startDate <= todayStr && l.endDate >= todayStr
  );

  const deptCounts = {};
  activeEmployees.forEach(e => {
    deptCounts[e.department] = (deptCounts[e.department] || 0) + 1;
  });

  const deptData = Object.keys(deptCounts).map(name => ({
    name,
    count: deptCounts[name]
  }));

  const totalMonthlyPayroll = Number(
    activeEmployees.reduce((sum, e) => sum + (e.baseSalary || 0), 0).toFixed(2)
  );

  // Real attendance punctuality rate from logged records
  const attendedCount = attendance.filter(a => a.status === 'Present' || a.status === 'Late').length;
  const attendanceRate = attendance.length > 0
    ? Number(((attendedCount / attendance.length) * 100).toFixed(1))
    : 100;

  // Real payroll trends from persisted runs + current active month estimate
  const sortedRuns = [...payrollRuns].sort((a, b) => a.month.localeCompare(b.month));
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const currentMonthLabel = new Date(`${currentMonthKey}-01`).toLocaleString('en-US', { month: 'short', year: '2-digit' });

  const payrollTrends = sortedRuns.slice(-5).map(run => ({
    month: new Date(`${run.month}-01`).toLocaleString('en-US', { month: 'short', year: '2-digit' }),
    amount: Number(run.totalGross || 0)
  }));

  const hasCurrentMonthRun = sortedRuns.some(r => r.month === currentMonthKey);
  if (!hasCurrentMonthRun) {
    payrollTrends.push({
      month: `${currentMonthLabel} (Est)`,
      amount: totalMonthlyPayroll
    });
  }

  res.json({
    totalEmployees: activeEmployees.length,
    onLeaveToday: onLeaveToday.length,
    pendingLeaves: pendingLeaves.length,
    monthlyPayrollEstimate: totalMonthlyPayroll,
    attendanceRate,
    departmentBreakdown: deptData,
    payrollTrends,
    recentLeaves: leaves.slice(0, 5)
  });
}));

// --- EMPLOYEES ---
app.get('/api/employees', requireAuth, asyncHandler(async (req, res) => {
  const { search, department, status, role, origin } = req.query;
  let list = await db.getAllEmployees({ search, department, status, role, origin });

  list = list.map(e => ({
    ...e,
    workPermitStatus: calculateWorkPermitStatus(e)
  }));

  if (origin === 'ExpiringPermits') {
    list = list.filter(e => e.isForeignWorker && (e.workPermitStatus === 'Expiring Soon' || e.workPermitStatus === 'Expired'));
  }

  res.json(list.map(stripSensitiveEmployee));
}));

app.get('/api/employees/:id', requireAuth, asyncHandler(async (req, res) => {
  const emp = await db.getEmployeeById(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  emp.workPermitStatus = calculateWorkPermitStatus(emp);
  res.json(stripSensitiveEmployee(emp));
}));

app.post('/api/employees', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const body = sanitizeObject(req.body);
  if (!body.firstName || !body.lastName || !body.email) {
    return res.status(400).json({ error: 'First name, last name, and email are required.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  const personalEmail = body.personalEmail ? String(body.personalEmail).trim() : '';
  if (personalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personalEmail)) {
    return res.status(400).json({ error: 'Please provide a valid personal email address.' });
  }
  if (body.baseSalary !== undefined && (Number.isNaN(Number(body.baseSalary)) || Number(body.baseSalary) < 0)) {
    return res.status(400).json({ error: 'Base salary must be a valid non-negative number.' });
  }

  const existingByEmail = await db.getEmployeeByEmail(body.email);
  if (existingByEmail) {
    return res.status(409).json({ error: 'An employee with this email already exists.' });
  }

  const allEmps = await db.getAllEmployees();
  const maxNum = allEmps.reduce((max, e) => {
    const m = /^EHR-(\d+)$/.exec(e.id);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 1000);
  const newId = body.id || `EHR-${maxNum + 1}`;

  const isForeign = Boolean(body.isForeignWorker || (body.nationality && body.nationality.toLowerCase() !== 'cambodian'));
  const rawPassword = (body.password && String(body.password).trim()) || process.env.DEFAULT_DEMO_PASSWORD || 'password123';
  const passwordHash = await bcrypt.hash(String(rawPassword), 10);

  const newEmp = {
    id: newId,
    firstName: body.firstName || '',
    lastName: body.lastName || '',
    email: body.email || '',
    personalEmail,
    passwordHash,
    phone: body.phone || '',
    gender: body.gender || 'Other',
    dateOfBirth: body.dateOfBirth || '',
    position: body.position || '',
    department: body.department || 'General',
    role: ['admin', 'manager', 'employee'].includes(body.role) ? body.role : 'employee',
    status: body.status || 'Active',
    contractType: body.contractType || 'Full-time',
    contractStartDate: body.contractStartDate || new Date().toISOString().split('T')[0],
    contractEndDate: body.contractEndDate || '2027-12-31',
    baseSalary: Number(body.baseSalary) || 1000,
    currency: body.currency || 'USD',
    nssfNumber: body.nssfNumber || `NSSF-${Math.floor(10000000 + Math.random() * 90000000)}`,
    nationalId: body.nationalId || `${Math.floor(100000000 + Math.random() * 900000000)}`,
    address: body.address || 'Phnom Penh, Cambodia',
    bankName: body.bankName || 'ABA Bank',
    bankAccountNumber: body.bankAccountNumber || '00' + Math.floor(1000000 + Math.random() * 9000000),
    avatar: body.avatar || '',
    nationality: body.nationality || 'Cambodian',
    isForeignWorker: isForeign,
    passportNumber: body.passportNumber || '',
    passportExpiryDate: body.passportExpiryDate || '',
    visaType: body.visaType || (isForeign ? 'EB Business Visa (1-Year)' : ''),
    visaExpiryDate: body.visaExpiryDate || '',
    workPermitNumber: body.workPermitNumber || '',
    workPermitIssueDate: body.workPermitIssueDate || '',
    workPermitExpiryDate: body.workPermitExpiryDate || '',
    emergencyContact: body.emergencyContact || {
      name: 'Primary Contact',
      relationship: 'Family',
      phone: '+855 12 000 000'
    },
    leaveBalance: calculateStatutoryLeaveBalances(
      body.contractStartDate || new Date().toISOString().split('T')[0],
      body.gender || 'Other',
      body.leaveBalance
    )
  };
  newEmp.workPermitStatus = calculateWorkPermitStatus(newEmp);

  const created = await db.createEmployee(newEmp);

  // Upload attached work permit document if present
  if (body.workPermitDocument && created.isForeignWorker) {
    const fileName = body.workPermitDocument.fileName || `FWCMS_Permit_${created.id}.pdf`;
    const stored = await storeDocumentBinary({
      employeeId: created.id,
      fileName,
      fileData: body.workPermitDocument.fileData,
      fallbackSize: body.workPermitDocument.fileSize
    });
    const docs = await db.getAllDocuments();
    await db.createDocument({
      id: `DOC-${1000 + docs.length + 1}-${Date.now().toString().slice(-3)}`,
      employeeId: created.id,
      employeeName: `${created.firstName} ${created.lastName}`,
      docType: 'Foreign Work Permit (MoLVT / FWCMS)',
      fileName,
      fileSize: stored.fileSize,
      storagePath: stored.storagePath,
      mimeType: stored.mimeType,
      fileData: stored.inlineData,
      uploadedAt: new Date().toISOString().split('T')[0],
      status: 'Verified',
      verifiedBy: 'MoLVT Compliance Auto-Check',
      category: 'Work Permit & Visas'
    });
  }

  const configuredOrigin = process.env.ALLOWED_ORIGIN && process.env.ALLOWED_ORIGIN !== '*'
    ? process.env.ALLOWED_ORIGIN.split(',')[0].trim()
    : `${req.protocol}://${req.get('host')}`;
  const deliveryEmail = created.personalEmail || created.email;

  let emailResult = { sent: false, reason: 'Email delivery is not configured (set BREVO_API_KEY and BREVO_SENDER_EMAIL).' };
  if (emailService.isEmailConfigured() && deliveryEmail) {
    emailResult = await emailService.sendWelcomeEmail({
      to: deliveryEmail,
      firstName: created.firstName,
      employeeId: created.id,
      workEmail: created.email,
      temporaryPassword: String(rawPassword),
      loginUrl: configuredOrigin
    });
  }

  res.status(201).json({
    ...stripSensitiveEmployee(created),
    onboardingCredentials: {
      loginUrl: configuredOrigin,
      workEmail: created.email,
      deliveryEmail,
      temporaryPassword: String(rawPassword),
      passwordHashed: true,
      emailSent: Boolean(emailResult.sent),
      emailStatus: emailResult.sent
        ? `Welcome email sent automatically to ${deliveryEmail}.`
        : emailResult.reason
    }
  });
}));

app.put('/api/employees/:id', requireAuth, asyncHandler(async (req, res) => {
  const existing = await db.getEmployeeById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });

  const isAdmin = req.user.role === 'admin';
  const isSelf = req.user.id === req.params.id;
  if (!isAdmin && !isSelf) {
    return res.status(403).json({ error: 'Forbidden: only HR Administrators can modify other employee records.' });
  }

  const body = sanitizeObject(req.body);
  let patch;
  if (isAdmin) {
    patch = { ...body };
    delete patch.id;
    delete patch.passwordHash;
    if (body.password) {
      patch.passwordHash = await bcrypt.hash(String(body.password), 10);
      delete patch.password;
    }
  } else {
    // Non-admin self-service updates restricted to safe profile fields
    patch = {};
    for (const allowedField of ['avatar', 'phone', 'personalEmail', 'address', 'emergencyContact']) {
      if (body[allowedField] !== undefined) patch[allowedField] = body[allowedField];
    }
  }

  const updated = { ...existing, ...patch, id: req.params.id };
  const isForeign = Boolean(updated.nationality && updated.nationality.toLowerCase() !== 'cambodian');
  updated.isForeignWorker = isForeign;
  updated.workPermitStatus = isForeign ? calculateWorkPermitStatus(updated) : 'Not Applicable';

  if (isAdmin && (body.contractStartDate || body.gender)) {
    updated.leaveBalance = calculateStatutoryLeaveBalances(
      updated.contractStartDate,
      updated.gender,
      updated.leaveBalance
    );
  }

  const saved = await db.updateEmployee(req.params.id, updated);

  if (isAdmin && body.workPermitDocument && saved.isForeignWorker) {
    const fileName = body.workPermitDocument.fileName || `FWCMS_Permit_${saved.id}.pdf`;
    const stored = await storeDocumentBinary({
      employeeId: saved.id,
      fileName,
      fileData: body.workPermitDocument.fileData,
      fallbackSize: body.workPermitDocument.fileSize
    });
    const docs = await db.getAllDocuments();
    await db.createDocument({
      id: `DOC-${1000 + docs.length + 1}-${Date.now().toString().slice(-3)}`,
      employeeId: saved.id,
      employeeName: `${saved.firstName} ${saved.lastName}`,
      docType: 'Foreign Work Permit (MoLVT / FWCMS)',
      fileName,
      fileSize: stored.fileSize,
      storagePath: stored.storagePath,
      mimeType: stored.mimeType,
      fileData: stored.inlineData,
      uploadedAt: new Date().toISOString().split('T')[0],
      status: 'Verified',
      verifiedBy: 'MoLVT Compliance Sync',
      category: 'Work Permit & Visas'
    });
  }

  res.json(stripSensitiveEmployee(saved));
}));

app.delete('/api/employees/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const isPermanent = req.query.permanent === 'true';
  const result = await db.deleteEmployee(req.params.id, isPermanent);
  if (!result) return res.status(404).json({ error: 'Employee not found' });

  res.json({
    message: isPermanent ? 'Employee permanently deleted from database' : 'Employee archived successfully',
    employee: stripSensitiveEmployee(result)
  });
}));

// --- LEAVE MANAGEMENT ---
app.get('/api/leaves', requireAuth, asyncHandler(async (req, res) => {
  const { employeeId, status } = req.query;
  const scopedEmployeeId = req.user.role === 'employee' ? req.user.id : employeeId;
  const list = await db.getAllLeaves({ employeeId: scopedEmployeeId, status });
  res.json(list);
}));

app.post('/api/leaves', requireAuth, asyncHandler(async (req, res) => {
  const body = sanitizeObject(req.body);
  const targetEmpId = req.user.role === 'employee' ? req.user.id : (body.employeeId || req.user.id);
  const emp = await db.getEmployeeById(targetEmpId);
  if (!emp) return res.status(400).json({ error: 'Employee not found' });
  if (!body.startDate || !body.endDate || body.endDate < body.startDate) {
    return res.status(400).json({ error: 'End date must be on or after the start date.' });
  }

  let balanceKey = 'annual';
  const lt = (body.leaveType || '').toLowerCase();
  if (lt.includes('sick')) balanceKey = 'sick';
  else if (lt.includes('special') || lt.includes('casual') || lt.includes('marriage') || lt.includes('bereavement')) {
    balanceKey = emp.leaveBalance?.special ? 'special' : 'casual';
  } else if (lt.includes('maternity')) balanceKey = 'maternity';
  else if (lt.includes('paternity')) {
    balanceKey = emp.leaveBalance?.paternity ? 'paternity' : (emp.leaveBalance?.special ? 'special' : 'casual');
  } else if (lt.includes('unpaid')) balanceKey = 'unpaid';

  const daysRequested = Number(body.totalDays) || 1;
  const balance = emp.leaveBalance?.[balanceKey] || { remaining: 10 };

  if (balanceKey !== 'unpaid' && balance.remaining < daysRequested) {
    return res.status(400).json({
      error: `Insufficient ${body.leaveType} balance. You have ${balance.remaining} days remaining, but requested ${daysRequested} days.`
    });
  }

  const allLeaves = await db.getAllLeaves();
  const newLeave = {
    id: `LV-2026-${String(allLeaves.length + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`,
    employeeId: emp.id,
    employeeName: `${emp.firstName} ${emp.lastName}`,
    department: emp.department,
    leaveType: body.leaveType || 'Annual Leave',
    startDate: body.startDate,
    endDate: body.endDate,
    totalDays: daysRequested,
    reason: body.reason || 'Personal matters',
    status: 'Pending',
    appliedDate: new Date().toISOString().split('T')[0],
    approverName: null,
    approverRemarks: null,
    actionDate: null
  };

  const created = await db.createLeave(newLeave);
  res.status(201).json(created);
}));

app.put('/api/leaves/:id/status', requireAuth, requireRole('admin', 'manager'), asyncHandler(async (req, res) => {
  const { status, approverName, approverRemarks } = sanitizeObject(req.body);
  if (!['Approved', 'Rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status. Expected Approved or Rejected.' });
  }

  const leave = await db.getLeaveById(req.params.id);
  if (!leave) return res.status(404).json({ error: 'Leave request not found' });

  const oldStatus = leave.status;
  const emp = await db.getEmployeeById(leave.employeeId);

  let balanceKey = 'annual';
  const lt = (leave.leaveType || '').toLowerCase();
  if (lt.includes('sick')) balanceKey = 'sick';
  else if (lt.includes('special') || lt.includes('casual') || lt.includes('marriage') || lt.includes('bereavement')) {
    balanceKey = emp?.leaveBalance?.special ? 'special' : 'casual';
  } else if (lt.includes('maternity')) balanceKey = 'maternity';
  else if (lt.includes('paternity')) {
    balanceKey = emp?.leaveBalance?.paternity ? 'paternity' : (emp?.leaveBalance?.special ? 'special' : 'casual');
  } else if (lt.includes('unpaid')) balanceKey = 'unpaid';

  let employeeToUpdate = null;

  if (status === 'Approved' && oldStatus !== 'Approved') {
    if (balanceKey !== 'unpaid' && emp && emp.leaveBalance && emp.leaveBalance[balanceKey]) {
      if (emp.leaveBalance[balanceKey].remaining < leave.totalDays) {
        return res.status(400).json({
          error: `Cannot approve: ${emp.firstName} only has ${emp.leaveBalance[balanceKey].remaining} day(s) remaining for ${leave.leaveType}.`
        });
      }
      emp.leaveBalance[balanceKey].used += leave.totalDays;
      emp.leaveBalance[balanceKey].remaining = Math.max(0, emp.leaveBalance[balanceKey].total - emp.leaveBalance[balanceKey].used);
      employeeToUpdate = emp;
    }
  }

  if (oldStatus === 'Approved' && status === 'Rejected') {
    if (balanceKey !== 'unpaid' && emp && emp.leaveBalance && emp.leaveBalance[balanceKey]) {
      emp.leaveBalance[balanceKey].used = Math.max(0, emp.leaveBalance[balanceKey].used - leave.totalDays);
      emp.leaveBalance[balanceKey].remaining = Math.min(
        emp.leaveBalance[balanceKey].total,
        emp.leaveBalance[balanceKey].total - emp.leaveBalance[balanceKey].used
      );
      employeeToUpdate = emp;
    }
  }

  const updatedLeave = {
    ...leave,
    status,
    approverName: approverName || req.user.name || 'HR Administrator',
    approverRemarks: approverRemarks || '',
    actionDate: new Date().toISOString().split('T')[0]
  };

  const saved = await db.updateLeaveAndBalance(updatedLeave, employeeToUpdate);
  res.json(saved);
}));

// --- PAYROLL ENGINE ---
function calculateTax(salary) {
  if (salary <= 375) return { rate: 0, amount: 0 };
  if (salary <= 500) return { rate: 5, amount: Number(((salary - 375) * 0.05).toFixed(2)) };
  if (salary <= 2125) return { rate: 10, amount: Number((6.25 + (salary - 500) * 0.10).toFixed(2)) };
  if (salary <= 3125) return { rate: 15, amount: Number((168.75 + (salary - 2125) * 0.15).toFixed(2)) };
  return { rate: 20, amount: Number((318.75 + (salary - 3125) * 0.20).toFixed(2)) };
}

function calculateNSSF(baseSalary) {
  const capSalary = Math.min(baseSalary, 3000);
  return Number((capSalary * 0.04).toFixed(2));
}

app.get('/api/payroll', requireAuth, asyncHandler(async (req, res) => {
  const runs = await db.getAllPayrollRuns();
  if (req.user.role === 'employee') {
    const filtered = runs.map(run => ({
      ...run,
      items: (run.items || []).filter(item => item.employeeId === req.user.id)
    }));
    return res.json(filtered);
  }
  res.json(runs);
}));

app.post('/api/payroll/calculate', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const { month } = req.body;
  const [employees, leaves] = await Promise.all([
    db.getAllEmployees(),
    db.getAllLeaves({ status: 'Approved' })
  ]);

  const activeEmployees = employees.filter(e => e.status === 'Active' || e.status === 'Probation');

  const items = activeEmployees.map(emp => {
    const base = emp.baseSalary || 1000;
    const allowances = base > 2000 ? 200 : base > 1200 ? 100 : 50;
    const overtimeHours = 0;
    const hourlyRate = base / 160;
    const overtimePay = Number((overtimeHours * hourlyRate * 1.5).toFixed(2));
    const bonus = 0;

    let leaveDeductions = 0;
    if (month) {
      const empLeavesInMonth = leaves.filter(l =>
        l.employeeId === emp.id &&
        (l.startDate.startsWith(month) || l.endDate.startsWith(month))
      );
      const dailyRate = base / 22;
      empLeavesInMonth.forEach(l => {
        const lt = (l.leaveType || '').toLowerCase();
        if (lt.includes('unpaid')) {
          leaveDeductions += (Number(l.totalDays) || 1) * dailyRate;
        } else if (lt.includes('maternity')) {
          leaveDeductions += (Number(l.totalDays) || 1) * (dailyRate * 0.5);
        } else if (lt.includes('sick')) {
          const cumulativeSick = emp.leaveBalance?.sick?.used || 0;
          if (cumulativeSick > 60) leaveDeductions += (Number(l.totalDays) || 1) * (dailyRate * 0.6);
          else if (cumulativeSick > 30) leaveDeductions += (Number(l.totalDays) || 1) * (dailyRate * 0.4);
        }
      });
    }

    const deductions = Number(Math.min(base, leaveDeductions).toFixed(2));
    const grossSalary = Number((base + allowances + overtimePay + bonus - deductions).toFixed(2));
    const taxInfo = calculateTax(grossSalary);
    const nssf = calculateNSSF(base);
    const netPay = Number((grossSalary - taxInfo.amount - nssf).toFixed(2));

    return {
      employeeId: emp.id,
      employeeName: `${emp.firstName} ${emp.lastName}`,
      position: emp.position,
      department: emp.department,
      baseSalary: base,
      allowances,
      overtimeHours,
      overtimePay,
      bonus,
      grossSalary,
      taxRate: taxInfo.rate,
      taxAmount: taxInfo.amount,
      nssfContribution: nssf,
      deductions,
      netPay,
      paymentStatus: 'Pending',
      bankAccount: `${emp.bankAccountNumber} (${emp.bankName})`
    };
  });

  const totalGross = Number(items.reduce((s, i) => s + i.grossSalary, 0).toFixed(2));
  const totalNet = Number(items.reduce((s, i) => s + i.netPay, 0).toFixed(2));
  const totalTax = Number(items.reduce((s, i) => s + i.taxAmount, 0).toFixed(2));
  const totalNssf = Number(items.reduce((s, i) => s + i.nssfContribution, 0).toFixed(2));

  res.json({
    id: `PR-${month}`,
    month,
    monthLabel: new Date(month + '-01').toLocaleString('en-US', { month: 'long', year: 'numeric' }),
    status: 'Draft',
    totalGross,
    totalNet,
    totalTax,
    totalNssf,
    processedBy: req.user.name || 'HR Administrator',
    processedDate: new Date().toISOString().split('T')[0],
    items
  });
}));

app.post('/api/payroll/finalize', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const runData = {
    ...req.body,
    status: 'Finalized',
    processedBy: req.user.name || req.body.processedBy || 'HR Administrator',
    processedDate: new Date().toISOString().split('T')[0],
    items: (req.body.items || []).map(item => ({ ...item, paymentStatus: 'Paid' }))
  };
  const saved = await db.savePayrollRun(runData);
  res.json(saved);
}));

// --- ATTENDANCE ---
app.get('/api/attendance', requireAuth, asyncHandler(async (req, res) => {
  const { employeeId, date } = req.query;
  const scopedEmployeeId = req.user.role === 'employee' ? req.user.id : employeeId;
  const list = await db.getAllAttendance({ employeeId: scopedEmployeeId, date });
  res.json(list);
}));

app.post('/api/attendance/clock', requireAuth, asyncHandler(async (req, res) => {
  const { employeeId, action, workType, date } = req.body;
  const targetEmpId = req.user.role === 'employee' ? req.user.id : (employeeId || req.user.id);
  const emp = await db.getEmployeeById(targetEmpId);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });

  const now = new Date();
  const todayStr = date || now.toISOString().split('T')[0];
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  let record = await db.findAttendanceByEmpAndDate(emp.id, todayStr);

  if (action === 'clock-in') {
    if (!record) {
      record = {
        id: `ATT-${todayStr.replace(/-/g, '')}-${emp.id}`,
        employeeId: emp.id,
        employeeName: `${emp.firstName} ${emp.lastName}`,
        department: emp.department,
        date: todayStr,
        clockIn: timeStr,
        clockOut: null,
        scheduledIn: '08:00:00',
        scheduledOut: '17:00:00',
        loggedHours: 0,
        status: timeStr > '08:15:00' ? 'Late' : 'Present',
        workType: workType || 'Office'
      };
    } else {
      record.clockIn = timeStr;
    }
  } else if (action === 'clock-out') {
    if (!record) {
      return res.status(400).json({ error: 'Cannot clock out without clocking in first.' });
    }
    record.clockOut = timeStr;
    if (record.clockIn) {
      const [inH, inM] = record.clockIn.split(':').map(Number);
      const [outH, outM] = timeStr.split(':').map(Number);
      const totalMinutes = Math.max(1, (outH * 60 + outM) - (inH * 60 + inM));
      record.loggedHours = Number((totalMinutes / 60).toFixed(1));
    } else {
      record.loggedHours = 8.0;
    }
  } else {
    return res.status(400).json({ error: 'Invalid action. Use clock-in or clock-out.' });
  }

  const saved = await db.upsertAttendance(record);
  res.json(saved);
}));

// --- DOCUMENTS (PostgreSQL Metadata + Supabase Cloud Object Storage) ---
app.get('/api/documents', requireAuth, asyncHandler(async (req, res) => {
  const { employeeId } = req.query;
  const scopedEmployeeId = req.user.role === 'employee' ? req.user.id : employeeId;
  const list = await db.getAllDocuments({ employeeId: scopedEmployeeId });
  res.json(list);
}));

app.post('/api/documents', requireAuth, asyncHandler(async (req, res) => {
  const body = sanitizeObject(req.body);
  const targetEmpId = req.user.role === 'employee' ? req.user.id : (body.employeeId || req.user.id);
  const emp = await db.getEmployeeById(targetEmpId);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });

  const fileName = body.fileName || `${(body.docType || 'document').replace(/\s+/g, '_')}.pdf`;
  const stored = await storeDocumentBinary({
    employeeId: emp.id,
    fileName,
    fileData: body.fileData,
    fallbackSize: body.fileSize
  });

  const existingDocs = await db.getAllDocuments();
  const isPrivileged = req.user.role === 'admin' || req.user.role === 'manager';

  const newDoc = {
    id: `DOC-${1000 + existingDocs.length + 1}-${Date.now().toString().slice(-3)}`,
    employeeId: emp.id,
    employeeName: `${emp.firstName} ${emp.lastName}`,
    docType: body.docType || 'Other Document',
    fileName,
    fileSize: stored.fileSize,
    storagePath: stored.storagePath,
    mimeType: stored.mimeType,
    fileData: stored.inlineData,
    uploadedAt: new Date().toISOString().split('T')[0],
    status: isPrivileged ? 'Verified' : 'Pending Verification',
    verifiedBy: isPrivileged ? (req.user.name || 'HR Administrator') : null,
    category: body.category || 'General'
  };

  const created = await db.createDocument(newDoc);
  res.status(201).json(created);
}));

app.get('/api/documents/:id/download', requireAuth, asyncHandler(async (req, res) => {
  const doc = await db.getDocumentById(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  if (req.user.role === 'employee' && doc.employeeId !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden: you can only access your own documents.' });
  }

  if (doc.storagePath && storage.isStorageConfigured()) {
    const signedUrl = await storage.createSignedDownloadUrl(doc.storagePath, 300);
    return res.json({
      mode: 'supabase-signed-url',
      signedUrl,
      fileName: doc.fileName,
      expiresInSeconds: 300
    });
  }

  if (doc.fileData) {
    return res.json({
      mode: 'inline-data',
      fileData: doc.fileData,
      fileName: doc.fileName
    });
  }

  return res.json({
    mode: 'metadata-only',
    fileName: doc.fileName
  });
}));

app.put('/api/documents/:id/verify', requireAuth, requireRole('admin', 'manager'), asyncHandler(async (req, res) => {
  const { status, verifiedBy } = sanitizeObject(req.body);
  if (!['Verified', 'Rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid verification status.' });
  }
  const updated = await db.updateDocumentVerification(
    req.params.id,
    status,
    verifiedBy || req.user.name || 'HR Manager'
  );
  if (!updated) return res.status(404).json({ error: 'Document not found' });
  res.json(updated);
}));

app.delete('/api/documents/:id', requireAuth, asyncHandler(async (req, res) => {
  const doc = await db.getDocumentById(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  const isAdmin = req.user.role === 'admin';
  const isOwnerPending = doc.employeeId === req.user.id && doc.status === 'Pending Verification';
  if (!isAdmin && !isOwnerPending) {
    return res.status(403).json({ error: 'Forbidden: only HR Administrators can delete verified or other employees\' documents.' });
  }

  if (doc.storagePath && storage.isStorageConfigured()) {
    await storage.deleteStoredObject(doc.storagePath).catch(err =>
      console.warn('[Storage] Delete cleanup warning:', err.message)
    );
  }

  await db.deleteDocument(req.params.id);
  res.json({ message: 'Document deleted successfully', id: req.params.id });
}));

// --- ADMIN-ONLY DEMO RESET (Disabled by default in production) ---
app.post('/api/reset-data', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  if (process.env.ALLOW_DEMO_RESET !== 'true') {
    return res.status(403).json({ error: 'Database reset is disabled in production mode.' });
  }
  await db.resetDatabase();
  res.json({ message: 'Cloud database reset to initial baseline successfully.' });
}));

// --- STATIC CLIENT SERVING (Production SPA with Long-Term Asset Caching) ---
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use('/assets', express.static(path.join(clientDistPath, 'assets'), {
    maxAge: '7d',
    immutable: true
  }));
  app.use(express.static(clientDistPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    }
  }));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDistPath, 'index.html'));
    }
  });
}

// --- GLOBAL ERROR HANDLER ---
app.use((err, req, res, next) => {
  console.error('[API Error]', err.message);
  if (err.message === 'Blocked by CORS policy') {
    return res.status(403).json({ error: 'CORS origin not allowed.' });
  }
  res.status(500).json({ error: 'Internal server error.' });
});

// --- BOOTSTRAP & GRACEFUL SHUTDOWN ---
async function startServer() {
  try {
    const dbInit = await db.initDatabase();
    if (storage.isStorageConfigured()) {
      await storage.ensureBucket();
    }
    const httpServer = app.listen(PORT, () => {
      console.log(`ElevateHR Cloud Server running on http://localhost:${PORT}`);
      console.log(`Database Mode: ${dbInit.mode} | Storage: ${storage.getStorageStatus().provider}`);
    });

    const shutdown = async signal => {
      console.log(`[Shutdown] Received ${signal}, closing HTTP server and DB pool...`);
      httpServer.close(async () => {
        await db.closeDatabase();
        process.exit(0);
      });
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('[Startup Failed]', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
