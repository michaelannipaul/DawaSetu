import { roadDistanceKm, estimateTravelMinutes } from '../utils/geo.mjs';

/**
 * Context-Aware Pharmacy Ranking & Composite Scoring Engine.
 * Implements the exact signed formula:
 *   Score(S) = w1·Coverage - w2·Distance + w3·Discount + w4·Rating - w5·StockRisk
 * Weights & radius (R vs 3R–4R) shift dynamically between Day, Overnight, and Emergency modes.
 */

export const CONTEXT_CONFIG = {
  day: {
    label: 'Day Mode',
    radiusKm: 2.8,
    weights: {
      w1_coverage: 0.50,
      w2_distance: 0.20,
      w3_discount: 0.16,
      w4_rating: 0.24,
      w5_stockRisk: 0.18,
    },
    require24x7: false,
  },
  overnight: {
    label: 'Night Mode (24×7)',
    radiusKm: 8.5,
    weights: {
      w1_coverage: 0.55,
      w2_distance: 0.12,
      w3_discount: 0.06,
      w4_rating: 0.29,
      w5_stockRisk: 0.22,
    },
    require24x7: true,
  },
  emergency: {
    label: 'Emergency Mode',
    radiusKm: 12.0,
    weights: {
      w1_coverage: 0.60,
      w2_distance: 0.12,
      w3_discount: 0.04,
      w4_rating: 0.26,
      w5_stockRisk: 0.24,
    },
    require24x7: true,
  },
};

export function computeReliabilityScore(pharmacy) {
  const r = pharmacy.reliability || {};
  const honorRate = r.holdsTotal > 0 ? r.holdsHonored / r.holdsTotal : 0.85;
  const speedScore = Math.max(0.2, Math.min(1, 1 - Math.max(0, (r.avgReplySec || 90) - 25) / 210));
  const batchScore = Math.min(1, (r.batchAccuracyPct || 95) / 100);
  const mrpPenalty = Math.min(0.35, (r.mrpViolations || 0) * 0.14);
  const h1Score = Math.min(1, (r.h1CompliancePct || 96) / 100);
  const disputePenalty = Math.min(0.2, (r.disputesOpen || 0) * 0.06);

  const raw =
    honorRate * 0.38 +
    speedScore * 0.20 +
    batchScore * 0.22 +
    h1Score * 0.20 -
    mrpPenalty -
    disputePenalty;

  return Math.round(Math.max(0, Math.min(1, raw)) * 100);
}

export function isPharmacyEligible(pharmacy, contextMode, patientAnchor, customRadiusKm = null) {
  const cfg = CONTEXT_CONFIG[contextMode] || CONTEXT_CONFIG.day;
  const effectiveRadius =
    customRadiusKm !== null && Number.isFinite(Number(customRadiusKm)) && Number(customRadiusKm) > 0
      ? Number(customRadiusKm)
      : cfg.radiusKm;
  const distanceKm = roadDistanceKm(patientAnchor, pharmacy);
  if (distanceKm > effectiveRadius) {
    return {
      eligible: false,
      distanceKm,
      effectiveRadius,
      reason: `Outside selected ${effectiveRadius} km search radius.`,
    };
  }
  if (pharmacy.openNow === false) {
    return {
      eligible: false,
      distanceKm,
      effectiveRadius,
      reason: 'Currently marked closed by pharmacy.',
    };
  }
  if (cfg.require24x7 && !pharmacy.is24x7) {
    return {
      eligible: false,
      distanceKm,
      effectiveRadius,
      reason: 'Closed overnight — shuttered until morning-open queue (07:30–08:30 AM).',
    };
  }
  return { eligible: true, distanceKm, effectiveRadius, reason: null };
}

/**
 * Checks whether a pharmacy can fulfill an item using exact requested SKU OR exact salt-equivalent SKU.
 */
