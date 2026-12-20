import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createSeedState } from './seed.mjs';
import { supabaseAdmin, supabaseAdminConfigured } from './supabase.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;
let persistenceMode = supabaseAdminConfigured
  ? 'supabase'
  : pool
    ? 'postgresql'
    : 'json';

let state = null;
let writeTimer = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

async function createStateTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS application_state (
      id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      state JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function persistPostgres() {
  await createStateTable();
  await pool.query(
    `INSERT INTO application_state (id, state, updated_at)
     VALUES (1, $1::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE
     SET state = EXCLUDED.state, updated_at = EXCLUDED.updated_at`,
    [JSON.stringify(state)]
  );
}

async function persistSupabase() {
  if (!supabaseAdmin) throw new Error('Supabase service role is not configured');
  const { error } = await supabaseAdmin
    .from('application_state')
    .upsert(
      { id: 1, state, updated_at: new Date().toISOString() },
      { onConflict: 'id' }
    );
  if (error) throw new Error(`Supabase state write failed: ${error.message}`);
}

export async function loadStore() {
  ensureDir();
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('application_state')
      .select('state')
      .eq('id', 1)
      .maybeSingle();
    if (error) throw new Error(`Supabase state read failed: ${error.message}`);
    if (data?.state) {
      if (data.state?.meta?.locality?.pincode === '713213') {
        state = createSeedState();
        await persistSupabase();
        return state;
      }
      state = data.state;
      return state;
    }
    state = createSeedState();
    await persistSupabase();
    return state;
  }

  if (pool) {
    await createStateTable();
    const result = await pool.query('SELECT state FROM application_state WHERE id = 1');
    if (result.rows.length) {
      const loaded = result.rows[0].state;
      if (loaded?.meta?.locality?.pincode === '713213') {
        state = createSeedState();
        await persistPostgres();
        return state;
      }
      state = loaded;
      return state;
    }
    state = createSeedState();
    await persistPostgres();
    return state;
  }

  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && parsed.meta && parsed.pharmacies && parsed.catalog) {
        state = parsed;
        return state;
      }
    } catch {
      // Corrupted store falls back to clean seed
    }
  }
  state = createSeedState();
  persistImmediate();
  return state;
}

export function getStore() {
  if (!state) {
    throw new Error('Application state has not been initialized');
  }
  return state;
}

export async function persistImmediate() {
  if (supabaseAdmin) {
    await persistSupabase();
    return;
  }
  if (pool) {
    await persistPostgres();
    return;
  }
  ensureDir();
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function schedulePersist() {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    persistImmediate().catch((error) => {
      console.error('Failed to persist application state:', error.message);
    });
  }, 120);
}

export async function resetStore() {
  state = createSeedState();
  await persistImmediate();
  return state;
}

export function getPersistenceInfo() {
  return {
    mode: persistenceMode,
    configured: persistenceMode === 'supabase'
      ? supabaseAdminConfigured
      : persistenceMode === 'postgresql'
        ? Boolean(pool)
        : true,
  };
}

export function appendAudit(event) {
  const s = getStore();
  const entry = {
    id: `AUD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`,
    timestamp: new Date().toISOString(),
    severity: event.severity || 'info', // info | warning | critical | success
    category: event.category || 'system',
    actor: event.actor || 'system',
    pharmacyId: event.pharmacyId || null,
    summary: event.summary,
    details: event.details || {},
  };
  s.auditLog.unshift(entry);
  if (s.auditLog.length > 400) {
    s.auditLog = s.auditLog.slice(0, 400);
  }
  schedulePersist();
  return entry;
}

export function generateId(prefix = 'ID') {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;
}
