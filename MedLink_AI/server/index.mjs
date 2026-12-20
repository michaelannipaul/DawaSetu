import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadStore,
  getStore,
  resetStore,
  appendAudit,
  generateId,
  schedulePersist,
  getPersistenceInfo,
} from './store.mjs';
import { parseUploadedPrescription } from './engine/ocr.mjs';
import { getEquivalenceReport } from './engine/equivalence.mjs';
import { rankPharmacies, computeReliabilityScore, CONTEXT_CONFIG } from './engine/ranking.mjs';
import { solveFulfillmentRoutes } from './engine/routing.mjs';
import { validateMrpCeiling } from './engine/pricing.mjs';
import {
  createHold,
  sweepExpiredHolds,
  forceExpireHold,
  cancelHold,
  redeemHold,
} from './engine/holds.mjs';
import {
  supabaseAdmin,
  supabaseConfigured,
  supabaseAdminConfigured,
  getSupabasePublicConfig,
} from './supabase.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const PORT = Number(process.env.PORT || 4173);

// Connected SSE clients for instant real-time updates
const sseClients = new Set();

function broadcast(eventType, payload) {
  const frame = `event: ${eventType}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

// Background sweeper: automatically releases expired time-bounded holds back into circulation
const sweeperTimer = setInterval(() => {
  const released = sweepExpiredHolds();
  if (released.length > 0) {
    broadcast('holds_expired', {
      releasedIds: released.map((r) => r.id),
      count: released.length,
    });
    broadcast('state_changed', { reason: 'hold_expiry' });
  }
}, 5000);
sweeperTimer.unref();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readBody(req, limitBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  if (rel.startsWith('/ping/')) {
    // 1-tap zero-app chemist web link resolves to SPA
    rel = '/index.html';
  }
  const safePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!safePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
    const fallback = path.join(PUBLIC_DIR, 'index.html');
    if (fs.existsSync(fallback)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(fallback).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(safePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(safePath).pipe(res);
}

/**
 * Lightweight voice transcript parser for mixed Bengali / Hindi / English counter replies.
 */
function parseVoiceReply(transcript = '', requestedItems = [], catalog = []) {
  const txt = String(transcript).toLowerCase();
  const hasStockNeg = ['nai', 'nehi', 'nahi', 'out', 'khatam', 'stock out', 'nei'].some((w) =>
    txt.includes(w)
  );
  const hasAlt = ['jan aushadhi', 'generic', 'alt', 'salt', 'equivalent', 'onno'].some((w) =>
    txt.includes(w)
  );
  if (hasStockNeg && !hasAlt && !txt.includes('ache') && !txt.includes('hai') && !txt.includes('have')) {
    return { status: 'out_of_stock', offeredAltSku: null, note: `Parsed voice: "${transcript}" → Out of stock.` };
  }
  if (hasAlt) {
    // Pick Jan Aushadhi alt for first item if available
    const first = requestedItems[0];
    const doc = first ? catalog.find((c) => c.sku === first.sku) : null;
    const alt = doc
      ? catalog.find(
          (c) =>
            c.sku !== doc.sku &&
            c.saltKey === doc.saltKey &&
            c.releaseProfile === doc.releaseProfile &&
            c.tier === 'jan_aushadhi'
        )
      : null;
    return {
      status: 'alt_offered',
      offeredAltSku: alt?.sku || null,
      note: `Parsed voice: "${transcript}" → Offered salt alternative${alt ? ` (${alt.brandName})` : ''}.`,
    };
  }
  return {
    status: 'confirmed',
    offeredAltSku: null,
    note: `Parsed voice: "${transcript}" → Stock confirmed & ready to hold.`,
  };
}

function extractMedicineSearchTerms(rawText = '') {
  const cleaned = String(rawText)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[,:;]/g, ' ')
    .replace(/\b(tab|tablet|tablets|cap|capsule|capsules|syp|syrup|inj|injection|drop|drops|od|bd|tds|hs|odhs|bbf|abf|lunch|breakfast|dinner|night|morning|at|pm|am|with|target|inr|to|and|or|for|daily|once|twice)\b/gi, ' ')
    .replace(/\b\d+\s*(mg|mcg|ml|gm|g|iu|x)?\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ').filter((w) => w.length >= 3 && !/^\d+$/.test(w));
  const queries = [];
  if (words.length >= 2) queries.push(`${words[0]} ${words[1]}`);
  if (words.length >= 1) queries.push(words[0]);
  return queries;
}

async function resolveUnresolvedItemsFromSupabase(parsedItems, store) {
  if (!supabaseAdminConfigured || !supabaseAdmin || !Array.isArray(parsedItems)) return 0;
  let resolvedCount = 0;

  for (const item of parsedItems) {
    if (item.sku) continue;
    const queries = extractMedicineSearchTerms(item.rawText);
    let bestRow = null;

    for (const q of queries) {
      const { data, error } = await supabaseAdmin
        .from('catalog')
        .select('sku,brand_name,manufacturer,tier,salt_key,composition,strength,dosage_form,release_profile,schedule,cold_chain,pack_size,unit_label,mrp')
        .ilike('brand_name', `%${q}%`)
        .limit(6);
      if (!error && Array.isArray(data) && data.length > 0) {
        bestRow = data[0];
        break;
      }
    }

    if (!bestRow) continue;

    // Add to store.catalog if missing
    if (!store.catalog.some((c) => c.sku === bestRow.sku)) {
      store.catalog.push({
        sku: bestRow.sku,
        brandName: bestRow.brand_name,
        manufacturer: bestRow.manufacturer || 'Indian Pharma',
        tier: bestRow.tier || 'branded',
        saltKey: bestRow.salt_key || bestRow.brand_name.toLowerCase(),
        composition: bestRow.composition || bestRow.brand_name,
        strength: bestRow.strength || '',
        dosageForm: bestRow.dosage_form || 'tablet',
        releaseProfile: bestRow.release_profile || 'IR',
        schedule: bestRow.schedule || 'H',
        coldChain: Boolean(bestRow.cold_chain),
        packSize: bestRow.pack_size || '10 tablets/strip',
        unitLabel: bestRow.unit_label || 'strip',
        mrp: Number(bestRow.mrp || 50),
      });
    }

    // Seed stock across nearby pharmacies so discovery & split-order routing work immediately
    const targetShopIds = ['PH-BEN-01', 'PH-CC-01', 'PH-HUB-01', 'PH-BEN-02'];
    targetShopIds.forEach((shopId, idx) => {
      const ph = store.pharmacies.find((p) => p.id === shopId);
      if (ph) {
        ph.inventory = ph.inventory || {};
        if (!ph.inventory[bestRow.sku]) {
          ph.inventory[bestRow.sku] = {
            qty: 14 - idx * 2,
            held: 0,
            mrp: Number(bestRow.mrp || 50),
            batch: `SUP-${bestRow.sku.slice(-4)}`,
            expiry: '2027-09',
            lastVerified: new Date().toISOString(),
          };
        }
      }
    });

    item.sku = bestRow.sku;
    item.flagReason = `Matched via Supabase Catalog (${bestRow.brand_name} · ₹${bestRow.mrp}) — please verify strength.`;
    resolvedCount += 1;
  }

  if (resolvedCount > 0) {
    schedulePersist();
  }
  return resolvedCount;
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;
    const method = req.method || 'GET';

    // Handle CORS gracefully for local tooling
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      // --- SSE Stream ---
      if (method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, time: new Date().toISOString() })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      const store = getStore();
      store.deliveryJobs = store.deliveryJobs || [];

const RIDER_FLEET = [
  { id: 'rider-1', name: 'Bikram Das', phone: '9830511111', latOffset: -0.005, lngOffset: 0.005 },
  { id: 'rider-2', name: 'Subhojit Roy', phone: '9830522222', latOffset: 0.004, lngOffset: -0.004 },
  { id: 'rider-3', name: 'Tapan Ghosh', phone: '9830533333', latOffset: -0.003, lngOffset: -0.005 },
];

function pickLeastBusyRider(store) {
  const activeCounts = new Map(RIDER_FLEET.map((r) => [r.id, 0]));
  for (const job of store.deliveryJobs || []) {
    if (job.status !== 'DELIVERED' && activeCounts.has(job.riderId)) {
      activeCounts.set(job.riderId, activeCounts.get(job.riderId) + 1);
    }
  }
  let chosen = RIDER_FLEET[0];
  let minCount = Infinity;
  for (const r of RIDER_FLEET) {
    const c = activeCounts.get(r.id) ?? 0;
    if (c < minCount) {
      minCount = c;
      chosen = r;
    }
  }
  return chosen;
}

function ensureDeliveryJobForPharmaConfirm(store, { ticket, ping, pharmacy, quotedPrice }) {
  const orderRef = ticket?.id || ping?.ticketId || ping?.id;
  if (!orderRef || !pharmacy) return null;
  const existing = (store.deliveryJobs || []).find(
    (j) => j.ticketId === orderRef || j.holdCode === orderRef || j.id === orderRef
  );
  if (existing) return existing;

  const isDelivery = ticket?.fulfillmentMode === 'delivery' || ping?.fulfillmentMode === 'delivery';
  if (!isDelivery) return null;

  const rider = pickLeastBusyRider(store);
  const anchor = store.meta?.locality?.patientAnchor || { lat: 22.5415, lng: 88.3845 };
  const items = ticket?.items || ping?.items || [];
  const itemsSummary = items
    .map((it) => `${it.brandName || it.rawText || it.sku} ×${it.requestedQty || it.qty || 1}`)
    .join(', ');
  const mrpSum = items.reduce(
    (acc, it) => acc + Number(it.mrp || 0) * Number(it.requestedQty || it.qty || 1),
    0
  );
  const totalPayable = Number((Number(quotedPrice || mrpSum) + 28).toFixed(2));
  const job = {
    id: generateId('DLV'),
    holdCode: orderRef,
    ticketId: orderRef,
    shopId: pharmacy.id,
    shopName: pharmacy.name,
    shopAddress: pharmacy.address || pharmacy.ward || '',
    shopLat: Number(pharmacy.lat || anchor.lat),
    shopLng: Number(pharmacy.lng || anchor.lng),
    patientName: ticket?.patientName || ping?.patientName || 'Patient',
    patientLat: Number(ticket?.patientLat || anchor.lat),
    patientLng: Number(ticket?.patientLng || anchor.lng),
    riderId: rider.id,
    riderName: rider.name,
    riderPhone: rider.phone,
    riderLat: Number(((pharmacy.lat || anchor.lat) + rider.latOffset).toFixed(5)),
    riderLng: Number(((pharmacy.lng || anchor.lng) + rider.lngOffset).toFixed(5)),
    itemsSummary,
    totalPayable,
    status: 'ASSIGNED',
    createdAt: Date.now(),
  };
  store.deliveryJobs = store.deliveryJobs || [];
  store.deliveryJobs.unshift(job);
  appendAudit({
    severity: 'info',
    category: 'delivery',
    actor: `chemist:${pharmacy.id}`,
    pharmacyId: pharmacy.id,
    summary: `Pharma confirmed ${orderRef} → Auto-assigned Rider ${rider.name} (${pharmacy.name} → ${job.patientName}, ₹${totalPayable}).`,
  });
  return job;
}

      // --- Delivery Jobs & Live Rider GPS (synced across Patient, Rider, Pharmacist, Admin) ---
      if (method === 'GET' && pathname === '/api/deliveries') {
        return sendJson(res, 200, { jobs: store.deliveryJobs });
      }
      if (method === 'POST' && pathname === '/api/deliveries') {
        const body = await readBody(req);
        const anchor = store.meta?.locality?.patientAnchor || { lat: 22.5415, lng: 88.3845 };
        const dynamicRider = body.riderId ? RIDER_FLEET.find((r) => r.id === body.riderId) : null;
        const chosenRider = dynamicRider || pickLeastBusyRider(store);
        const job = {
          id: body.id || generateId('DLV'),
          holdCode: body.holdCode || body.id,
          ticketId: body.ticketId || null,
          shopId: body.shopId,
          shopName: body.shopName,
          shopAddress: body.shopAddress || '',
          shopLat: Number(body.shopLat || anchor.lat),
          shopLng: Number(body.shopLng || anchor.lng),
          patientName: body.patientName || 'Patient',
          patientLat: Number(body.patientLat || anchor.lat),
          patientLng: Number(body.patientLng || anchor.lng),
          riderId: chosenRider.id,
          riderName: body.riderName || chosenRider.name,
          riderPhone: body.riderPhone || chosenRider.phone,
          riderLat: Number(body.riderLat || (Number(body.shopLat || anchor.lat) + chosenRider.latOffset).toFixed(5)),
          riderLng: Number(body.riderLng || (Number(body.shopLng || anchor.lng) + chosenRider.lngOffset).toFixed(5)),
          itemsSummary: body.itemsSummary || '',
          totalPayable: Number(body.totalPayable || 0),
          status: body.status || 'ASSIGNED',
          createdAt: body.createdAt || Date.now(),
        };
        const idx = store.deliveryJobs.findIndex((j) => j.id === job.id);
        if (idx >= 0) store.deliveryJobs[idx] = job;
        else store.deliveryJobs.unshift(job);
        appendAudit({
          severity: 'info',
          category: 'delivery',
          actor: 'patient',
          pharmacyId: job.shopId,
          summary: `QR ${job.holdCode} sent to Rider ${job.riderName} (${job.shopName} → ${job.patientName}, ₹${job.totalPayable}).`,
        });
        schedulePersist();
        broadcast('state_changed', { reason: 'delivery_created', jobId: job.id });
        return sendJson(res, 200, { ok: true, job });
      }
      if (method === 'PATCH' && pathname.startsWith('/api/deliveries/')) {
        const jobId = decodeURIComponent(pathname.replace('/api/deliveries/', ''));
        const body = await readBody(req);
        const job = store.deliveryJobs.find((j) => j.id === jobId);
        if (!job) return sendJson(res, 404, { error: 'Delivery job not found' });
        if (body.status) job.status = body.status;
        if (body.riderLat !== undefined) job.riderLat = Number(body.riderLat);
        if (body.riderLng !== undefined) job.riderLng = Number(body.riderLng);
        schedulePersist();
        broadcast('state_changed', { reason: 'delivery_updated', jobId: job.id });
        return sendJson(res, 200, { ok: true, job });
      }

      // --- P1–P5 pharmacy subset pricing & inventory endpoint ---
      if (method === 'GET' && pathname === '/api/pharmacy-subsets') {
        const subsetPath = path.resolve(__dirname, '..', 'data', 'pharmacy_subsets_p1_p5.json');
        if (!fs.existsSync(subsetPath)) {
          return sendJson(res, 404, { error: 'Run npm run db:build-subsets first' });
        }
        const raw = fs.readFileSync(subsetPath, 'utf8');
        return sendJson(res, 200, JSON.parse(raw));
      }

      // --- Server-side paginated catalog search (supports 250k+ CSV medicines in Supabase) ---
      if (method === 'GET' && pathname === '/api/catalog/search') {
        const q = (urlObj.searchParams.get('q') || '').trim();
        const limit = Math.min(50, Math.max(1, Number(urlObj.searchParams.get('limit') || 25)));
        if (supabaseAdminConfigured && supabaseAdmin && q.length >= 2) {
          const safe = q.replace(/[%_,]/g, ' ');
          const { data, error } = await supabaseAdmin
            .from('catalog')
            .select('sku,brand_name,manufacturer,tier,salt_key,composition,strength,dosage_form,release_profile,schedule,cold_chain,pack_size,unit_label,mrp')
            .or(`brand_name.ilike.%${safe}%,salt_key.ilike.%${safe}%,composition.ilike.%${safe}%`)
            .limit(limit);
          if (!error && Array.isArray(data) && data.length > 0) {
            return sendJson(res, 200, {
              source: 'supabase',
              items: data.map((row) => ({
                sku: row.sku,
                brandName: row.brand_name,
                manufacturer: row.manufacturer,
                tier: row.tier,
                saltKey: row.salt_key,
                composition: row.composition || row.salt_key,
                strength: row.strength || '',
                dosageForm: row.dosage_form || 'tablet',
                releaseProfile: row.release_profile || 'IR',
                schedule: row.schedule || 'OTC',
                coldChain: Boolean(row.cold_chain),
                packSize: row.pack_size || '',
                unitLabel: row.unit_label || 'unit',
                mrp: Number(row.mrp || 0),
              })),
            });
          }
        }
        const ql = q.toLowerCase();
        const items = (store.catalog || [])
          .filter(
            (m) =>
              !ql ||
              String(m.brandName || '').toLowerCase().includes(ql) ||
              String(m.composition || '').toLowerCase().includes(ql) ||
              String(m.saltKey || '').toLowerCase().includes(ql)
          )
          .slice(0, limit);
        return sendJson(res, 200, { source: 'local_seed', items });
      }

      // --- Health ---
      if (method === 'GET' && pathname === '/api/health') {
        const persistence = getPersistenceInfo();
        return sendJson(res, 200, {
          ok: true,
          service: 'DawaSetu Last-Mile Medicine Grid',
          geminiVisionEnabled: Boolean(process.env.GEMINI_API_KEY),
          supabaseConfigured,
          supabaseAdminConfigured,
          persistence,
          contextMode: store.meta.contextMode,
          activeHolds: store.holds.filter((h) => h.status === 'active').length,
          openPings: store.pings.filter((p) => p.status === 'pending').length,
          pharmacies: store.pharmacies.length,
        });
      }

      if (method === 'GET' && pathname === '/api/public-config') {
        return sendJson(res, 200, { supabase: getSupabasePublicConfig() });
      }

      // --- Full Bootstrap Snapshot ---
      if (method === 'GET' && pathname === '/api/bootstrap') {
        const pharmaciesWithScores = store.pharmacies.map((p) => ({
          ...p,
          reliabilityScore: computeReliabilityScore(p),
        }));
        return sendJson(res, 200, {
          meta: store.meta,
          contextConfigs: CONTEXT_CONFIG,
          geminiVisionEnabled: Boolean(process.env.GEMINI_API_KEY),
          catalog: store.catalog,
          pharmacies: pharmaciesWithScores,
          samplePrescriptions: store.samplePrescriptions,
          tickets: (store.tickets || []).slice(0, 60),
          pings: store.pings.slice(0, 60),
          holds: store.holds.slice(0, 40),
          redemptions: store.redemptions.slice(0, 30),
          waitlists: store.waitlists,
          auditLog: store.auditLog.slice(0, 120),
        });
      }

      // --- Context Mode Switch (day | overnight | emergency) ---
      if (method === 'POST' && pathname === '/api/context-mode') {
        const body = await readBody(req, 12 * 1024 * 1024);
        const mode = ['day', 'overnight', 'emergency'].includes(body.mode) ? body.mode : 'day';
        store.meta.contextMode = mode;
        schedulePersist();
        appendAudit({
          severity: mode === 'emergency' ? 'warning' : 'info',
          category: 'context_mode',
          actor: 'user',
          summary: `Switched grid context to ${CONTEXT_CONFIG[mode].label} (radius ${CONTEXT_CONFIG[mode].radiusKm} km).`,
          details: { mode, radiusKm: CONTEXT_CONFIG[mode].radiusKm },
        });
        broadcast('state_changed', { reason: 'context_mode', mode });
        return sendJson(res, 200, { ok: true, mode, config: CONTEXT_CONFIG[mode] });
      }

      // --- Prescription Upload & Uncertainty-Preserving OCR ---
      if (method === 'POST' && pathname === '/api/prescriptions/parse') {
        const body = await readBody(req);
        const mimeType = String(body.mimeType || '');
        const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
        if (!allowedMimeTypes.includes(mimeType)) {
          return sendJson(res, 422, { ok: false, error: 'Upload a JPG, PNG, WEBP, or PDF prescription.' });
        }
        if (!body.base64Data || typeof body.base64Data !== 'string') {
          return sendJson(res, 422, { ok: false, error: 'Prescription file data is missing.' });
        }
        const estimatedBytes = body.base64Data.length * 0.75;
        if (estimatedBytes > 10 * 1024 * 1024) {
          return sendJson(res, 413, { ok: false, error: 'Prescription file must be 10 MB or smaller.' });
        }
        const parsed = await parseUploadedPrescription(body, store.catalog);
        await resolveUnresolvedItemsFromSupabase(parsed.items, store);
        appendAudit({
          severity: 'info',
          category: 'ocr',
          actor: 'patient',
          summary: `Parsed prescription "${parsed.title}" (${parsed.items.length} line items via ${parsed.engine}).`,
          details: {
            engine: parsed.engine,
            flaggedCount: parsed.items.filter((i) => i.uncertainty !== 'high').length,
          },
        });
        return sendJson(res, 200, { ok: true, prescription: parsed });
      }

      // --- Equivalence Report for a single SKU ---
      if (method === 'GET' && pathname.startsWith('/api/equivalence/')) {
        const sku = decodeURIComponent(pathname.replace('/api/equivalence/', ''));
        const report = getEquivalenceReport(sku, store.catalog, store.pharmacies);
        if (!report.target) return sendJson(res, 404, { ok: false, error: 'SKU not found.' });
        return sendJson(res, 200, { ok: true, ...report });
      }

      // --- Rank Pharmacies & Solve Single vs Capped 2-Shop Split Routes ---
      if (method === 'POST' && pathname === '/api/discover') {
        const body = await readBody(req);
        const items = Array.isArray(body.items) ? body.items : [];
        const contextMode = ['day', 'overnight', 'emergency'].includes(body.contextMode)
          ? body.contextMode
          : store.meta.contextMode;
        const fulfillmentMode = ['pickup', 'delivery', 'hub_escalation'].includes(body.fulfillmentMode)
          ? body.fulfillmentMode
          : 'pickup';
        const allowSaltEquivalent = body.allowSaltEquivalent !== false;
        const customRadiusKm =
          body.radiusKm !== undefined && body.radiusKm !== null && body.radiusKm !== ''
            ? Number(body.radiusKm)
            : null;

        const ranking = rankPharmacies({
          pharmacies: store.pharmacies,
          items,
          catalog: store.catalog,
          patientAnchor: store.meta.locality.patientAnchor,
          contextMode,
          allowSaltEquivalent,
          pings: store.pings,
          customRadiusKm,
        });

        const routing = solveFulfillmentRoutes({
          rankingResult: ranking,
          items,
          catalog: store.catalog,
          patientAnchor: store.meta.locality.patientAnchor,
          fulfillmentMode,
          contextMode,
        });

        // Attach equivalence previews for each requested line item
        const equivalences = {};
        for (const it of items) {
          equivalences[it.id] = getEquivalenceReport(it.sku, store.catalog, store.pharmacies);
        }

        return sendJson(res, 200, {
          ok: true,
          ranking,
          routing,
          equivalences,
        });
      }

      // --- Tickets: Manual Medicine Search & Database Registration ---
      if (method === 'GET' && pathname === '/api/tickets') {
        store.tickets = store.tickets || [];
        return sendJson(res, 200, { ok: true, tickets: store.tickets });
      }

      if (method === 'POST' && pathname === '/api/tickets') {
        store.tickets = store.tickets || [];
        const body = await readBody(req);
        const rawItems = Array.isArray(body.items) ? body.items : [];
        if (rawItems.length === 0) {
          return sendJson(res, 400, { ok: false, error: 'Please add at least one medicine to raise a ticket.' });
        }

        const contextMode = ['day', 'overnight', 'emergency'].includes(body.contextMode)
          ? body.contextMode
          : store.meta.contextMode;
        const fulfillmentMode = ['pickup', 'delivery', 'hub_escalation'].includes(body.fulfillmentMode)
          ? body.fulfillmentMode
          : 'pickup';
        const radiusKm = Math.max(0.5, Math.min(20, Number(body.radiusKm || CONTEXT_CONFIG[contextMode].radiusKm)));
        const allowSaltEquivalent = body.allowSaltEquivalent !== false;
        const patientName = String(body.patientName || 'Patient / Caregiver').trim() || 'Patient / Caregiver';
        const patientPhone = String(body.patientPhone || '+91 98300 ••••4').trim();

        // Resolve each requested item strictly against catalog (by SKU or fuzzy name match)
        const resolvedItems = [];
        for (let idx = 0; idx < rawItems.length; idx++) {
          const ri = rawItems[idx];
          const qty = Math.max(1, Number(ri.requestedQty || ri.qty || 1));
          let doc = ri.sku ? store.catalog.find((c) => c.sku === ri.sku) : null;
          if (!doc && ri.query) {
            const q = String(ri.query).trim().toLowerCase();
            doc =
              store.catalog.find((c) => c.brandName.toLowerCase() === q) ||
              store.catalog.find((c) => c.brandName.toLowerCase().includes(q)) ||
              store.catalog.find((c) => c.composition.toLowerCase().includes(q)) ||
              store.catalog.find((c) => c.saltKey.toLowerCase().includes(q));
            if (!doc) {
              doc = store.catalog.find((c) => {
                const brand = c.brandName.toLowerCase();
                return q.includes(brand) || brand.split(/\s+/).some((word) => word.length >= 4 && q.includes(word));
              });
            }
          }
          if (!doc) {
            const rawText = String(ri.query || ri.rawText || ri.sku || 'Unrecognized medicine').trim();
            resolvedItems.push({
              id: `IT-${idx + 1}`,
              sku: `UNRESOLVED-${idx + 1}`,
              selectedSku: null,
              rawText,
              brandName: rawText,
              composition: rawText,
              requestedQty: qty,
              schedule: 'OTC',
              coldChain: false,
              mrp: 0,
              verified: false,
              confidence: Number(ri.confidence || 0.35),
              uncertainty: 'critical',
              unresolved: true,
            });
            continue;
          }
          resolvedItems.push({
            id: `IT-${idx + 1}`,
            sku: doc.sku,
            selectedSku: doc.sku,
            rawText: `${doc.brandName} (${doc.strength})`,
            brandName: doc.brandName,
            composition: doc.composition,
            requestedQty: qty,
            schedule: doc.schedule,
            coldChain: doc.coldChain,
            mrp: doc.mrp,
            verified: true,
            confidence: 1.0,
            uncertainty: 'high',
          });
        }

        // Compute real live eligible pharmacies strictly inside the chosen search radius
        const ranking = rankPharmacies({
          pharmacies: store.pharmacies,
          items: resolvedItems,
          catalog: store.catalog,
          patientAnchor: store.meta.locality.patientAnchor,
          contextMode,
          allowSaltEquivalent,
          pings: store.pings,
          customRadiusKm: radiusKm,
        });

        const ticketId = `TKT-${Date.now().toString(36).toUpperCase().slice(-5)}-${Math.floor(100 + Math.random() * 899)}`;
        const notifiedIds = ranking.ranked.map((r) => r.pharmacy.id);
        const ticket = {
          id: ticketId,
          source: body.source === 'prescription' ? 'prescription' : 'manual',
          status: 'open', // open | responded | fulfilled | closed
          patientName,
          patientPhone,
          radiusKm,
          contextMode,
          fulfillmentMode,
          allowSaltEquivalent,
          items: resolvedItems,
          notifiedPharmacyIds: notifiedIds,
          pharmacyReplies: {}, // keyed by pharmacyId
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        store.tickets.unshift(ticket);

        // Also emit reverse pings into the chemist zero-app queue for every shop in radius
        for (const r of ranking.ranked) {
          const ph = store.pharmacies.find((p) => p.id === r.pharmacy.id);
          if (!ph) continue;
          store.pings.unshift({
            id: generateId('PNG'),
            waveId: ticket.id,
            ticketId: ticket.id,
            token: Math.random().toString(36).slice(2, 10),
            pharmacyId: ph.id,
            pharmacyName: ph.name,
            pharmacyType: ph.type,
            channel: ph.zeroAppChannel || 'whatsapp',
            status: 'pending',
            items: resolvedItems.map((it) => ({
              sku: it.sku,
              brandName: it.brandName,
              composition: it.composition,
              qty: it.requestedQty,
              mrp: it.mrp,
              schedule: it.schedule,
              coldChain: it.coldChain,
            })),
            quotedPrice: null,
            offeredAltSku: null,
            replyChannel: null,
            replyNote: null,
            latencySec: null,
            createdAt: ticket.createdAt,
            repliedAt: null,
          });
        }

        schedulePersist();
        appendAudit({
          severity: 'info',
          category: 'ticket',
          actor: 'patient',
          summary: `Ticket ${ticket.id} raised manually (${resolvedItems.map((i) => `${i.requestedQty}× ${i.brandName}`).join(', ')}) within ${radiusKm} km → notified ${notifiedIds.length} pharmacy(ies).`,
          details: { ticketId: ticket.id, radiusKm, notifiedCount: notifiedIds.length },
        });
        broadcast('state_changed', { reason: 'ticket_created', ticketId: ticket.id });
        return sendJson(res, 201, { ok: true, ticket, notifiedCount: notifiedIds.length });
      }

      if (method === 'POST' && pathname.match(/^\/api\/tickets\/[^/]+\/reply$/)) {
        store.tickets = store.tickets || [];
        const ticketId = pathname.split('/')[3];
        const ticket = store.tickets.find((t) => t.id === ticketId);
        if (!ticket) return sendJson(res, 404, { ok: false, error: 'Ticket not found.' });

        const body = await readBody(req);
        const pharmacyId = body.pharmacyId;
        const ph = store.pharmacies.find((p) => p.id === pharmacyId);
        if (!ph) return sendJson(res, 404, { ok: false, error: 'Pharmacy not found.' });

        const status = ['confirmed', 'alt_offered', 'out_of_stock'].includes(body.status)
          ? body.status
          : 'confirmed';
        const note = String(body.note || '').trim();
        const offeredAltSku = body.offeredAltSku || null;

        if (body.quotedPrice !== undefined && body.quotedPrice !== null && body.quotedPrice !== '') {
          const ceiling = ticket.items.reduce((acc, it) => acc + Number(it.mrp || 0) * Number(it.requestedQty || 1), 0);
          const mrpCheck = validateMrpCeiling(Number(body.quotedPrice), ceiling);
          if (!mrpCheck.valid) {
            ph.reliability.mrpViolations = (ph.reliability.mrpViolations || 0) + 1;
            appendAudit({
              severity: 'critical',
              category: 'mrp_guard',
              actor: `chemist:${ph.id}`,
              pharmacyId: ph.id,
              summary: `MRP Integrity Block on ticket ${ticket.id}: ${ph.name} quoted ₹${Number(body.quotedPrice).toFixed(2)} (ceiling ₹${ceiling.toFixed(2)}).`,
              details: mrpCheck,
            });
            schedulePersist();
            broadcast('state_changed', { reason: 'mrp_violation', ticketId: ticket.id });
            return sendJson(res, 422, { ok: false, error: mrpCheck.reason });
          }
        }

        const latencySec = Math.max(
          5,
          Math.round((Date.now() - new Date(ticket.createdAt).getTime()) / 1000)
        );
        ticket.pharmacyReplies = ticket.pharmacyReplies || {};
        ticket.pharmacyReplies[ph.id] = {
          pharmacyId: ph.id,
          pharmacyName: ph.name,
          status,
          note,
          offeredAltSku,
          quotedPrice: body.quotedPrice ? Number(body.quotedPrice) : null,
          latencySec,
          repliedAt: new Date().toISOString(),
        };
        ticket.status = status === 'confirmed' || status === 'alt_offered' ? 'responded' : ticket.status;
        ticket.updatedAt = new Date().toISOString();

        // Sync corresponding ping row if present
        const linkedPing = store.pings.find((p) => p.ticketId === ticket.id && p.pharmacyId === ph.id);
        if (linkedPing) {
          linkedPing.status = status;
          linkedPing.replyNote = note;
          linkedPing.offeredAltSku = offeredAltSku;
          linkedPing.latencySec = latencySec;
          linkedPing.repliedAt = ticket.updatedAt;
          linkedPing.replyChannel = linkedPing.channel || 'web_link';
        }

        ph.reliability.avgReplySec = Math.round(
          (ph.reliability.avgReplySec || 60) * 0.8 + Math.min(240, latencySec) * 0.2
        );
        let assignedDelivery = null;
        if (status === 'confirmed') {
          assignedDelivery = ensureDeliveryJobForPharmaConfirm(store, {
            ticket,
            ping: linkedPing,
            pharmacy: ph,
            quotedPrice: body.quotedPrice,
          });
        }
        schedulePersist();

        appendAudit({
          severity: status === 'confirmed' ? 'success' : status === 'alt_offered' ? 'info' : 'warning',
          category: 'ticket_reply',
          actor: `chemist:${ph.id}`,
          pharmacyId: ph.id,
          summary: `${ph.name} responded "${status}" to ticket ${ticket.id} in ${latencySec}s${note ? ` — ${note}` : ''}.`,
          details: { ticketId: ticket.id, status, latencySec, deliveryJobId: assignedDelivery?.id || null },
        });
        broadcast('state_changed', { reason: 'ticket_replied', ticketId: ticket.id });
        return sendJson(res, 200, { ok: true, ticket, reply: ticket.pharmacyReplies[ph.id], deliveryJob: assignedDelivery });
      }

      // --- Pharmacy Live Inventory, Batch, Expiry, MRP & Cold-Chain Updates ---
      if (method === 'PATCH' && pathname.match(/^\/api\/pharmacies\/[^/]+\/inventory$/)) {
        const phId = pathname.split('/')[3];
        const ph = store.pharmacies.find((p) => p.id === phId);
        if (!ph) return sendJson(res, 404, { ok: false, error: 'Pharmacy not found.' });

        const body = await readBody(req);
        const changes = [];

        // Update pharmacy operational settings (cold-chain, temp, openNow, discount)
        if (typeof body.hasColdChain === 'boolean') {
          ph.hasColdChain = body.hasColdChain;
          if (!ph.hasColdChain) ph.coldChainTempC = null;
          changes.push(`cold-chain=${ph.hasColdChain}`);
        }
        if (body.coldChainTempC !== undefined && body.coldChainTempC !== null && body.coldChainTempC !== '') {
          const temp = Number(body.coldChainTempC);
          if (!Number.isFinite(temp) || temp < -10 || temp > 40) {
            return sendJson(res, 400, { ok: false, error: 'Invalid cold-chain temperature.' });
          }
          ph.coldChainTempC = Number(temp.toFixed(1));
          changes.push(`temp=${ph.coldChainTempC}°C`);
        }
        if (typeof body.openNow === 'boolean') {
          ph.openNow = body.openNow;
          changes.push(`open=${ph.openNow}`);
        }
        if (body.avgDiscountPct !== undefined && body.avgDiscountPct !== '') {
          const disc = Math.max(0, Math.min(40, Number(body.avgDiscountPct)));
          ph.avgDiscountPct = disc;
          changes.push(`discount=${disc}%`);
        }

        // Update/add medicine stock & batch records
        const items = Array.isArray(body.items) ? body.items : [];
        for (const row of items) {
          const doc = store.catalog.find((c) => c.sku === row.sku);
          if (!doc) continue;

          if (row.remove) {
            if (ph.inventory[doc.sku]?.held > 0) {
              return sendJson(res, 409, {
                ok: false,
                error: `Cannot remove ${doc.brandName} — ${ph.inventory[doc.sku].held} unit(s) currently held for patients.`,
              });
            }
            delete ph.inventory[doc.sku];
            changes.push(`removed ${doc.sku}`);
            continue;
          }

          const existing = ph.inventory[doc.sku] || {
            qty: 0,
            held: 0,
            batch: 'NEW2601A',
            expiry: '2028-06',
            mrp: doc.mrp,
            lastVerified: new Date().toISOString(),
          };
          const newQty = row.qty !== undefined ? Math.max(existing.held, Math.round(Number(row.qty))) : existing.qty;
          const newBatch = row.batch !== undefined ? String(row.batch).trim().toUpperCase() || existing.batch : existing.batch;
          const newExpiry = row.expiry !== undefined ? String(row.expiry).trim() || existing.expiry : existing.expiry;
          const newMrp = row.mrp !== undefined ? Number(row.mrp) : existing.mrp;

          // Enforce statutory MRP ceiling!
          const mrpCheck = validateMrpCeiling(newMrp, doc.mrp);
          if (!mrpCheck.valid) {
            ph.reliability.mrpViolations = (ph.reliability.mrpViolations || 0) + 1;
            appendAudit({
              severity: 'critical',
              category: 'mrp_guard',
              actor: `chemist:${ph.id}`,
              pharmacyId: ph.id,
              summary: `MRP Integrity Block on inventory edit: ${ph.name} tried setting ${doc.brandName} to ₹${newMrp.toFixed(2)} (ceiling ₹${doc.mrp.toFixed(2)}).`,
              details: mrpCheck,
            });
            schedulePersist();
            broadcast('state_changed', { reason: 'mrp_violation', pharmacyId: ph.id });
            return sendJson(res, 422, { ok: false, error: mrpCheck.reason });
          }

          ph.inventory[doc.sku] = {
            qty: newQty,
            held: existing.held,
            batch: newBatch,
            expiry: newExpiry,
            mrp: Number(newMrp.toFixed(2)),
            lastVerified: new Date().toISOString(),
          };
          changes.push(`${doc.brandName}: qty=${newQty}, batch=${newBatch}, exp=${newExpiry}`);
        }

        schedulePersist();
        appendAudit({
          severity: 'success',
          category: 'inventory_update',
          actor: `chemist:${ph.id}`,
          pharmacyId: ph.id,
          summary: `${ph.name} updated live stock & batch data (${changes.join('; ') || 'saved'}).`,
          details: { pharmacyId: ph.id, changes },
        });
        broadcast('state_changed', { reason: 'inventory_updated', pharmacyId: ph.id });
        return sendJson(res, 200, {
          ok: true,
          pharmacy: { ...ph, reliabilityScore: computeReliabilityScore(ph) },
        });
      }

      // --- Zero-App Reverse Ping Broadcast ---
      if (method === 'POST' && pathname === '/api/pings/broadcast') {
        const body = await readBody(req);
        const items = Array.isArray(body.items) ? body.items : [];
        const pharmacyIds = Array.isArray(body.pharmacyIds) ? body.pharmacyIds : [];
        if (items.length === 0 || pharmacyIds.length === 0) {
          return sendJson(res, 400, { ok: false, error: 'Items and target pharmacies required.' });
        }

        const waveId = generateId('WAVE');
        const created = [];
        for (const pid of pharmacyIds) {
          const ph = store.pharmacies.find((p) => p.id === pid);
          if (!ph) continue;
          const ping = {
            id: generateId('PNG'),
            waveId,
            token: Math.random().toString(36).slice(2, 10),
            pharmacyId: ph.id,
            pharmacyName: ph.name,
            pharmacyType: ph.type,
            channel: ph.zeroAppChannel || 'whatsapp',
            status: 'pending', // pending | confirmed | alt_offered | out_of_stock
            items: items.map((it) => {
              const doc = store.catalog.find((c) => c.sku === (it.selectedSku || it.sku));
              return {
                sku: it.selectedSku || it.sku,
                brandName: doc?.brandName || it.rawText,
                composition: doc?.composition || '',
                qty: it.requestedQty || 1,
                mrp: doc?.mrp || 0,
                schedule: doc?.schedule || 'OTC',
                coldChain: Boolean(doc?.coldChain),
              };
            }),
            quotedPrice: null,
            offeredAltSku: null,
            replyChannel: null,
            replyNote: null,
            latencySec: null,
            createdAt: new Date().toISOString(),
            repliedAt: null,
          };
          store.pings.unshift(ping);
          created.push(ping);
        }
        schedulePersist();

        appendAudit({
          severity: 'info',
          category: 'ping',
          actor: 'patient',
          summary: `Broadcast reverse-ping wave ${waveId} to ${created.length} local chemist(s) (${items.length} item(s)).`,
          details: { waveId, count: created.length },
        });

        broadcast('pings_updated', { waveId, count: created.length });
        return sendJson(res, 201, { ok: true, waveId, pings: created });
      }

      // --- Chemist Zero-App Ping Reply (WhatsApp / 1-Tap Web Link / Voice Transcript) ---
      if (method === 'POST' && pathname.match(/^\/api\/pings\/[^/]+\/reply$/)) {
        const pingId = pathname.split('/')[3];
        const ping = store.pings.find((p) => p.id === pingId);
        if (!ping) return sendJson(res, 404, { ok: false, error: 'Ping not found.' });
        const ph = store.pharmacies.find((p) => p.id === ping.pharmacyId);
        if (!ph) return sendJson(res, 404, { ok: false, error: 'Pharmacy not found.' });

        const body = await readBody(req);
        let status = body.status || 'confirmed';
        let offeredAltSku = body.offeredAltSku || null;
        let note = body.note || '';
        const replyChannel = body.channel || ping.channel || 'whatsapp';

        // Support voice fallback transcript parsing
        if (replyChannel === 'voice' && body.voiceTranscript) {
          const parsedVoice = parseVoiceReply(body.voiceTranscript, ping.items, store.catalog);
          status = parsedVoice.status;
          offeredAltSku = parsedVoice.offeredAltSku;
          note = parsedVoice.note;
        }

        // Anti-surge statutory MRP guard on quoted price!
        if (body.quotedPrice !== undefined && body.quotedPrice !== null && body.quotedPrice !== '') {
          const totalCeiling = ping.items.reduce((acc, i) => acc + i.mrp * i.qty, 0);
          const mrpCheck = validateMrpCeiling(Number(body.quotedPrice), totalCeiling);
          if (!mrpCheck.valid) {
            ph.reliability.mrpViolations = (ph.reliability.mrpViolations || 0) + 1;
            appendAudit({
              severity: 'critical',
              category: 'mrp_guard',
              actor: `chemist:${ph.id}`,
              pharmacyId: ph.id,
              summary: `MRP Integrity Block on ping reply: ${ph.name} quoted ₹${Number(body.quotedPrice).toFixed(2)} (ceiling ₹${totalCeiling.toFixed(2)}).`,
              details: mrpCheck,
            });
            schedulePersist();
            broadcast('state_changed', { reason: 'mrp_violation' });
            return sendJson(res, 422, { ok: false, error: mrpCheck.reason, violation: mrpCheck });
          }
          ping.quotedPrice = Number(body.quotedPrice);
        }

        const latencySec = Math.max(
          8,
          Math.round((Date.now() - new Date(ping.createdAt).getTime()) / 1000)
        );
        ping.status = status;
        ping.offeredAltSku = offeredAltSku;
        ping.replyNote = note;
        ping.replyChannel = replyChannel;
        ping.latencySec = latencySec;
        ping.repliedAt = new Date().toISOString();

        // Update exponential moving average of shop response latency
        ph.reliability.avgReplySec = Math.round(
          (ph.reliability.avgReplySec || 60) * 0.78 + Math.min(240, latencySec) * 0.22
        );
        let assignedDelivery = null;
        if (status === 'confirmed') {
          const linkedTicket = ping.ticketId ? store.tickets.find((t) => t.id === ping.ticketId) : null;
          assignedDelivery = ensureDeliveryJobForPharmaConfirm(store, {
            ticket: linkedTicket,
            ping,
            pharmacy: ph,
            quotedPrice: body.quotedPrice,
          });
        }
        schedulePersist();

        appendAudit({
          severity: status === 'confirmed' ? 'success' : status === 'alt_offered' ? 'info' : 'warning',
          category: 'ping_reply',
          actor: `chemist:${ph.id}`,
          pharmacyId: ph.id,
          summary: `${ph.name} replied "${status}" via ${replyChannel} in ${latencySec}s${note ? ` — ${note}` : ''}`,
          details: { pingId: ping.id, status, latencySec, offeredAltSku },
        });

        broadcast('pings_updated', { pingId: ping.id, status });
        return sendJson(res, 200, { ok: true, ping });
      }

      // --- Quick Demo Simulator: Auto-reply all pending pings realistically ---
      if (method === 'POST' && pathname === '/api/pings/simulate-replies') {
        const pending = store.pings.filter((p) => p.status === 'pending').slice(0, 12);
        const updated = [];
        for (const ping of pending) {
          const ph = store.pharmacies.find((p) => p.id === ping.pharmacyId);
          if (!ph) continue;
          const allExact = ping.items.every((it) => {
            const slot = ph.inventory[it.sku];
            return slot && slot.qty - slot.held >= it.qty;
          });
          let status = 'confirmed';
          let note = 'Confirmed at counter — ready for 25-min hold.';
          let altSku = null;
          if (!allExact) {
            // Check Jan Aushadhi / salt equivalent
            const firstMissing = ping.items.find((it) => {
              const slot = ph.inventory[it.sku];
              return !slot || slot.qty - slot.held < it.qty;
            });
            const doc = firstMissing ? store.catalog.find((c) => c.sku === firstMissing.sku) : null;
            const alt = doc
              ? store.catalog.find(
                  (c) =>
                    c.sku !== doc.sku &&
                    c.saltKey === doc.saltKey &&
                    c.releaseProfile === doc.releaseProfile &&
                    ph.inventory[c.sku] &&
                    ph.inventory[c.sku].qty - ph.inventory[c.sku].held >= (firstMissing.qty || 1)
                )
              : null;
            if (alt) {
              status = 'alt_offered';
              altSku = alt.sku;
              note = `Exact salt alt in stock: ${alt.brandName} (₹${alt.mrp}).`;
            } else {
              status = 'out_of_stock';
              note = 'Counter stock depleted — suggest nearby partner or morning restock.';
            }
          }
          const latencySec = Math.max(18, Math.round((ph.reliability.avgReplySec || 55) * (0.7 + Math.random() * 0.5)));
          ping.status = status;
          ping.offeredAltSku = altSku;
          ping.replyNote = note;
          ping.replyChannel = ph.zeroAppChannel || 'whatsapp';
          ping.latencySec = latencySec;
          ping.repliedAt = new Date().toISOString();
          updated.push(ping);
        }
        if (updated.length > 0) {
          schedulePersist();
          appendAudit({
            severity: 'info',
            category: 'ping_reply',
            actor: 'network_simulator',
            summary: `Simulated ${updated.length} realistic chemist zero-app reply(ies).`,
            details: { count: updated.length },
          });
          broadcast('pings_updated', { simulated: updated.length });
        }
        return sendJson(res, 200, { ok: true, count: updated.length, pings: updated });
      }

      // --- Holds Lifecycle ---
      if (method === 'POST' && pathname === '/api/holds') {
        const body = await readBody(req);
        const result = createHold(body);
        if (result.ok) broadcast('state_changed', { reason: 'hold_created', holdId: result.hold.id });
        return sendJson(res, result.status, result);
      }

      if (method === 'POST' && pathname.match(/^\/api\/holds\/[^/]+\/redeem$/)) {
        const holdId = pathname.split('/')[3];
        const body = await readBody(req);
        const result = redeemHold({ holdId, ...body });
        if (result.ok) broadcast('state_changed', { reason: 'hold_redeemed', holdId });
        return sendJson(res, result.status, result);
      }

      if (method === 'POST' && pathname.match(/^\/api\/holds\/[^/]+\/expire-now$/)) {
        const holdId = pathname.split('/')[3];
        const result = forceExpireHold(holdId);
        if (result.ok) broadcast('state_changed', { reason: 'hold_expired', holdId });
        return sendJson(res, result.status, result);
      }

      if (method === 'POST' && pathname.match(/^\/api\/holds\/[^/]+\/cancel$/)) {
        const holdId = pathname.split('/')[3];
        const body = await readBody(req);
        const result = cancelHold(holdId, body.actor || 'patient');
        if (result.ok) broadcast('state_changed', { reason: 'hold_cancelled', holdId });
        return sendJson(res, result.status, result);
      }

      // --- Waitlists, Morning-Open Queues & Chronic Refill Alerts ---
      if (method === 'POST' && pathname === '/api/waitlists') {
        const body = await readBody(req);
        const doc = store.catalog.find((c) => c.sku === body.sku);
        const entry = {
          id: generateId('WL'),
          type: ['waitlist', 'morning_open', 'refill'].includes(body.type) ? body.type : 'waitlist',
          sku: body.sku,
          saltKey: doc?.saltKey || body.saltKey || '',
          medicineLabel: body.medicineLabel || (doc ? `${doc.brandName} (${doc.composition})` : body.sku),
          ward: body.ward || store.meta.locality.patientAnchor.label,
          patientName: body.patientName || 'Patient / Caregiver',
          patientPhone: body.patientPhone || '+91 98300 ••••5',
          requestedQty: Math.max(1, Number(body.requestedQty || 1)),
          status: 'waiting',
          createdAt: new Date().toISOString(),
          targetWindow:
            body.type === 'morning_open'
              ? 'Morning Shutter Open · 07:30–08:30 AM'
              : body.type === 'refill'
                ? '28-day chronic refill alert'
                : 'Next verified locality restock',
          notifiedPharmacyId: body.pharmacyId || null,
          claimExpiresAt: null,
        };
        store.waitlists.unshift(entry);
        schedulePersist();
        appendAudit({
          severity: 'info',
          category: 'waitlist',
          actor: 'patient',
          summary: `Added ${entry.medicineLabel} to ${entry.type.replace('_', ' ')} (${entry.ward}).`,
          details: { waitlistId: entry.id, sku: entry.sku },
        });
        broadcast('state_changed', { reason: 'waitlist_added', id: entry.id });
        return sendJson(res, 201, { ok: true, entry });
      }

      if (method === 'POST' && pathname.match(/^\/api\/waitlists\/[^/]+\/restock$/)) {
        const wlId = pathname.split('/')[3];
        const entry = store.waitlists.find((w) => w.id === wlId);
        if (!entry) return sendJson(res, 404, { ok: false, error: 'Waitlist entry not found.' });
        const body = await readBody(req);
        const ph =
          store.pharmacies.find((p) => p.id === (body.pharmacyId || entry.notifiedPharmacyId)) ||
          store.pharmacies.find((p) => p.is24x7) ||
          store.pharmacies[0];
        const doc = store.catalog.find((c) => c.sku === entry.sku);

        // Add verified restock to pharmacy inventory
        if (ph && doc) {
          const existing = ph.inventory[doc.sku];
          if (existing) {
            existing.qty += Math.max(3, entry.requestedQty);
            existing.lastVerified = new Date().toISOString();
          } else {
            ph.inventory[doc.sku] = {
              qty: Math.max(4, entry.requestedQty),
              held: 0,
              batch: `RST${new Date().getFullYear()}A`,
              expiry: '2028-06',
              mrp: doc.mrp,
              lastVerified: new Date().toISOString(),
            };
          }
        }

        entry.status = 'notified';
        entry.notifiedPharmacyId = ph?.id || null;
        entry.claimExpiresAt = new Date(Date.now() + 25 * 60 * 1000).toISOString();
        schedulePersist();

        appendAudit({
          severity: 'success',
          category: 'waitlist_restock',
          actor: `pharmacist:${ph?.id}`,
          pharmacyId: ph?.id,
          summary: `Restock verified for ${entry.medicineLabel} at ${ph?.name}. Priority 25-min claim sent to ${entry.patientName}.`,
          details: { waitlistId: entry.id, pharmacyId: ph?.id },
        });
        broadcast('state_changed', { reason: 'waitlist_notified', id: entry.id });
        return sendJson(res, 200, { ok: true, entry, pharmacyName: ph?.name });
      }

      if (method === 'POST' && pathname.match(/^\/api\/waitlists\/[^/]+\/claim$/)) {
        const wlId = pathname.split('/')[3];
        const entry = store.waitlists.find((w) => w.id === wlId);
        if (!entry) return sendJson(res, 404, { ok: false, error: 'Waitlist entry not found.' });
        if (entry.status !== 'notified' || !entry.notifiedPharmacyId) {
          return sendJson(res, 409, { ok: false, error: 'Restock has not been verified yet.' });
        }
        const holdRes = createHold({
          pharmacyId: entry.notifiedPharmacyId,
          items: [{ sku: entry.sku, qty: entry.requestedQty }],
          patientName: entry.patientName,
          patientPhone: entry.patientPhone,
          fulfillmentMode: 'pickup',
        });
        if (!holdRes.ok) return sendJson(res, holdRes.status, holdRes);

        entry.status = 'claimed';
        entry.claimedHoldId = holdRes.hold.id;
        schedulePersist();
        broadcast('state_changed', { reason: 'waitlist_claimed', id: entry.id });
        return sendJson(res, 200, { ok: true, entry, hold: holdRes.hold });
      }

      // --- Reset Demo State ---
      if (method === 'POST' && pathname === '/api/admin/reset') {
        resetStore();
        broadcast('state_changed', { reason: 'reset' });
        return sendJson(res, 200, { ok: true, message: 'Demo state restored to clean seed.' });
      }

      // --- Static Assets ---
      if (method === 'GET') {
        return serveStatic(req, res, pathname);
      }

      return sendJson(res, 404, { ok: false, error: `No route for ${method} ${pathname}` });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err?.message || 'Internal server error' });
    }
  });
}

// Start server when executed directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  loadStore()
    .then(() => {
      const server = createServer();
      const HOST = process.env.HOST || '0.0.0.0';
      server.listen(PORT, HOST, () => {
        console.log(`\n  DawaSetu running at http://localhost:${PORT} (bound to ${HOST})`);
        console.log(`  Node ${process.version} · SSE live events active`);
        console.log(`  Persistence: ${getPersistenceInfo().mode}`);
        console.log(`  Gemini Vision OCR: ${process.env.GEMINI_API_KEY ? 'ENABLED' : 'Local uncertainty simulator (set GEMINI_API_KEY for live vision)'}\n`);
      });
    })
    .catch((error) => {
      console.error('Failed to initialize application state:', error);
      process.exitCode = 1;
    });
}
