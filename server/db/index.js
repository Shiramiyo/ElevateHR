const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const { getInitialData } = require('./seedData');

const IS_PROD = process.env.NODE_ENV === 'production';
const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const LOCAL_DATA_FILE = path.join(__dirname, '..', 'data', 'database.json');
const SCHEMA_FILE = path.join(__dirname, 'schema.sql');

const DEFAULT_DEMO_PASSWORD = process.env.DEFAULT_DEMO_PASSWORD || 'password123';

let pool = null;
let mode = 'uninitialized'; // 'postgresql' | 'local-dev-fallback'

function isPostgresMode() {
  return mode === 'postgresql';
}

// Safely parse DATABASE_URL even if password contains unencoded special chars (@, #, ?, %, /)
function buildPgConfig(rawUrl) {
  const cleaned = String(rawUrl || '').trim();
  const isLocalhost = /localhost|127\.0\.0\.1/.test(cleaned);
  const ssl = isLocalhost ? false : { rejectUnauthorized: false };

  // Strip accidental surrounding quotes
  const unquoted = cleaned.replace(/^["']|["']$/g, '');

  // Try native URL parse first
  try {
    const parsed = new URL(unquoted);
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 5432),
      database: (parsed.pathname || '/postgres').replace(/^\//, '') || 'postgres',
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      ssl,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    };
  } catch {
    // Fallback parser: split on the LAST '@' so unencoded special chars in password don't break parsing
    const schemeMatch = unquoted.match(/^postgres(?:ql)?:\/\/(.+)$/i);
    if (!schemeMatch) {
      throw new Error('Invalid DATABASE_URL format: must start with postgresql:// or postgres://');
    }
    const rest = schemeMatch[1];
    const atIdx = rest.lastIndexOf('@');
    if (atIdx === -1) {
      throw new Error('Invalid DATABASE_URL format: missing @ host separator');
    }
    const authPart = rest.slice(0, atIdx);
    const hostPart = rest.slice(atIdx + 1);
    const colonIdx = authPart.indexOf(':');
    if (colonIdx === -1) {
      throw new Error('Invalid DATABASE_URL format: missing user:password separator');
    }
    const user = authPart.slice(0, colonIdx);
    const password = authPart.slice(colonIdx + 1);

    const slashIdx = hostPart.indexOf('/');
    const hostPort = slashIdx === -1 ? hostPart : hostPart.slice(0, slashIdx);
    const dbAndQuery = slashIdx === -1 ? 'postgres' : hostPart.slice(slashIdx + 1);
    const database = dbAndQuery.split('?')[0] || 'postgres';
    const [host, portStr] = hostPort.split(':');

    if (!host) {
      throw new Error('Invalid DATABASE_URL format: missing database hostname');
    }

    return {
      host,
      port: Number(portStr || 5432),
      database,
      user,
      password,
      ssl,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    };
  }
}

function getPool() {
  if (!pool && DATABASE_URL) {
    const cfg = buildPgConfig(DATABASE_URL);
    console.log(`[DB] Initializing PostgreSQL pool -> host=${cfg.host} port=${cfg.port} db=${cfg.database} user=${cfg.user}`);
    pool = new Pool(cfg);
  }
  return pool;
}

// --- Row Mappers (snake_case SQL <-> camelCase API) ---
function mapEmployeeRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    personalEmail: row.personal_email || '',
    passwordHash: row.password_hash,
    phone: row.phone || '',
    gender: row.gender || 'Other',
    dateOfBirth: row.date_of_birth || '',
    position: row.position || '',
    department: row.department || 'General',
    role: row.role || 'employee',
    status: row.status || 'Active',
    contractType: row.contract_type || 'Full-time',
    contractStartDate: row.contract_start_date || '',
    contractEndDate: row.contract_end_date || '',
    baseSalary: Number(row.base_salary || 0),
    currency: row.currency || 'USD',
    nssfNumber: row.nssf_number || '',
    nationalId: row.national_id || '',
    address: row.address || '',
    bankName: row.bank_name || '',
    bankAccountNumber: row.bank_account_number || '',
    avatar: row.avatar || '',
    nationality: row.nationality || 'Cambodian',
    isForeignWorker: Boolean(row.is_foreign_worker),
    passportNumber: row.passport_number || '',
    passportExpiryDate: row.passport_expiry_date || '',
    visaType: row.visa_type || '',
    visaExpiryDate: row.visa_expiry_date || '',
    workPermitNumber: row.work_permit_number || '',
    workPermitIssueDate: row.work_permit_issue_date || '',
    workPermitExpiryDate: row.work_permit_expiry_date || '',
    workPermitStatus: row.work_permit_status || 'Not Applicable',
    emergencyContact: row.emergency_contact || {},
    leaveBalance: row.leave_balance || {}
  };
}

