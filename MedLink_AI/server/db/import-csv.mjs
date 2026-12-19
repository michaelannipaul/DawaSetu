/**
 * Streaming bulk CSV importer for large Indian medicine datasets (30 MB+)
 * into Supabase `public.catalog`.
 *
 * Usage:
 *   npm run db:import-csv -- "C:\path\to\medicines.csv"
 *   npm run db:import-csv -- "C:\path\to\medicines.csv" --dry-run
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { supabaseAdmin, supabaseAdminConfigured } from '../supabase.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const csvArg = args.find((a) => !a.startsWith('--'));
const BATCH_SIZE = 500;

if (!csvArg) {
  console.error('Usage: npm run db:import-csv -- <path-to-csv> [--dry-run]');
  process.exit(1);
}

const csvPath = path.resolve(csvArg);
if (!fs.existsSync(csvPath)) {
  console.error(`File not found: ${csvPath}`);
  process.exit(1);
}

if (!dryRun && (!supabaseAdminConfigured || !supabaseAdmin)) {
  console.error('Set SUPABASE_SERVICE_ROLE_KEY in .env before running bulk import (or pass --dry-run to preview).');
  process.exit(1);
}

/** RFC-4180 CSV line parser supporting quoted fields and escaped quotes */
function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

function normHeader(h) {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function pick(obj, keys) {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') {
      return String(obj[k]).trim();
    }
  }
  return '';
}

function parsePrice(raw) {
  const cleaned = String(raw || '').replace(/[^\d.]/g, '');
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
}

function inferTier(brandName, rawTier) {
  const t = String(rawTier || '').toLowerCase();
  const b = String(brandName || '').toLowerCase();
  if (t.includes('jan') || t.includes('pmbjp') || b.includes('jan aushadhi') || b.includes('pmbjp')) {
    return 'jan_aushadhi';
  }
  if (t.includes('generic')) return 'generic';
  return 'branded';
}

function inferDosageForm(rawForm, packSize, brandName) {
  const txt = `${rawForm} ${packSize} ${brandName}`.toLowerCase();
  if (txt.includes('capsule') || txt.includes('cap')) return 'capsule';
  if (txt.includes('syrup') || txt.includes('suspension') || txt.includes('liquid')) return 'syrup';
  if (txt.includes('inject') || txt.includes('vial') || txt.includes('ampoule')) return 'injection';
  if (txt.includes('drop')) return 'drops';
  if (txt.includes('inhaler') || txt.includes('respule')) return 'inhaler';
  if (txt.includes('cream') || txt.includes('ointment') || txt.includes('gel')) return 'ointment';
  return 'tablet';
}

