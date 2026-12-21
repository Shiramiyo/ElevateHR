// Cloud Database Backup Utility (Exports all PostgreSQL tables to a timestamped JSON snapshot)
// Usage: node server/scripts/backup.js
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const db = require('../db');

async function main() {
  await db.initDatabase();
  const [employees, leaves, attendance, payrollRuns, documents] = await Promise.all([
    db.getAllEmployees(),
    db.getAllLeaves(),
    db.getAllAttendance(),
    db.getAllPayrollRuns(),
    db.getAllDocuments()
  ]);

  // Strip password hashes from backup exports intended for inspection
  const safeEmployees = employees.map(({ passwordHash, ...rest }) => rest);

  const snapshot = {
    exportedAt: new Date().toISOString(),
    provider: db.isPostgresMode() ? 'postgresql' : 'local-dev-fallback',
    counts: {
      employees: safeEmployees.length,
      leaves: leaves.length,
      attendance: attendance.length,
      payrollRuns: payrollRuns.length,
      documents: documents.length
    },
    data: {
      employees: safeEmployees,
      leaves,
      attendance,
      payrollRuns,
      documents
    }
  };

  const outDir = path.resolve(__dirname, '..', '..', 'backups');
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outFile = path.join(outDir, `elevatehr-backup-${stamp}.json`);
  fs.writeFileSync(outFile, JSON.stringify(snapshot, null, 2), 'utf8');

  console.log('Backup created successfully:', outFile);
  console.log('Record counts:', snapshot.counts);
  await db.closeDatabase();
}

main().catch(err => {
  console.error('Backup failed:', err);
  process.exit(1);
});