function mapLeaveRow(row) {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeName: row.employee_name,
    department: row.department || '',
    leaveType: row.leave_type,
    startDate: row.start_date,
    endDate: row.end_date,
    totalDays: Number(row.total_days || 1),
    reason: row.reason || '',
    status: row.status,
    appliedDate: row.applied_date,
    approverName: row.approver_name || null,
    approverRemarks: row.approver_remarks || null,
    actionDate: row.action_date || null
  };
}

function mapAttendanceRow(row) {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeName: row.employee_name,
    department: row.department || '',
    date: row.date,
    clockIn: row.clock_in || null,
    clockOut: row.clock_out || null,
    scheduledIn: row.scheduled_in || '08:00:00',
    scheduledOut: row.scheduled_out || '17:00:00',
    loggedHours: Number(row.logged_hours || 0),
    status: row.status,
    workType: row.work_type || 'Office'
  };
}

function mapPayrollItemRow(row) {
  return {
    employeeId: row.employee_id,
    employeeName: row.employee_name,
    position: row.position || '',
    department: row.department || '',
    baseSalary: Number(row.base_salary || 0),
    allowances: Number(row.allowances || 0),
    overtimeHours: Number(row.overtime_hours || 0),
    overtimePay: Number(row.overtime_pay || 0),
    bonus: Number(row.bonus || 0),
    grossSalary: Number(row.gross_salary || 0),
    taxRate: Number(row.tax_rate || 0),
    taxAmount: Number(row.tax_amount || 0),
    nssfContribution: Number(row.nssf_contribution || 0),
    deductions: Number(row.deductions || 0),
    netPay: Number(row.net_pay || 0),
    paymentStatus: row.payment_status || 'Paid',
    bankAccount: row.bank_account || ''
  };
}

function mapDocumentRow(row) {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeName: row.employee_name,
    docType: row.doc_type,
    fileName: row.file_name,
    fileSize: row.file_size || '1.0 MB',
    storagePath: row.storage_path || null,
    mimeType: row.mime_type || null,
    fileData: row.file_data || undefined,
    uploadedAt: row.uploaded_at,
    status: row.status,
    verifiedBy: row.verified_by || null,
    category: row.category || 'General'
  };
}

// --- Local JSON Dev Fallback (ONLY when DATABASE_URL is unset in non-production) ---
function readLocalJSON() {
  try {
    if (!fs.existsSync(LOCAL_DATA_FILE)) {
      const initial = prepareSeedData();
      fs.mkdirSync(path.dirname(LOCAL_DATA_FILE), { recursive: true });
      fs.writeFileSync(LOCAL_DATA_FILE, JSON.stringify(initial, null, 2));
      return initial;
    }
    const parsed = JSON.parse(fs.readFileSync(LOCAL_DATA_FILE, 'utf8'));
    // Ensure existing local seed records have passwordHash
    let mutated = false;
    const defaultHash = bcrypt.hashSync(DEFAULT_DEMO_PASSWORD, 10);
    for (const emp of parsed.employees || []) {
      if (!emp.passwordHash) {
        emp.passwordHash = emp.password ? bcrypt.hashSync(emp.password, 10) : defaultHash;
        delete emp.password;
        mutated = true;
      }
    }
    if (mutated) writeLocalJSON(parsed);
    return parsed;
  } catch (err) {
    console.error('[LocalFallback] Error reading local JSON:', err);
    return prepareSeedData();
  }
}

function writeLocalJSON(data) {
  fs.mkdirSync(path.dirname(LOCAL_DATA_FILE), { recursive: true });
  fs.writeFileSync(LOCAL_DATA_FILE, JSON.stringify(data, null, 2));
}

function prepareSeedData() {
  const initial = getInitialData();
  const defaultHash = bcrypt.hashSync(DEFAULT_DEMO_PASSWORD, 10);
  initial.employees = initial.employees.map(emp => {
    const { password, ...rest } = emp;
    return {
      ...rest,
      passwordHash: password ? bcrypt.hashSync(password, 10) : defaultHash
    };
  });
  return initial;
}

