import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server/index.mjs';
import { resetStore } from '../server/store.mjs';
import { callGeminiVision } from '../server/engine/ocr.mjs';

let server;
let baseUrl;

before(async () => {
  await resetStore();
  server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await resetStore();
});

async function jsonReq(path, method = 'GET', body = null) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Gemini OCR preserves every extracted medicine line', async () => {
  const originalFetch = global.fetch;
  const catalog = [
    { sku: 'PCM650-BR1', brandName: 'Paracetamol 650', composition: 'Paracetamol 650 mg', strength: '650 mg' },
    { sku: 'CEF200-BR1', brandName: 'Taxim-O 200', composition: 'Cefixime 200 mg', strength: '200 mg' },
    { sku: 'PANDSR-BR1', brandName: 'Pan-D SR', composition: 'Pantoprazole + Domperidone', strength: '40 mg' },
  ];

  try {
    global.fetch = async () => ({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                clinicName: 'Test Clinic',
                items: [
                  { rawText: 'Tab. Paracetamol 650', sku: 'PCM650-BR1', requestedQty: 1, confidence: 0.95 },
                  { rawText: 'Cap. Taxim-O 200', sku: 'CEF200-BR1', requestedQty: 2, confidence: 0.84 },
                  { rawText: 'Pan-D SR once daily', sku: 'PANDSR-BR1', requestedQty: 1, confidence: 0.91 },
                  { rawText: 'Vitamin D3 sachet', sku: null, requestedQty: 1, confidence: 0.55 },
                ],
                pages: 1,
              }),
            }],
          },
        }],
      }),
    });

    const result = await callGeminiVision('test-key', 'base64', 'image/jpeg', catalog);
    assert.equal(result.items.length, 4);
  } finally {
    global.fetch = originalFetch;
  }
});

test('Prescription review raises a ticket containing every resolved medicine', async () => {
  const response = await jsonReq('/api/tickets', 'POST', {
    items: [
      { sku: 'CEF200-BR1', query: 'Taxim-O 200', requestedQty: 1 },
      { sku: 'PCM650-BR1', query: 'Dolo 650', requestedQty: 1 },
      { sku: 'MET500SR-BR1', query: 'Metformin SR', requestedQty: 1 },
      { sku: 'PANDSR-BR1', query: 'Pan-D SR', requestedQty: 1 },
    ],
    radiusKm: 3,
    patientName: 'Prescription Test',
    fulfillmentMode: 'pickup',
    allowSaltEquivalent: true,
    contextMode: 'day',
  });

  assert.equal(response.status, 201);
  assert.equal(response.data.ticket.items.length, 4);
});

test('Prescription OCR unresolved medicines do not block ticket creation', async () => {
  const response = await jsonReq('/api/tickets', 'POST', {
    source: 'prescription',
    items: [
      { query: 'Amoxy 250 mg Capsule', requestedQty: 1 },
      { query: 'Unknown pediatric syrup', requestedQty: 1 },
    ],
    radiusKm: 3,
    patientName: 'OCR Patient',
    fulfillmentMode: 'pickup',
    allowSaltEquivalent: true,
    contextMode: 'day',
  });

  assert.equal(response.status, 201);
  assert.equal(response.data.ticket.source, 'prescription');
  assert.equal(response.data.ticket.items.length, 2);
  assert.ok(response.data.ticket.items.every((item) => item.brandName));
});

test('Salt equivalence allows exact Jan Aushadhi match and blocks IR vs SR mismatch', async () => {
  const { status, data } = await jsonReq('/api/equivalence/MET500SR-BR1');
  assert.equal(status, 200);
  assert.ok(data.safeAlternatives.some((a) => a.sku === 'MET500SR-JA1'), 'Expected Jan Aushadhi SR match');
  assert.ok(data.blockedCandidates.some((b) => b.sku === 'MET500IR-GN1'), 'Expected IR mismatch to be blocked');
});

test('Overnight mode widens radius and strictly excludes closed non-24x7 shops', async () => {
  const rxRes = await jsonReq('/api/bootstrap');
  const rx = rxRes.data.samplePrescriptions[0];

  const dayDisc = await jsonReq('/api/discover', 'POST', {
    items: rx.items,
    contextMode: 'day',
    fulfillmentMode: 'pickup',
  });
  assert.equal(dayDisc.data.ranking.config.radiusKm, 2.8);

  const nightDisc = await jsonReq('/api/discover', 'POST', {
    items: rx.items,
    contextMode: 'overnight',
    fulfillmentMode: 'delivery',
  });
  assert.equal(nightDisc.data.ranking.config.radiusKm, 8.5);
  assert.ok(nightDisc.data.ranking.ranked.every((r) => r.pharmacy.is24x7), 'Overnight must only rank 24x7 shops');
  assert.ok(nightDisc.data.routing.options.every((o) => o.shopCount <= 2), 'Split must be capped at 2 shops');
});