export function matchInventoryForItem(pharmacy, item, catalog, allowSaltEquivalent = true) {
  const targetSku = item.selectedSku || item.sku;
  const reqQty = Number(item.requestedQty || 1);
  const targetDoc = catalog.find((c) => c.sku === targetSku);
  if (!targetDoc) return null;

  const exactSlot = pharmacy.inventory[targetSku];
  if (exactSlot && exactSlot.qty - exactSlot.held > 0) {
    const available = exactSlot.qty - exactSlot.held;
    return {
      sku: targetSku,
      matchedDoc: targetDoc,
      matchType: 'exact',
      availableQty: available,
      fulfilledQty: Math.min(reqQty, available),
      requestedQty: reqQty,
      batch: exactSlot.batch,
      expiry: exactSlot.expiry,
      mrp: exactSlot.mrp,
      lastVerified: exactSlot.lastVerified,
      lowStockRisk: available <= reqQty && available <= 2,
      nearExpiry: isNearExpiry(exactSlot.expiry),
    };
  }

  if (!allowSaltEquivalent) return null;

  // Try exact salt + strength + form + releaseProfile + coldChain equivalence
  const eqCandidates = catalog
    .filter(
      (c) =>
        c.sku !== targetSku &&
        c.saltKey === targetDoc.saltKey &&
        c.dosageForm === targetDoc.dosageForm &&
        c.releaseProfile === targetDoc.releaseProfile &&
        c.coldChain === targetDoc.coldChain
    )
    .sort((a, b) => a.mrp - b.mrp);

  for (const eq of eqCandidates) {
    const slot = pharmacy.inventory[eq.sku];
    if (slot && slot.qty - slot.held > 0) {
      const available = slot.qty - slot.held;
      return {
        sku: eq.sku,
        matchedDoc: eq,
        matchType: eq.tier === 'jan_aushadhi' ? 'jan_aushadhi_alt' : 'salt_alt',
        availableQty: available,
        fulfilledQty: Math.min(reqQty, available),
        requestedQty: reqQty,
        batch: slot.batch,
        expiry: slot.expiry,
        mrp: slot.mrp,
        lastVerified: slot.lastVerified,
        lowStockRisk: available <= reqQty && available <= 2,
        nearExpiry: isNearExpiry(slot.expiry),
      };
    }
  }

  return null;
}

