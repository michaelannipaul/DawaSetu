import { getStore, appendAudit, generateId, schedulePersist } from '../store.mjs';
import { roadDistanceKm, computeHoldTtlMinutes } from '../utils/geo.mjs';
import { computePricingBreakdown, validateMrpCeiling } from './pricing.mjs';
import { isExpired } from './ranking.mjs';

/**
 * Time-Bounded Stock Holds, Auto-Expiry Sweeper & Auditable Counter Redemption.
 */

export function createHold({
  pharmacyId,
  items,
  patientName = 'Walk-in Caregiver',
  patientPhone = '+91 98300 ••••0',
  fulfillmentMode = 'pickup',
  customTtlMinutes = null,
}) {
  const store = getStore();
  const pharmacy = store.pharmacies.find((p) => p.id === pharmacyId);
  if (!pharmacy) {
    return { ok: false, status: 404, error: 'Pharmacy not found.' };
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, status: 400, error: 'Hold must include at least one medicine item.' };
  }

  const requiresColdChain = items.some((it) => {
    const doc = store.catalog.find((c) => c.sku === it.sku);
    return Boolean(doc?.coldChain);
  });
  if (requiresColdChain && !pharmacy.hasColdChain) {
    return {
      ok: false,
      status: 422,
      error: `Cold-chain safety block: ${pharmacy.name} does not have verified 2–8°C refrigeration.`,
    };
  }

  // Atomic availability check BEFORE mutating any slot (prevents double-booking!)
  const verifiedLines = [];
  for (const req of items) {
    const slot = pharmacy.inventory[req.sku];
    const doc = store.catalog.find((c) => c.sku === req.sku);
    if (!doc) {
      return { ok: false, status: 404, error: `Unknown SKU: ${req.sku}` };
    }
    const qty = Math.max(1, Number(req.qty || 1));
    const available = slot ? slot.qty - slot.held : 0;
    if (!slot || available < qty) {
      return {
        ok: false,
        status: 409,
        error: `Stock conflict (double-booking prevented): Only ${available} available for ${doc.brandName} at ${pharmacy.name}.`,
        sku: req.sku,
        available,
      };
    }
    const discountPct =
      doc.tier === 'jan_aushadhi'
        ? Math.min(pharmacy.avgDiscountPct || 0, 5)
        : pharmacy.avgDiscountPct || 0;
    const unitPrice = Math.min(doc.mrp, Number((doc.mrp * (1 - discountPct / 100)).toFixed(2)));
    verifiedLines.push({
      sku: doc.sku,
      brandName: doc.brandName,
      qty,
      mrp: doc.mrp,
      unitPrice,
      schedule: doc.schedule,
      coldChain: doc.coldChain,
      batch: slot.batch,
      expiry: slot.expiry,
      h1SignedBy: null,
    });
  }

  // Commit reservation atomically
  for (const line of verifiedLines) {
    pharmacy.inventory[line.sku].held += line.qty;
  }

  const distanceKm = roadDistanceKm(store.meta.locality.patientAnchor, pharmacy);
  const ttlMinutes =
    customTtlMinutes !== null
      ? Math.max(1, Math.min(30, Number(customTtlMinutes)))
      : computeHoldTtlMinutes(distanceKm, fulfillmentMode);

  const pricing = computePricingBreakdown({
    lineItems: verifiedLines,
    pharmacy,
    fulfillmentMode,
    distanceKm,
    contextMode: store.meta.contextMode,
    hasColdChain: requiresColdChain,
    catalog: store.catalog,
  });

  const code = `DS-${Math.floor(1000 + Math.random() * 8999)}`;
  const now = Date.now();
  const hold = {
    id: generateId('HLD'),
    code,
    pharmacyId: pharmacy.id,
    pharmacyName: pharmacy.name,
    patientName,
    patientPhone,
    fulfillmentMode,
    distanceKm,
    items: verifiedLines,
    pricing,
    status: 'active',
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMinutes * 60 * 1000).toISOString(),
    ttlMinutes,
    coldChainVerified: false,
    redemption: null,
  };

  store.holds.unshift(hold);
  pharmacy.reliability.holdsTotal = (pharmacy.reliability.holdsTotal || 0) + 1;
  schedulePersist();

  const audit = appendAudit({
    severity: 'info',
    category: 'hold',
    actor: 'patient',
    pharmacyId: pharmacy.id,
    summary: `Locked ${ttlMinutes}-min hold ${code} at ${pharmacy.name} (${verifiedLines.map((l) => `${l.qty}× ${l.brandName}`).join(', ')}).`,
    details: { holdId: hold.id, code, ttlMinutes, grandTotal: pricing.grandTotal },
  });

  return { ok: true, status: 201, hold, audit };
}