test('Atomic holds prevent double-booking and auto-release stock on expiry', async () => {
  // Maity Medical Hall has 1 strip of TELAM-BR1
  const h1 = await jsonReq('/api/holds', 'POST', {
    pharmacyId: 'PH-BEN-01',
    items: [{ sku: 'TELAM-BR1', qty: 1 }],
  });
  assert.equal(h1.status, 201);

  const h2 = await jsonReq('/api/holds', 'POST', {
    pharmacyId: 'PH-BEN-01',
    items: [{ sku: 'TELAM-BR1', qty: 1 }],
  });
  assert.equal(h2.status, 409, 'Competing hold for last strip must fail with 409 Conflict');

  // Force-expire first hold and confirm stock returns
  const exp = await jsonReq(`/api/holds/${h1.data.hold.id}/expire-now`, 'POST');
  assert.equal(exp.status, 200);
  assert.equal(exp.data.released.length, 1);

  const h3 = await jsonReq('/api/holds', 'POST', {
    pharmacyId: 'PH-BEN-01',
    items: [{ sku: 'TELAM-BR1', qty: 1 }],
  });
  assert.equal(h3.status, 201, 'Stock should be available again after auto-release');
  await jsonReq(`/api/holds/${h3.data.hold.id}/cancel`, 'POST', {});
});

test('Cold-chain, MRP ceiling, expired batch, and Schedule H1 gates are strictly enforced', async () => {
  // Non-cold-chain shop blocked for insulin
  const coldBlock = await jsonReq('/api/holds', 'POST', {
    pharmacyId: 'PH-BEN-01',
    items: [{ sku: 'INSGL-BR1', qty: 1 }],
  });
  assert.equal(coldBlock.status, 422);

  // Create insulin hold at 24x7 cold-chain shop
  const insHold = await jsonReq('/api/holds', 'POST', {
    pharmacyId: 'PH-CC-01',
    items: [{ sku: 'INSGL-BR1', qty: 1 }],
  });
  assert.equal(insHold.status, 201);

  // Block expired batch
  const expRedeem = await jsonReq(`/api/holds/${insHold.data.hold.id}/redeem`, 'POST', {
    batchNo: 'OLD1',
    expiryDate: '2024-01',
    billedTotal: 800,
    coldChainTempC: 4,
    pharmacistName: 'B. Pharm P. Mukherjee',
    pharmacistLicense: 'WB-DGP-24H-0041',
  });
  assert.equal(expRedeem.status, 422);

  // Block surge billing above statutory MRP
  const mrpRedeem = await jsonReq(`/api/holds/${insHold.data.hold.id}/redeem`, 'POST', {
    batchNo: 'SNF2605L',
    expiryDate: '2028-01',
    billedTotal: 999,
    coldChainTempC: 4,
    pharmacistName: 'B. Pharm P. Mukherjee',
    pharmacistLicense: 'WB-DGP-24H-0041',
  });
  assert.equal(mrpRedeem.status, 422);

  // Block out-of-range cold-chain temperature
  const tempRedeem = await jsonReq(`/api/holds/${insHold.data.hold.id}/redeem`, 'POST', {
    batchNo: 'SNF2605L',
    expiryDate: '2028-01',
    billedTotal: 813.1,
    coldChainTempC: 16,
    pharmacistName: 'B. Pharm P. Mukherjee',
    pharmacistLicense: 'WB-DGP-24H-0041',
  });
  assert.equal(tempRedeem.status, 422);

  // Block missing pharmacist sign-off on Schedule H drug
  const hBlock = await jsonReq(`/api/holds/${insHold.data.hold.id}/redeem`, 'POST', {
    batchNo: 'SNF2605L',
    expiryDate: '2028-01',
    billedTotal: 813.1,
    coldChainTempC: 4,
  });
  assert.equal(hBlock.status, 422);

  // Valid redemption succeeds with Receipt ID
  const okRedeem = await jsonReq(`/api/holds/${insHold.data.hold.id}/redeem`, 'POST', {
    batchNo: 'SNF2605L',
    expiryDate: '2028-01',
    billedTotal: 813.1,
    coldChainTempC: 4.1,
    pharmacistName: 'B. Pharm P. Mukherjee',
    pharmacistLicense: 'WB-DGP-24H-0041',
  });
  assert.equal(okRedeem.status, 200);
  assert.ok(okRedeem.data.redemption.receiptId.startsWith('RCP-'));
});

