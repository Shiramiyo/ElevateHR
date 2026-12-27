-- ElevateHR Cloud PostgreSQL Schema (Supabase / Standard PostgreSQL 15+)
-- Normalized 6-table schema with foreign keys, check constraints, and indexes

CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  personal_email TEXT DEFAULT '',
  password_hash TEXT NOT NULL,
  phone TEXT DEFAULT '',
  gender TEXT DEFAULT 'Other',
  date_of_birth TEXT DEFAULT '',
  position TEXT DEFAULT '',
  department TEXT DEFAULT 'General',
  role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin', 'manager', 'employee')),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Probation', 'On Leave', 'Archived', 'Terminated')),
  contract_type TEXT DEFAULT 'Full-time',
  contract_start_date TEXT DEFAULT '',
  contract_end_date TEXT DEFAULT '',
  base_salary NUMERIC(12, 2) NOT NULL DEFAULT 1000,
  currency TEXT NOT NULL DEFAULT 'USD',
  nssf_number TEXT DEFAULT '',
  national_id TEXT DEFAULT '',
  address TEXT DEFAULT '',
  bank_name TEXT DEFAULT 'ABA Bank',
  bank_account_number TEXT DEFAULT '',
  avatar TEXT DEFAULT '',
  nationality TEXT DEFAULT 'Cambodian',
  is_foreign_worker BOOLEAN NOT NULL DEFAULT FALSE,
  passport_number TEXT DEFAULT '',
  passport_expiry_date TEXT DEFAULT '',
  visa_type TEXT DEFAULT '',
  visa_expiry_date TEXT DEFAULT '',
  work_permit_number TEXT DEFAULT '',
  work_permit_issue_date TEXT DEFAULT '',
  work_permit_expiry_date TEXT DEFAULT '',
  work_permit_status TEXT DEFAULT 'Not Applicable',
  emergency_contact JSONB NOT NULL DEFAULT '{}'::jsonb,
  leave_balance JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  department TEXT DEFAULT '',
  leave_type TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  total_days INTEGER NOT NULL DEFAULT 1,
  reason TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  applied_date TEXT NOT NULL,
  approver_name TEXT,
  approver_remarks TEXT,
  action_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  department TEXT DEFAULT '',
  date TEXT NOT NULL,
  clock_in TEXT,
  clock_out TEXT,
  scheduled_in TEXT DEFAULT '08:00:00',
  scheduled_out TEXT DEFAULT '17:00:00',
  logged_hours NUMERIC(5, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Present',
  work_type TEXT NOT NULL DEFAULT 'Office',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, date)
);

CREATE TABLE IF NOT EXISTS payroll_runs (
  id TEXT PRIMARY KEY,
  month TEXT UNIQUE NOT NULL,
  month_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Finalized')),
  total_gross NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_net NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_tax NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_nssf NUMERIC(14, 2) NOT NULL DEFAULT 0,
  processed_by TEXT DEFAULT '',
  processed_date TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payroll_items (
  id SERIAL PRIMARY KEY,
  payroll_run_id TEXT NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  employee_id TEXT NOT NULL,
  employee_name TEXT NOT NULL,
  position TEXT DEFAULT '',
  department TEXT DEFAULT '',
  base_salary NUMERIC(12, 2) NOT NULL DEFAULT 0,
  allowances NUMERIC(12, 2) NOT NULL DEFAULT 0,
  overtime_hours NUMERIC(6, 2) NOT NULL DEFAULT 0,
  overtime_pay NUMERIC(12, 2) NOT NULL DEFAULT 0,
  bonus NUMERIC(12, 2) NOT NULL DEFAULT 0,
  gross_salary NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  nssf_contribution NUMERIC(12, 2) NOT NULL DEFAULT 0,
  deductions NUMERIC(12, 2) NOT NULL DEFAULT 0,
  net_pay NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'Pending',
  bank_account TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size TEXT DEFAULT '1.0 MB',
  storage_path TEXT,
  mime_type TEXT,
  file_data TEXT,
  uploaded_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending Verification' CHECK (status IN ('Verified', 'Pending Verification', 'Rejected')),
  verified_by TEXT,
  category TEXT NOT NULL DEFAULT 'General',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE employees ADD COLUMN IF NOT EXISTS personal_email TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_employees_email ON employees(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_employees_department ON employees(department);
CREATE INDEX IF NOT EXISTS idx_leave_requests_employee ON leave_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_attendance_employee_date ON attendance_records(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_payroll_items_run ON payroll_items(payroll_run_id);
CREATE INDEX IF NOT EXISTS idx_documents_employee ON documents(employee_id);

-- Defense-in-depth: enable Row Level Security on all public tables so Supabase's
-- anon/authenticated Data API cannot read or mutate HR tables directly.
-- The Express backend connects over TLS as the database owner role.
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
