import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required');
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.join(__dirname, 'migrations', '001_initial_state.sql');
const pool = new Pool({ connectionString: databaseUrl });

try {
  await pool.query(fs.readFileSync(migrationPath, 'utf8'));
  console.log('Database migrations complete.');
} finally {
  await pool.end();
}