/**
 * Releases expired unredeemed holds back into live circulation automatically.
 */
export function sweepExpiredHolds() {
  const store = getStore();
  const now = Date.now();
  const released = [];

  for (const hold of store.holds) {
    if (hold.status !== 'active') continue;
    if (new Date(hold.expiresAt).getTime() <= now) {
      const pharmacy = store.pharmacies.find((p) => p.id === hold.pharmacyId);
      if (pharmacy) {
        for (const li of hold.items) {
          const slot = pharmacy.inventory[li.sku];
          if (slot) slot.held = Math.max(0, slot.held - li.qty);
        }
      }
      hold.status = 'expired';
      hold.expiredAt = new Date(now).toISOString();
      released.push(hold);

      appendAudit({
        severity: 'warning',
        category: 'expiry_release',
        actor: 'system',
        pharmacyId: hold.pharmacyId,
        summary: `Auto-released expired hold ${hold.code} back to live stock (${hold.items.length} line item(s)).`,
        details: { holdId: hold.id, code: hold.code },
      });
    }
  }

  if (released.length > 0) schedulePersist();
  return released;
}

/**
 * Force-expire a hold immediately (demo helper so users can watch stock restore live).
 */
export function forceExpireHold(holdId) {
  const store = getStore();
  const hold = store.holds.find((h) => h.id === holdId);
  if (!hold) return { ok: false, status: 404, error: 'Hold not found.' };
  if (hold.status !== 'active') {
    return { ok: false, status: 409, error: `Hold is already ${hold.status}.` };
  }
  hold.expiresAt = new Date(Date.now() - 1000).toISOString();
  const released = sweepExpiredHolds();
  return { ok: true, status: 200, hold, released };
}

/**
 * Cancel an active hold and release stock immediately.
 */
export function cancelHold(holdId, actor = 'patient') {
  const store = getStore();
  const hold = store.holds.find((h) => h.id === holdId);
  if (!hold) return { ok: false, status: 404, error: 'Hold not found.' };
  if (hold.status !== 'active') {
    return { ok: false, status: 409, error: `Cannot cancel hold in status "${hold.status}".` };
  }
  const pharmacy = store.pharmacies.find((p) => p.id === hold.pharmacyId);
  if (pharmacy) {
    for (const li of hold.items) {
      const slot = pharmacy.inventory[li.sku];
      if (slot) slot.held = Math.max(0, slot.held - li.qty);
    }
  }
  hold.status = 'cancelled';
  hold.cancelledAt = new Date().toISOString();
  schedulePersist();

  appendAudit({
    severity: 'info',
    category: 'hold_cancel',
    actor,
    pharmacyId: hold.pharmacyId,
    summary: `Cancelled hold ${hold.code} — reserved stock released immediately.`,
    details: { holdId: hold.id, code: hold.code },
  });

  return { ok: true, status: 200, hold };
}

/**
 * Auditable counter redemption enforcing:
 *   - Batch number required
 *   - Expiry date must NOT be expired
 *   - Statutory MRP ceiling check (blocks any markup above MRP!)
 *   - Cold-chain temp check (2–8°C) for insulin/biologics
 *   - Licensed pharmacist sign-off for Schedule H / H1 drugs
 */