function mapRow(headerMap, values) {
  const raw = {};
  for (let i = 0; i < headerMap.length; i++) {
    raw[headerMap[i]] = values[i] ?? '';
  }

  const brandName = pick(raw, [
    'brand_name',
    'name',
    'medicine_name',
    'product_name',
    'drug_name',
    'title',
  ]);
  if (!brandName) return null;

  const comp1 = pick(raw, [
    'composition',
    'short_composition1',
    'salt_composition',
    'salt',
    'generic_name',
    'active_ingredient',
  ]);
  const comp2 = pick(raw, ['short_composition2', 'composition2']);
  const composition = [comp1, comp2].filter(Boolean).join(' + ') || brandName;
  const packSize = pick(raw, ['pack_size', 'pack_size_label', 'packaging', 'pack']) || null;
  const manufacturer = pick(raw, ['manufacturer', 'manufacturer_name', 'marketer', 'company']) || null;
  const rawMrp = pick(raw, ['mrp', 'price', 'price_inr', 'price_rs', 'selling_price', 'mrp_inr']);
  const mrp = parsePrice(rawMrp);
  const rawTier = pick(raw, ['tier', 'type', 'category']);
  const rawForm = pick(raw, ['dosage_form', 'form']);
  const strength = pick(raw, ['strength', 'dose']) || null;
  const schedule = pick(raw, ['schedule', 'rx_required']) || null;
  const therapeuticClass = pick(raw, ['therapeutic_class', 'class', 'sub_category']) || null;

  const explicitSku = pick(raw, ['sku', 'id', 'product_id', 'medicine_id']);
  const sku = explicitSku
    ? `CSV-${explicitSku.replace(/[^a-zA-Z0-9_-]/g, '')}`.slice(0, 64)
    : `CSV-${crypto.createHash('md5').update(`${brandName}|${packSize || ''}|${manufacturer || ''}`).digest('hex').slice(0, 14)}`;

  const saltKey = composition.toLowerCase().replace(/\s+/g, ' ').slice(0, 200);
  const coldChain = /insulin|vaccine|glargine|interferon|immunoglobulin/i.test(`${brandName} ${composition}`);

  return {
    sku,
    brand_name: brandName.slice(0, 240),
    manufacturer: manufacturer ? manufacturer.slice(0, 180) : null,
    tier: inferTier(brandName, rawTier),
    salt_key: saltKey,
    composition: composition.slice(0, 300),
    strength: strength ? strength.slice(0, 80) : null,
    dosage_form: inferDosageForm(rawForm, packSize || '', brandName),
    release_profile: /\bsr\b|\bdr\b|\bdsr\b|\ber\b|\bpr\b/i.test(brandName)
      ? brandName.match(/\b(dsr|sr|dr|er|pr)\b/i)[1].toUpperCase()
      : 'IR',
    schedule: schedule ? schedule.slice(0, 24) : null,
    cold_chain: coldChain,
    pack_size: packSize ? packSize.slice(0, 120) : null,
    unit_label: 'unit',
    mrp,
    therapeutic_class: therapeuticClass ? therapeuticClass.slice(0, 160) : null,
    clinical_note: null,
    active: true,
  };
}

async function flushBatch(batch, attempt = 1) {
  if (!batch.length || dryRun) return;
  const { error } = await supabaseAdmin
    .from('catalog')
    .upsert(batch, { onConflict: 'sku' });
  if (error) {
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      return flushBatch(batch, attempt + 1);
    }
    throw new Error(`Supabase upsert failed: ${error.message}`);
  }
}

async function main() {
  const start = Date.now();
  const rl = readline.createInterface({
    input: fs.createReadStream(csvPath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  let headerMap = null;
  let seen = 0;
  let imported = 0;
  let skipped = 0;
  let batch = [];
  const batchSkus = new Set();

  for await (const line of rl) {
    if (!line.trim()) continue;
    const values = parseCsvLine(line);
    if (!headerMap) {
      headerMap = values.map(normHeader);
      console.log(`Detected CSV headers (${headerMap.length}):`, headerMap.join(', '));
      continue;
    }

    seen++;
    const row = mapRow(headerMap, values);
    if (!row || batchSkus.has(row.sku)) {
      skipped++;
      continue;
    }

    if (dryRun && imported < 3) {
      console.log(`Sample row ${imported + 1}:`, JSON.stringify(row));
    }

    batch.push(row);
    batchSkus.add(row.sku);
    imported++;

    if (batch.length >= BATCH_SIZE) {
      await flushBatch(batch);
      batch = [];
      batchSkus.clear();
      if (imported % 5000 === 0) {
        const secs = ((Date.now() - start) / 1000).toFixed(1);
        console.log(`Progress: ${imported.toLocaleString()} rows processed (${secs}s)`);
      }
    }
  }

  if (batch.length > 0) {
    await flushBatch(batch);
  }

  const totalSecs = ((Date.now() - start) / 1000).toFixed(1);
  console.log(
    `${dryRun ? '[DRY RUN] ' : ''}Done! Imported ${imported.toLocaleString()} rows, skipped ${skipped.toLocaleString()} rows (of ${seen.toLocaleString()} total) in ${totalSecs}s.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