export function isNearExpiry(expiryYm) {
  if (!expiryYm) return false;
  const [y, m] = expiryYm.split('-').map(Number);
  if (!y || !m) return false;
  const expDate = new Date(y, m - 1, 28);
  const diffDays = (expDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  return diffDays < 90;
}

export function isExpired(expiryYm) {
  if (!expiryYm) return true;
  const [y, m] = expiryYm.split('-').map(Number);
  if (!y || !m) return true;
  const expDate = new Date(y, m - 1, 28);
  return expDate.getTime() < Date.now();
}

export function rankPharmacies({
  pharmacies,
  items,
  catalog,
  patientAnchor,
  contextMode = 'day',
  allowSaltEquivalent = true,
  pings = [],
  customRadiusKm = null,
}) {
  const baseCfg = CONTEXT_CONFIG[contextMode] || CONTEXT_CONFIG.day;
  const effectiveRadiusKm =
    customRadiusKm !== null && Number.isFinite(Number(customRadiusKm)) && Number(customRadiusKm) > 0
      ? Number(customRadiusKm)
      : baseCfg.radiusKm;
  const cfg = { ...baseCfg, radiusKm: effectiveRadiusKm };
  const isOvernight = contextMode !== 'day';

  const requiresColdChain = items.some((it) => {
    const doc = catalog.find((c) => c.sku === (it.selectedSku || it.sku));
    return Boolean(doc?.coldChain);
  });

  const ranked = [];
  const excluded = [];

  for (const ph of pharmacies) {
    const eligibility = isPharmacyEligible(ph, contextMode, patientAnchor, effectiveRadiusKm);
    const travelPickupMin = estimateTravelMinutes(eligibility.distanceKm, 'pickup', isOvernight);
    const travelDeliveryMin = estimateTravelMinutes(eligibility.distanceKm, 'delivery', isOvernight);

    const matchedItems = [];
    const missingItems = [];
    let lowStockFlags = 0;
    let nearExpiryFlags = 0;

    for (const item of items) {
      const m = matchInventoryForItem(ph, item, catalog, allowSaltEquivalent);
      if (m && m.fulfilledQty >= (item.requestedQty || 1)) {
        matchedItems.push({ itemId: item.id, ...m });
        if (m.lowStockRisk) lowStockFlags++;
        if (m.nearExpiry) nearExpiryFlags++;
      } else if (m) {
        matchedItems.push({ itemId: item.id, partial: true, ...m });
        missingItems.push({
          itemId: item.id,
          sku: item.selectedSku || item.sku,
          shortQty: (item.requestedQty || 1) - m.fulfilledQty,
        });
        lowStockFlags++;
      } else {
        missingItems.push({
          itemId: item.id,
          sku: item.selectedSku || item.sku,
          shortQty: item.requestedQty || 1,
        });
      }
    }

    const totalRequested = Math.max(1, items.length);
    const fullCount = matchedItems.filter((m) => !m.partial).length;
    const completenessRatio = fullCount / totalRequested;
    const coldChainBlocked = requiresColdChain && !ph.hasColdChain;

    const reliabilityScore = computeReliabilityScore(ph);

    // Normalized terms (0–100) for:
    // Score(S) = w1·Coverage - w2·Distance + w3·Discount + w4·Rating - w5·StockRisk
    const coverageTerm = Math.round(completenessRatio * 100);
    const distancePenaltyTerm = Math.round(
      Math.min(1, eligibility.distanceKm / Math.max(0.5, cfg.radiusKm)) * 100
    );
    const effectiveDiscountPct =
      ph.type === 'jan_aushadhi'
        ? Math.min(100, (ph.avgDiscountPct || 0) + 28) // Reflects PMBJP structural generic savings vs branded
        : ph.avgDiscountPct || 0;
    const discountTerm = Math.round(Math.min(100, (effectiveDiscountPct / 35) * 100));
    // Blend customer rating + fulfillment reliability into Rating term
    const ratingTerm = Math.round(
      (((ph.customerRating || 4) / 5) * 100) * 0.65 + reliabilityScore * 0.35
    );
    const stockRiskTerm = Math.round(
      Math.min(100, lowStockFlags * 38 + nearExpiryFlags * 42 + (coldChainBlocked ? 65 : 0))
    );

    const w = cfg.weights;
    const cVal = Number((w.w1_coverage * coverageTerm).toFixed(1));
    const dVal = Number((w.w2_distance * distancePenaltyTerm).toFixed(1));
    const discVal = Number((w.w3_discount * discountTerm).toFixed(1));
    const rVal = Number((w.w4_rating * ratingTerm).toFixed(1));
    const srVal = Number((w.w5_stockRisk * stockRiskTerm).toFixed(1));

    const rawScore = cVal - dVal + discVal + rVal - srVal;
    const totalScore = Math.max(0, Math.min(100, Math.round(rawScore)));

    // Compute estimated total payable for matched items at this pharmacy
    let estMrpTotal = 0;
    let estBilledTotal = 0;
    for (const m of matchedItems) {
      const qty = m.fulfilledQty || 1;
      const mrp = Number(m.mrp || 0);
      const disc =
        m.matchedDoc?.tier === 'jan_aushadhi'
          ? Math.min(ph.avgDiscountPct || 0, 5)
          : ph.avgDiscountPct || 0;
      estMrpTotal += mrp * qty;
      estBilledTotal += Math.min(mrp, Number((mrp * (1 - disc / 100)).toFixed(2))) * qty;
    }

    // Latest ping reply for this pharmacy
    const latestPing = pings
      .filter((p) => p.pharmacyId === ph.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null;

    const record = {
      pharmacy: {
        id: ph.id,
        name: ph.name,
        type: ph.type,
        ward: ph.ward,
        address: ph.address,
        phone: ph.phone,
        hours: ph.hours,
        is24x7: ph.is24x7,
        openNow: ph.openNow !== false,
        mapX: ph.mapX,
        mapY: ph.mapY,
        lat: ph.lat,
        lng: ph.lng,
        hasColdChain: ph.hasColdChain,
        coldChainTempC: ph.coldChainTempC,
        avgDiscountPct: ph.avgDiscountPct,
        deliverySupported: ph.deliverySupported,
        customerRating: ph.customerRating,
        reviewCount: ph.reviewCount,
        zeroAppChannel: ph.zeroAppChannel,
        licenseNo: ph.licenseNo,
        pharmacistName: ph.pharmacistName,
        reliability: ph.reliability,
        reliabilityScore,
      },
      eligible: eligibility.eligible,
      excludedReason: eligibility.reason,
      distanceKm: eligibility.distanceKm,
      travelPickupMin,
      travelDeliveryMin,
      requiresColdChain,
      coldChainBlocked,
      coverageCount: fullCount,
      totalItems: items.length,
      completenessPct: coverageTerm,
      estMrpTotal: Number(estMrpTotal.toFixed(2)),
      estBilledTotal: Number(estBilledTotal.toFixed(2)),
      matchedItems,
      missingItems,
      lowStockFlags,
      nearExpiryFlags,
      latestPing,
      score: totalScore,
      formula: {
        text: 'Score(S) = w₁·Coverage − w₂·Distance + w₃·Discount + w₄·Rating − w₅·StockRisk',
        weights: w,
        terms: {
          coverage: { raw: coverageTerm, weighted: cVal },
          distance: { raw: distancePenaltyTerm, weighted: dVal },
          discount: { raw: discountTerm, weighted: discVal },
          rating: { raw: ratingTerm, weighted: rVal },
          stockRisk: { raw: stockRiskTerm, weighted: srVal },
        },
        rawScore: Number(rawScore.toFixed(1)),
      },
      scoreBreakdown: {
        coverage: coverageTerm,
        distancePenalty: distancePenaltyTerm,
        discount: discountTerm,
        rating: ratingTerm,
        stockRisk: stockRiskTerm,
        reliability: reliabilityScore,
      },
      weights: w,
    };

    if (eligibility.eligible) {
      ranked.push(record);
    } else {
      excluded.push(record);
    }
  }

  ranked.sort((a, b) => b.score - a.score);
  return { contextMode, config: cfg, ranked, excluded };
}