test('Reverse ping supports voice fallback and blocks MRP surge quotes', async () => {
  const b = await jsonReq('/api/pings/broadcast', 'POST', {
    pharmacyIds: ['PH-BEN-02'],
    items: [{ sku: 'CEF200-BR1', requestedQty: 1 }],
  });
  assert.equal(b.status, 201);
  const pingId = b.data.pings[0].id;

  const surge = await jsonReq(`/api/pings/${pingId}/reply`, 'POST', {
    status: 'confirmed',
    quotedPrice: 220, // above ₹118.50 MRP
  });
  assert.equal(surge.status, 422);

  const voice = await jsonReq(`/api/pings/${pingId}/reply`, 'POST', {
    channel: 'voice',
    voiceTranscript: 'Dada, Taxim-O nei kintu Jan Aushadhi generic ache',
  });
  assert.equal(voice.status, 200);
  assert.equal(voice.data.ping.status, 'alt_offered');
});

test('Waitlist converts unmet demand into restock alert and priority claim hold', async () => {
  const wl = await jsonReq('/api/waitlists', 'POST', {
    sku: 'CEFPODSYR-BR1',
    type: 'waitlist',
    patientName: 'Test Parent',
  });
  assert.equal(wl.status, 201);

  const restock = await jsonReq(`/api/waitlists/${wl.data.entry.id}/restock`, 'POST', {});
  assert.equal(restock.status, 200);
  assert.equal(restock.data.entry.status, 'notified');

  const claim = await jsonReq(`/api/waitlists/${wl.data.entry.id}/claim`, 'POST', {});
  assert.equal(claim.status, 200);
  assert.equal(claim.data.entry.status, 'claimed');
  assert.ok(claim.data.hold.code.startsWith('DS-'));
});

test('Manual ticket persists in DB, honors custom radius, accepts pharmacy reply & reflects live inventory updates', async () => {
  // Raise manual ticket for rare pediatric antibiotic within 2 km
  const created = await jsonReq('/api/tickets', 'POST', {
    items: [{ sku: 'CEFPODSYR-BR1', requestedQty: 1 }],
    radiusKm: 2,
    patientName: 'Soham',
    fulfillmentMode: 'pickup',
  });
  assert.equal(created.status, 201);
  const ticketId = created.data.ticket.id;
  assert.ok(ticketId.startsWith('TKT-'));

  // Confirm ticket appears in persisted list
  const list = await jsonReq('/api/tickets');
  assert.ok(list.data.tickets.some((t) => t.id === ticketId));

  // Verify discovery initially shows 0 coverage for CEFPODSYR-BR1 in 2 km
  const discBefore = await jsonReq('/api/discover', 'POST', {
    items: created.data.ticket.items,
    radiusKm: 2,
  });
  assert.equal(discBefore.data.ranking.config.radiusKm, 2);
  assert.ok(discBefore.data.ranking.ranked.every((r) => r.coverageCount === 0));

  // Pharmacy updates its real inventory to add CEFPODSYR-BR1 (and test MRP block!)
  const badMrp = await jsonReq('/api/pharmacies/PH-BEN-01/inventory', 'PATCH', {
    items: [{ sku: 'CEFPODSYR-BR1', qty: 5, batch: 'NEW26A', expiry: '2028-09', mrp: 250 }],
  });
  assert.equal(badMrp.status, 422, 'MRP above statutory ceiling must be blocked');

  const invOk = await jsonReq('/api/pharmacies/PH-BEN-01/inventory', 'PATCH', {
    items: [{ sku: 'CEFPODSYR-BR1', qty: 5, batch: 'NEW26A', expiry: '2028-09', mrp: 95 }],
  });
  assert.equal(invOk.status, 200);

  // Discovery immediately reflects Maity Medical Hall having 5 units of batch NEW26A!
  const discAfter = await jsonReq('/api/discover', 'POST', {
    items: created.data.ticket.items,
    radiusKm: 2,
  });
  const maity = discAfter.data.ranking.ranked.find((r) => r.pharmacy.id === 'PH-BEN-01');
  assert.ok(maity, 'Maity Medical Hall must be eligible inside 2 km');
  assert.equal(maity.coverageCount, 1);
  assert.equal(maity.matchedItems[0].batch, 'NEW26A');
  assert.equal(maity.matchedItems[0].availableQty, 5);

  // Pharmacy replies directly to ticket
  const reply = await jsonReq(`/api/tickets/${ticketId}/reply`, 'POST', {
    pharmacyId: 'PH-BEN-01',
    status: 'confirmed',
    note: 'Fresh batch NEW26A ready at counter!',
    quotedPrice: 95,
  });
  assert.equal(reply.status, 200);
  assert.equal(reply.data.ticket.status, 'responded');
  assert.equal(reply.data.reply.status, 'confirmed');
});
