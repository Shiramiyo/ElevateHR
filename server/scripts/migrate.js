// Standalone PostgreSQL Schema Migration & Seed Script
// Usage: node server/scripts/migrate.js (requires DATABASE_URL in .env)
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const db = require('../db');

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('Error: DATABASE_URL is not set. Copy .env.example to .env and add your Supabase PostgreSQL URI.');
    process.exit(1);
  }
  const result = await db.initDatabase();
  const health = await db.checkDbHealth();
  console.log('Migration complete:', { mode: result.mode, ...health });
  await db.closeDatabase();
}

main().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