export function redeemHold({
  holdId,
  batchNo,
  expiryDate,
  billedTotal,
  coldChainTempC = null,
  pharmacistName,
  pharmacistLicense,
  h1RegisterRef = null,
}) {
  const store = getStore();
  const hold = store.holds.find((h) => h.id === holdId);
  if (!hold) return { ok: false, status: 404, error: 'Hold not found.' };
  if (hold.status !== 'active') {
    return { ok: false, status: 409, error: `Hold ${hold.code} is ${hold.status}, cannot redeem.` };
  }
  const pharmacy = store.pharmacies.find((p) => p.id === hold.pharmacyId);
  if (!pharmacy) return { ok: false, status: 404, error: 'Pharmacy not found.' };

  if (!batchNo || !String(batchNo).trim()) {
    return { ok: false, status: 400, error: 'Batch number is required for auditable counter redemption.' };
  }
  if (!expiryDate || isExpired(expiryDate)) {
    appendAudit({
      severity: 'critical',
      category: 'expiry_block',
      actor: `pharmacist:${pharmacy.id}`,
      pharmacyId: pharmacy.id,
      summary: `Blocked expired batch redemption on hold ${hold.code} (Exp: ${expiryDate || 'missing'}).`,
      details: { holdId: hold.id, batchNo, expiryDate },
    });
    return {
      ok: false,
      status: 422,
      error: `Expiry safety block: Batch ${batchNo} (${expiryDate || 'missing'}) is expired or invalid.`,
    };
  }

  // Statutory MRP ceiling enforcement across medicines total
  const medCeiling = hold.pricing.medicinesMrpTotal;
  const checkBilled = Number(billedTotal ?? hold.pricing.medicinesBilledTotal);
  const mrpCheck = validateMrpCeiling(checkBilled, medCeiling);
  if (!mrpCheck.valid) {
    pharmacy.reliability.mrpViolations = (pharmacy.reliability.mrpViolations || 0) + 1;
    appendAudit({
      severity: 'critical',
      category: 'mrp_guard',
      actor: `pharmacist:${pharmacy.id}`,
      pharmacyId: pharmacy.id,
      summary: `MRP Integrity Block on ${hold.code}: Attempted ₹${checkBilled.toFixed(2)} above statutory MRP ₹${medCeiling.toFixed(2)}.`,
      details: mrpCheck,
    });
    schedulePersist();
    return { ok: false, status: 422, error: mrpCheck.reason, violation: mrpCheck };
  }

  // Cold-chain custody check (2–8°C)
  const needsColdChain = hold.items.some((i) => i.coldChain);
  if (needsColdChain) {
    const temp = Number(coldChainTempC);
    if (!Number.isFinite(temp) || temp < 2 || temp > 8) {
      return {
        ok: false,
        status: 422,
        error: 'Cold-chain integrity block: Insulin/biologic handoff requires logged storage temp between 2°C and 8°C.',
      };
    }
  }

  // Schedule H / H1 pharmacist sign-off gate
  const hasH1 = hold.items.some((i) => i.schedule === 'H1');
  const hasH = hold.items.some((i) => i.schedule === 'H');
  if ((hasH1 || hasH) && (!pharmacistName || !pharmacistLicense)) {
    return {
      ok: false,
      status: 422,
      error: 'Regulatory gate: Schedule H/H1 redemption requires pharmacist name & drug license sign-off.',
    };
  }

  // Deduct physical qty and release held qty
  for (const li of hold.items) {
    const slot = pharmacy.inventory[li.sku];
    if (slot) {
      slot.qty = Math.max(0, slot.qty - li.qty);
      slot.held = Math.max(0, slot.held - li.qty);
    }
    if (li.schedule === 'H1' || li.schedule === 'H') {
      li.h1SignedBy = `${pharmacistName} (${pharmacistLicense})`;
    }
  }

  const receiptId = `RCP-${Date.now().toString(36).toUpperCase()}`;
  const redemption = {
    receiptId,
    holdId: hold.id,
    code: hold.code,
    pharmacyId: pharmacy.id,
    pharmacyName: pharmacy.name,
    batchNo: String(batchNo).trim().toUpperCase(),
    expiryDate,
    medicinesBilledTotal: checkBilled,
    medicinesMrpTotal: medCeiling,
    savingsVsMrp: Number((medCeiling - checkBilled).toFixed(2)),
    coldChainTempC: needsColdChain ? Number(coldChainTempC) : null,
    pharmacistName: pharmacistName || pharmacy.pharmacistName,
    pharmacistLicense: pharmacistLicense || pharmacy.licenseNo,
    h1RegisterRef: hasH1 ? h1RegisterRef || `H1-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}` : null,
    redeemedAt: new Date().toISOString(),
  };

  hold.status = 'redeemed';
  hold.coldChainVerified = needsColdChain;
  hold.redemption = redemption;
  store.redemptions.unshift(redemption);
  pharmacy.reliability.holdsHonored = (pharmacy.reliability.holdsHonored || 0) + 1;
  schedulePersist();

  appendAudit({
    severity: 'success',
    category: 'redemption',
    actor: `pharmacist:${pharmacy.id}`,
    pharmacyId: pharmacy.id,
    summary: `Redeemed ${hold.code} → ${receiptId} (Batch ${redemption.batchNo}, Exp ${expiryDate}, ₹${checkBilled.toFixed(2)} ≤ MRP ₹${medCeiling.toFixed(2)}).`,
    details: redemption,
  });

  return { ok: true, status: 200, hold, redemption };
}