// --- Initialization & Seeding ---
async function seedPostgres(client) {
  const seed = prepareSeedData();

  for (const emp of seed.employees) {
    await client.query(
      `INSERT INTO employees (
        id, first_name, last_name, email, password_hash, phone, gender, date_of_birth,
        position, department, role, status, contract_type, contract_start_date, contract_end_date,
        base_salary, currency, nssf_number, national_id, address, bank_name, bank_account_number,
        avatar, nationality, is_foreign_worker, passport_number, passport_expiry_date,
        visa_type, visa_expiry_date, work_permit_number, work_permit_issue_date,
        work_permit_expiry_date, work_permit_status, emergency_contact, leave_balance
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,
        $23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35
      ) ON CONFLICT (id) DO NOTHING`,
      [
        emp.id, emp.firstName, emp.lastName, emp.email, emp.passwordHash,
        emp.phone || '', emp.gender || 'Other', emp.dateOfBirth || '',
        emp.position || '', emp.department || 'General', emp.role || 'employee',
        emp.status || 'Active', emp.contractType || 'Full-time',
        emp.contractStartDate || '', emp.contractEndDate || '',
        Number(emp.baseSalary || 1000), emp.currency || 'USD',
        emp.nssfNumber || '', emp.nationalId || '', emp.address || '',
        emp.bankName || '', emp.bankAccountNumber || '', emp.avatar || '',
        emp.nationality || 'Cambodian', Boolean(emp.isForeignWorker),
        emp.passportNumber || '', emp.passportExpiryDate || '',
        emp.visaType || '', emp.visaExpiryDate || '',
        emp.workPermitNumber || '', emp.workPermitIssueDate || '',
        emp.workPermitExpiryDate || '', emp.workPermitStatus || 'Not Applicable',
        JSON.stringify(emp.emergencyContact || {}),
        JSON.stringify(emp.leaveBalance || {})
      ]
    );
  }

  for (const lv of seed.leaves) {
    await client.query(
      `INSERT INTO leave_requests (
        id, employee_id, employee_name, department, leave_type, start_date, end_date,
        total_days, reason, status, applied_date, approver_name, approver_remarks, action_date
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
      ON CONFLICT (id) DO NOTHING`,
      [
        lv.id, lv.employeeId, lv.employeeName, lv.department || '', lv.leaveType,
        lv.startDate, lv.endDate, Number(lv.totalDays || 1), lv.reason || '',
        lv.status || 'Pending', lv.appliedDate, lv.approverName || null,
        lv.approverRemarks || null, lv.actionDate || null
      ]
    );
  }

  for (const att of seed.attendance) {
    await client.query(
      `INSERT INTO attendance_records (
        id, employee_id, employee_name, department, date, clock_in, clock_out,
        scheduled_in, scheduled_out, logged_hours, status, work_type
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      ON CONFLICT (id) DO NOTHING`,
      [
        att.id, att.employeeId, att.employeeName, att.department || '', att.date,
        att.clockIn || null, att.clockOut || null, att.scheduledIn || '08:00:00',
        att.scheduledOut || '17:00:00', Number(att.loggedHours || 0),
        att.status || 'Present', att.workType || 'Office'
      ]
    );
  }

  for (const run of seed.payrollRuns) {
    await client.query(
      `INSERT INTO payroll_runs (
        id, month, month_label, status, total_gross, total_net, total_tax, total_nssf,
        processed_by, processed_date
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT (id) DO NOTHING`,
      [
        run.id, run.month, run.monthLabel, run.status || 'Finalized',
        Number(run.totalGross || 0), Number(run.totalNet || 0),
        Number(run.totalTax || 0), Number(run.totalNssf || 0),
        run.processedBy || '', run.processedDate
      ]
    );

    for (const item of run.items || []) {
      await client.query(
        `INSERT INTO payroll_items (
          payroll_run_id, employee_id, employee_name, position, department,
          base_salary, allowances, overtime_hours, overtime_pay, bonus,
          gross_salary, tax_rate, tax_amount, nssf_contribution, deductions,
          net_pay, payment_status, bank_account
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
        [
          run.id, item.employeeId, item.employeeName, item.position || '',
          item.department || '', Number(item.baseSalary || 0), Number(item.allowances || 0),
          Number(item.overtimeHours || 0), Number(item.overtimePay || 0),
          Number(item.bonus || 0), Number(item.grossSalary || 0),
          Number(item.taxRate || 0), Number(item.taxAmount || 0),
          Number(item.nssfContribution || 0), Number(item.deductions || 0),
          Number(item.netPay || 0), item.paymentStatus || 'Paid', item.bankAccount || ''
        ]
      );
    }
  }

  for (const doc of seed.documents) {
    await client.query(
      `INSERT INTO documents (
        id, employee_id, employee_name, doc_type, file_name, file_size,
        storage_path, mime_type, file_data, uploaded_at, status, verified_by, category
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      ON CONFLICT (id) DO NOTHING`,
      [
        doc.id, doc.employeeId, doc.employeeName, doc.docType, doc.fileName,
        doc.fileSize || '1.0 MB', doc.storagePath || null, doc.mimeType || null,
        doc.fileData || null, doc.uploadedAt, doc.status || 'Pending Verification',
        doc.verifiedBy || null, doc.category || 'General'
      ]
    );
  }
}

async function initDatabase() {
  if (!DATABASE_URL) {
    if (IS_PROD) {
      throw new Error(
        'DATABASE_URL is required in production (NODE_ENV=production). Configure your Supabase PostgreSQL URI in environment variables.'
      );
    }
    mode = 'local-dev-fallback';
    readLocalJSON();
    console.warn('[DB] DATABASE_URL not set -> running in local-dev-fallback mode (set DATABASE_URL in .env to connect to Supabase PostgreSQL).');
    return { mode };
  }

  const dbPool = getPool();
  const schemaSql = fs.readFileSync(SCHEMA_FILE, 'utf8');
  const client = await dbPool.connect();
  try {
    await client.query('BEGIN');
    await client.query(schemaSql);
    const { rows } = await client.query('SELECT COUNT(*)::int AS count FROM employees');
    if (rows[0].count === 0) {
      console.log('[DB] Empty PostgreSQL database detected -> seeding initial dummy dataset...');
      await seedPostgres(client);
    }
    await client.query('COMMIT');
    mode = 'postgresql';
    console.log('[DB] Connected to Cloud PostgreSQL and verified schema.');
    return { mode };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function resetDatabase() {
  if (isPostgresMode()) {
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM payroll_items');
      await client.query('DELETE FROM payroll_runs');
      await client.query('DELETE FROM documents');
      await client.query('DELETE FROM attendance_records');
      await client.query('DELETE FROM leave_requests');
      await client.query('DELETE FROM employees');
      await seedPostgres(client);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    return;
  }

  writeLocalJSON(prepareSeedData());
}

async function checkDbHealth() {
  const start = Date.now();
  if (isPostgresMode()) {
    const { rows } = await getPool().query(
      'SELECT NOW() AS server_time, (SELECT COUNT(*)::int FROM employees) AS employee_count'
    );
    return {
      status: 'connected',
      provider: 'postgresql',
      latencyMs: Date.now() - start,
      employeeCount: rows[0].employee_count,
      serverTime: rows[0].server_time
    };
  }
  const local = readLocalJSON();
  return {
    status: 'connected',
    provider: 'local-dev-fallback',
    latencyMs: Date.now() - start,
    employeeCount: (local.employees || []).length,
    serverTime: new Date().toISOString()
  };
}

// --- Employees ---
async function getAllEmployees(filters = {}) {
  const { search, department, status, role, origin } = filters || {};

  if (isPostgresMode()) {
    const clauses = [];
    const params = [];

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      const p = `$${params.length}`;
      clauses.push(
        `(id ILIKE ${p} OR first_name ILIKE ${p} OR last_name ILIKE ${p} OR position ILIKE ${p} OR email ILIKE ${p} OR nationality ILIKE ${p} OR work_permit_number ILIKE ${p})`
      );
    }
    if (department && department !== 'All') {
      params.push(department);
      clauses.push(`department = $${params.length}`);
    }
    if (status && status !== 'All') {
      params.push(status);
      clauses.push(`status = $${params.length}`);
    }
    if (role && role !== 'All') {
      params.push(role);
      clauses.push(`role = $${params.length}`);
    }
    if (origin && origin !== 'All') {
      if (origin === 'Cambodian') clauses.push('is_foreign_worker = FALSE');
      else if (origin === 'Foreign' || origin === 'ExpiringPermits') clauses.push('is_foreign_worker = TRUE');
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const { rows } = await getPool().query(`SELECT * FROM employees ${where} ORDER BY created_at DESC, id ASC`, params);
    return rows.map(mapEmployeeRow);
  }

  let list = readLocalJSON().employees;
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter(e =>
      e.id.toLowerCase().includes(q) ||
      e.firstName.toLowerCase().includes(q) ||
      e.lastName.toLowerCase().includes(q) ||
      e.position.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      (e.nationality && e.nationality.toLowerCase().includes(q)) ||
      (e.workPermitNumber && e.workPermitNumber.toLowerCase().includes(q))
    );
  }
  if (department && department !== 'All') list = list.filter(e => e.department === department);
  if (status && status !== 'All') list = list.filter(e => e.status === status);
  if (role && role !== 'All') list = list.filter(e => e.role === role);
  if (origin && origin !== 'All') {
    if (origin === 'Cambodian') list = list.filter(e => !e.isForeignWorker);
    else if (origin === 'Foreign' || origin === 'ExpiringPermits') list = list.filter(e => e.isForeignWorker);
  }
  return list;
}

async function updateEmployeePassword(id, passwordHash) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query(
      'UPDATE employees SET password_hash = $2, updated_at = NOW() WHERE id = $1 RETURNING id',
      [id, passwordHash]
    );
    return Boolean(rows[0]);
  }
  const db = readLocalJSON();
  const emp = db.employees.find(e => e.id === id);
  if (!emp) return false;
  emp.passwordHash = passwordHash;
  writeLocalJSON(db);
  return true;
}

async function getEmployeeById(id) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query('SELECT * FROM employees WHERE id = $1', [id]);
    return mapEmployeeRow(rows[0]);
  }
  return readLocalJSON().employees.find(e => e.id === id) || null;
}

async function getEmployeeByEmail(email) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query('SELECT * FROM employees WHERE LOWER(email) = LOWER($1)', [email.trim()]);
    return mapEmployeeRow(rows[0]);
  }
  return readLocalJSON().employees.find(e => e.email.toLowerCase() === email.trim().toLowerCase()) || null;
}

async function createEmployee(emp) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query(
      `INSERT INTO employees (
        id, first_name, last_name, email, personal_email, password_hash, phone, gender, date_of_birth,
        position, department, role, status, contract_type, contract_start_date, contract_end_date,
        base_salary, currency, nssf_number, national_id, address, bank_name, bank_account_number,
        avatar, nationality, is_foreign_worker, passport_number, passport_expiry_date,
        visa_type, visa_expiry_date, work_permit_number, work_permit_issue_date,
        work_permit_expiry_date, work_permit_status, emergency_contact, leave_balance
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,
        $23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36
      ) RETURNING *`,
      [
        emp.id, emp.firstName, emp.lastName, emp.email, emp.personalEmail || '', emp.passwordHash,
        emp.phone, emp.gender, emp.dateOfBirth, emp.position, emp.department,
        emp.role, emp.status, emp.contractType, emp.contractStartDate, emp.contractEndDate,
        emp.baseSalary, emp.currency, emp.nssfNumber, emp.nationalId, emp.address,
        emp.bankName, emp.bankAccountNumber, emp.avatar, emp.nationality,
        emp.isForeignWorker, emp.passportNumber, emp.passportExpiryDate,
        emp.visaType, emp.visaExpiryDate, emp.workPermitNumber, emp.workPermitIssueDate,
        emp.workPermitExpiryDate, emp.workPermitStatus,
        JSON.stringify(emp.emergencyContact || {}),
        JSON.stringify(emp.leaveBalance || {})
      ]
    );
    return mapEmployeeRow(rows[0]);
  }
  const db = readLocalJSON();
  db.employees.unshift(emp);
  writeLocalJSON(db);
  return emp;
}

async function updateEmployee(id, emp) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query(
      `UPDATE employees SET
        first_name=$2, last_name=$3, email=$4, personal_email=$5, password_hash=$6, phone=$7, gender=$8,
        date_of_birth=$9, position=$10, department=$11, role=$12, status=$13,
        contract_type=$14, contract_start_date=$15, contract_end_date=$16,
        base_salary=$17, currency=$18, nssf_number=$19, national_id=$20, address=$21,
        bank_name=$22, bank_account_number=$23, avatar=$24, nationality=$25,
        is_foreign_worker=$26, passport_number=$27, passport_expiry_date=$28,
        visa_type=$29, visa_expiry_date=$30, work_permit_number=$31,
        work_permit_issue_date=$32, work_permit_expiry_date=$33, work_permit_status=$34,
        emergency_contact=$35, leave_balance=$36, updated_at=NOW()
      WHERE id=$1 RETURNING *`,
      [
        id, emp.firstName, emp.lastName, emp.email, emp.personalEmail || '', emp.passwordHash, emp.phone,
        emp.gender, emp.dateOfBirth, emp.position, emp.department, emp.role,
        emp.status, emp.contractType, emp.contractStartDate, emp.contractEndDate,
        emp.baseSalary, emp.currency, emp.nssfNumber, emp.nationalId, emp.address,
        emp.bankName, emp.bankAccountNumber, emp.avatar, emp.nationality,
        emp.isForeignWorker, emp.passportNumber, emp.passportExpiryDate,
        emp.visaType, emp.visaExpiryDate, emp.workPermitNumber, emp.workPermitIssueDate,
        emp.workPermitExpiryDate, emp.workPermitStatus,
        JSON.stringify(emp.emergencyContact || {}),
        JSON.stringify(emp.leaveBalance || {})
      ]
    );
    return mapEmployeeRow(rows[0]);
  }
  const db = readLocalJSON();
  const idx = db.employees.findIndex(e => e.id === id);
  if (idx === -1) return null;
  db.employees[idx] = emp;
  writeLocalJSON(db);
  return emp;
}

async function deleteEmployee(id, permanent) {
  if (isPostgresMode()) {
    if (permanent) {
      const { rows } = await getPool().query('DELETE FROM employees WHERE id = $1 RETURNING *', [id]);
      return mapEmployeeRow(rows[0]);
    }
    const { rows } = await getPool().query(
      "UPDATE employees SET status = 'Archived', updated_at = NOW() WHERE id = $1 RETURNING *",
      [id]
    );
    return mapEmployeeRow(rows[0]);
  }
  const db = readLocalJSON();
  const idx = db.employees.findIndex(e => e.id === id);
  if (idx === -1) return null;
  if (permanent) {
    const [deleted] = db.employees.splice(idx, 1);
    db.leaves = db.leaves.filter(l => l.employeeId !== id || l.status !== 'Pending');
    writeLocalJSON(db);
    return deleted;
  }
  db.employees[idx].status = 'Archived';
  writeLocalJSON(db);
  return db.employees[idx];
}

// --- Leaves ---
async function getAllLeaves({ employeeId, status } = {}) {
  if (isPostgresMode()) {
    const clauses = [];
    const params = [];
    if (employeeId) {
      params.push(employeeId);
      clauses.push(`employee_id = $${params.length}`);
    }
    if (status && status !== 'All') {
      params.push(status);
      clauses.push(`status = $${params.length}`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const { rows } = await getPool().query(`SELECT * FROM leave_requests ${where} ORDER BY created_at DESC, id DESC`, params);
    return rows.map(mapLeaveRow);
  }
  let list = readLocalJSON().leaves;
  if (employeeId) list = list.filter(l => l.employeeId === employeeId);
  if (status && status !== 'All') list = list.filter(l => l.status === status);
  return list;
}

async function getLeaveById(id) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query('SELECT * FROM leave_requests WHERE id = $1', [id]);
    return rows[0] ? mapLeaveRow(rows[0]) : null;
  }
  return readLocalJSON().leaves.find(l => l.id === id) || null;
}

async function createLeave(leave) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query(
      `INSERT INTO leave_requests (
        id, employee_id, employee_name, department, leave_type, start_date, end_date,
        total_days, reason, status, applied_date, approver_name, approver_remarks, action_date
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        leave.id, leave.employeeId, leave.employeeName, leave.department, leave.leaveType,
        leave.startDate, leave.endDate, leave.totalDays, leave.reason, leave.status,
        leave.appliedDate, leave.approverName, leave.approverRemarks, leave.actionDate
      ]
    );
    return mapLeaveRow(rows[0]);
  }
  const db = readLocalJSON();
  db.leaves.unshift(leave);
  writeLocalJSON(db);
  return leave;
}

async function updateLeaveAndBalance(leave, updatedEmployee) {
  if (isPostgresMode()) {
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      if (updatedEmployee) {
        await client.query(
          'UPDATE employees SET leave_balance = $2, updated_at = NOW() WHERE id = $1',
          [updatedEmployee.id, JSON.stringify(updatedEmployee.leaveBalance)]
        );
      }
      const { rows } = await client.query(
        `UPDATE leave_requests SET
          status = $2, approver_name = $3, approver_remarks = $4, action_date = $5
        WHERE id = $1 RETURNING *`,
        [leave.id, leave.status, leave.approverName, leave.approverRemarks, leave.actionDate]
      );
      await client.query('COMMIT');
      return mapLeaveRow(rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
  const db = readLocalJSON();
  const lIdx = db.leaves.findIndex(l => l.id === leave.id);
  if (lIdx >= 0) db.leaves[lIdx] = leave;
  if (updatedEmployee) {
    const eIdx = db.employees.findIndex(e => e.id === updatedEmployee.id);
    if (eIdx >= 0) db.employees[eIdx].leaveBalance = updatedEmployee.leaveBalance;
  }
  writeLocalJSON(db);
  return leave;
}

// --- Attendance ---
async function getAllAttendance({ employeeId, date } = {}) {
  if (isPostgresMode()) {
    const clauses = [];
    const params = [];
    if (employeeId) {
      params.push(employeeId);
      clauses.push(`employee_id = $${params.length}`);
    }
    if (date) {
      params.push(date);
      clauses.push(`date = $${params.length}`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const { rows } = await getPool().query(`SELECT * FROM attendance_records ${where} ORDER BY date DESC, created_at DESC`, params);
    return rows.map(mapAttendanceRow);
  }
  let list = readLocalJSON().attendance;
  if (employeeId) list = list.filter(a => a.employeeId === employeeId);
  if (date) list = list.filter(a => a.date === date);
  return list;
}

async function findAttendanceByEmpAndDate(employeeId, date) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query(
      'SELECT * FROM attendance_records WHERE employee_id = $1 AND date = $2',
      [employeeId, date]
    );
    return rows[0] ? mapAttendanceRow(rows[0]) : null;
  }
  return readLocalJSON().attendance.find(a => a.employeeId === employeeId && a.date === date) || null;
}

async function upsertAttendance(record) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query(
      `INSERT INTO attendance_records (
        id, employee_id, employee_name, department, date, clock_in, clock_out,
        scheduled_in, scheduled_out, logged_hours, status, work_type
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      ON CONFLICT (employee_id, date) DO UPDATE SET
        clock_in = EXCLUDED.clock_in,
        clock_out = EXCLUDED.clock_out,
        logged_hours = EXCLUDED.logged_hours,
        status = EXCLUDED.status,
        work_type = EXCLUDED.work_type
      RETURNING *`,
      [
        record.id, record.employeeId, record.employeeName, record.department, record.date,
        record.clockIn, record.clockOut, record.scheduledIn, record.scheduledOut,
        record.loggedHours, record.status, record.workType
      ]
    );
    return mapAttendanceRow(rows[0]);
  }
  const db = readLocalJSON();
  const idx = db.attendance.findIndex(a => a.employeeId === record.employeeId && a.date === record.date);
  if (idx >= 0) db.attendance[idx] = record;
  else db.attendance.unshift(record);
  writeLocalJSON(db);
  return record;
}

// --- Payroll ---
async function getAllPayrollRuns() {
  if (isPostgresMode()) {
    const { rows: runRows } = await getPool().query('SELECT * FROM payroll_runs ORDER BY month DESC');
    const { rows: itemRows } = await getPool().query('SELECT * FROM payroll_items ORDER BY id ASC');
    const itemsByRun = {};
    for (const row of itemRows) {
      if (!itemsByRun[row.payroll_run_id]) itemsByRun[row.payroll_run_id] = [];
      itemsByRun[row.payroll_run_id].push(mapPayrollItemRow(row));
    }
    return runRows.map(r => ({
      id: r.id,
      month: r.month,
      monthLabel: r.month_label,
      status: r.status,
      totalGross: Number(r.total_gross || 0),
      totalNet: Number(r.total_net || 0),
      totalTax: Number(r.total_tax || 0),
      totalNssf: Number(r.total_nssf || 0),
      processedBy: r.processed_by || '',
      processedDate: r.processed_date,
      items: itemsByRun[r.id] || []
    }));
  }
  return readLocalJSON().payrollRuns;
}

async function savePayrollRun(runData) {
  if (isPostgresMode()) {
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO payroll_runs (
          id, month, month_label, status, total_gross, total_net, total_tax, total_nssf,
          processed_by, processed_date
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (id) DO UPDATE SET
          month_label = EXCLUDED.month_label,
          status = EXCLUDED.status,
          total_gross = EXCLUDED.total_gross,
          total_net = EXCLUDED.total_net,
          total_tax = EXCLUDED.total_tax,
          total_nssf = EXCLUDED.total_nssf,
          processed_by = EXCLUDED.processed_by,
          processed_date = EXCLUDED.processed_date`,
        [
          runData.id, runData.month, runData.monthLabel, runData.status,
          runData.totalGross, runData.totalNet, runData.totalTax, runData.totalNssf,
          runData.processedBy, runData.processedDate
        ]
      );
      await client.query('DELETE FROM payroll_items WHERE payroll_run_id = $1', [runData.id]);
      for (const item of runData.items || []) {
        await client.query(
          `INSERT INTO payroll_items (
            payroll_run_id, employee_id, employee_name, position, department,
            base_salary, allowances, overtime_hours, overtime_pay, bonus,
            gross_salary, tax_rate, tax_amount, nssf_contribution, deductions,
            net_pay, payment_status, bank_account
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
          [
            runData.id, item.employeeId, item.employeeName, item.position || '',
            item.department || '', item.baseSalary, item.allowances,
            item.overtimeHours, item.overtimePay, item.bonus, item.grossSalary,
            item.taxRate, item.taxAmount, item.nssfContribution, item.deductions,
            item.netPay, item.paymentStatus, item.bankAccount || ''
          ]
        );
      }
      await client.query('COMMIT');
      return runData;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
  const db = readLocalJSON();
  const idx = db.payrollRuns.findIndex(p => p.id === runData.id || p.month === runData.month);
  if (idx >= 0) db.payrollRuns[idx] = runData;
  else db.payrollRuns.unshift(runData);
  writeLocalJSON(db);
  return runData;
}

// --- Documents ---
async function getAllDocuments({ employeeId } = {}) {
  if (isPostgresMode()) {
    const params = [];
    const where = employeeId ? (params.push(employeeId), 'WHERE employee_id = $1') : '';
    const { rows } = await getPool().query(
      `SELECT id, employee_id, employee_name, doc_type, file_name, file_size,
              storage_path, mime_type, uploaded_at, status, verified_by, category
       FROM documents ${where} ORDER BY created_at DESC, id DESC`,
      params
    );
    return rows.map(mapDocumentRow);
  }
  let list = readLocalJSON().documents;
  if (employeeId) list = list.filter(d => d.employeeId === employeeId);
  return list;
}

async function getDocumentById(id) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query('SELECT * FROM documents WHERE id = $1', [id]);
    return rows[0] ? mapDocumentRow(rows[0]) : null;
  }
  return readLocalJSON().documents.find(d => d.id === id) || null;
}

async function createDocument(doc) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query(
      `INSERT INTO documents (
        id, employee_id, employee_name, doc_type, file_name, file_size,
        storage_path, mime_type, file_data, uploaded_at, status, verified_by, category
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [
        doc.id, doc.employeeId, doc.employeeName, doc.docType, doc.fileName,
        doc.fileSize, doc.storagePath || null, doc.mimeType || null,
        doc.fileData || null, doc.uploadedAt, doc.status, doc.verifiedBy || null, doc.category
      ]
    );
    return mapDocumentRow(rows[0]);
  }
  const db = readLocalJSON();
  db.documents.unshift(doc);
  writeLocalJSON(db);
  return doc;
}

async function updateDocumentVerification(id, status, verifiedBy) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query(
      'UPDATE documents SET status = $2, verified_by = $3 WHERE id = $1 RETURNING *',
      [id, status, verifiedBy]
    );
    return rows[0] ? mapDocumentRow(rows[0]) : null;
  }
  const db = readLocalJSON();
  const doc = db.documents.find(d => d.id === id);
  if (!doc) return null;
  doc.status = status;
  doc.verifiedBy = verifiedBy;
  writeLocalJSON(db);
  return doc;
}

async function deleteDocument(id) {
  if (isPostgresMode()) {
    const { rows } = await getPool().query('DELETE FROM documents WHERE id = $1 RETURNING *', [id]);
    return rows[0] ? mapDocumentRow(rows[0]) : null;
  }
  const db = readLocalJSON();
  const idx = db.documents.findIndex(d => d.id === id);
  if (idx === -1) return null;
  const [deleted] = db.documents.splice(idx, 1);
  writeLocalJSON(db);
  return deleted;
}

async function closeDatabase() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = {
  initDatabase,
  resetDatabase,
  checkDbHealth,
  isPostgresMode,
  getAllEmployees,
  getEmployeeById,
  getEmployeeByEmail,
  createEmployee,
  updateEmployee,
  updateEmployeePassword,
  deleteEmployee,
  getAllLeaves,
  getLeaveById,
  createLeave,
  updateLeaveAndBalance,
  getAllAttendance,
  findAttendanceByEmpAndDate,
  upsertAttendance,
  getAllPayrollRuns,
  savePayrollRun,
  getAllDocuments,
  getDocumentById,
  createDocument,
  updateDocumentVerification,
  deleteDocument,
  closeDatabase
};
