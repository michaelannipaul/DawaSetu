import { computePricingBreakdown } from './pricing.mjs';
import { roadDistanceKm, estimateTravelMinutes } from '../utils/geo.mjs';

/**
 * Split-Prescription Resolution & Multi-Leg Routing Engine.
 * Rules:
 *   1. Always evaluate SINGLE-SHOP 100% completion first (zero fragmentation!).
 *   2. Only when split improves coverage or dramatically cuts cost (e.g., Jan Aushadhi),
 *      propose CAPPED 2-SHOP pairings (never 3+ shops — protects elderly caregivers).
 *   3. Any item still unmet across all eligible shops is surfaced clearly for
 *      Waitlist / Morning-Open Queue / Regional Hub Escalation.
 */

export function solveFulfillmentRoutes({
  rankingResult,
  items,
  catalog,
  patientAnchor,
  fulfillmentMode = 'pickup',
  contextMode = 'day',
}) {
  const { ranked } = rankingResult;
  const isOvernight = contextMode !== 'day';
  const totalItems = items.length;
  const options = [];

  // 1) Best Single-Shop Full Completions (prefer highest score, no cold-chain blocker)
  const fullSingle = ranked.filter(
    (r) => r.coverageCount === totalItems && !r.coldChainBlocked
  );
  for (const r of fullSingle.slice(0, 2)) {
    const legItems = r.matchedItems.map((m) => ({
      itemId: m.itemId,
      sku: m.sku,
      qty: m.fulfilledQty,
      mrp: m.mrp,
      matchType: m.matchType,
      brandName: m.matchedDoc.brandName,
      coldChain: m.matchedDoc.coldChain,
      schedule: m.matchedDoc.schedule,
    }));
    const hasCold = legItems.some((l) => l.coldChain);
    const pricing = computePricingBreakdown({
      lineItems: legItems,
      pharmacy: r.pharmacy,
      fulfillmentMode,
      distanceKm: r.distanceKm,
      contextMode,
      hasColdChain: hasCold,
      isSplitSecondaryLeg: false,
      catalog,
    });
    const etaMin =
      fulfillmentMode === 'pickup' ? r.travelPickupMin : r.travelDeliveryMin;

    options.push({
      id: `ROUTE-SINGLE-${r.pharmacy.id}`,
      strategy: 'single_shop',
      label:
        r.pharmacy.type === 'jan_aushadhi'
          ? 'Single-Stop Jan Aushadhi'
          : r.pharmacy.is24x7
            ? 'Single-Stop 24×7 Pharmacy'
            : 'Single-Stop Complete',
      shopCount: 1,
      coverageCount: totalItems,
      totalItems,
      coveragePct: 100,
      unmetItems: [],
      totalDistanceKm: r.distanceKm,
      estimatedMinutes: etaMin,
      coldChainSafe: !hasCold || r.pharmacy.hasColdChain,
      hasColdChain: hasCold,
      fulfillmentMode,
      legs: [
        {
          pharmacyId: r.pharmacy.id,
          pharmacyName: r.pharmacy.name,
          pharmacyType: r.pharmacy.type,
          ward: r.pharmacy.ward,
          mapX: r.pharmacy.mapX,
          mapY: r.pharmacy.mapY,
          distanceKm: r.distanceKm,
          etaMinutes: etaMin,
          hasColdChain: r.pharmacy.hasColdChain,
          coldChainTempC: r.pharmacy.coldChainTempC,
          items: legItems,
          pricing,
        },
      ],
      combinedPricing: pricing,
      tradeOffNote:
        fulfillmentMode === 'pickup'
          ? `One counter stop, ₹0 fees, ${r.distanceKm} km away.`
          : `Single rider pickup — lowest coordination & fee overhead.`,
    });
  }

  // 2) Capped 2-Shop Optimal Pairing (either completes missing items OR maximizes Jan Aushadhi savings)
  const candidates = ranked.filter((r) => r.coverageCount > 0).slice(0, 6);
  let bestSplit = null;

  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i];
      const b = candidates[j];

      // Assign each item to whichever shop gives best price / availability (respecting cold chain!)
      const legA = [];
      const legB = [];
      const unmet = [];

      for (const item of items) {
        const mA = a.matchedItems.find(
          (m) => m.itemId === item.id && !m.partial && (!m.matchedDoc.coldChain || a.pharmacy.hasColdChain)
        );
        const mB = b.matchedItems.find(
          (m) => m.itemId === item.id && !m.partial && (!m.matchedDoc.coldChain || b.pharmacy.hasColdChain)
        );

        if (mA && mB) {
          const effA = mA.mrp * (1 - (a.pharmacy.avgDiscountPct || 0) / 100);
          const effB = mB.mrp * (1 - (b.pharmacy.avgDiscountPct || 0) / 100);
          // Choose significantly cheaper (e.g. Jan Aushadhi) or closer
          if (effA <= effB) {
            legA.push(formatLegItem(mA));
          } else {
            legB.push(formatLegItem(mB));
          }
        } else if (mA) {
          legA.push(formatLegItem(mA));
        } else if (mB) {
          legB.push(formatLegItem(mB));
        } else {
          const doc = catalog.find((c) => c.sku === (item.selectedSku || item.sku));
          unmet.push({
            itemId: item.id,
            sku: item.selectedSku || item.sku,
            brandName: doc?.brandName || item.rawText,
            saltKey: doc?.saltKey || '',
            composition: doc?.composition || '',
            requestedQty: item.requestedQty || 1,
            coldChain: Boolean(doc?.coldChain),
            schedule: doc?.schedule || 'OTC',
          });
        }
      }

      if (legA.length === 0 || legB.length === 0) continue;

      const coverage = legA.length + legB.length;
      const distA = a.distanceKm;
      const distHop = roadDistanceKm(a.pharmacy, b.pharmacy);
      const totalDist = Number((distA + distHop).toFixed(2));
      const etaMin =
        estimateTravelMinutes(distA, fulfillmentMode, isOvernight) +
        estimateTravelMinutes(distHop, fulfillmentMode, isOvernight) +
        4;

      const hasColdA = legA.some((x) => x.coldChain);
      const hasColdB = legB.some((x) => x.coldChain);

      const pA = computePricingBreakdown({
        lineItems: legA,
        pharmacy: a.pharmacy,
        fulfillmentMode,
        distanceKm: distA,
        contextMode,
        hasColdChain: hasColdA,
        isSplitSecondaryLeg: false,
        catalog,
      });
      const pB = computePricingBreakdown({
        lineItems: legB,
        pharmacy: b.pharmacy,
        fulfillmentMode,
        distanceKm: distHop,
        contextMode,
        hasColdChain: hasColdB,
        isSplitSecondaryLeg: true,
        catalog,
      });

      const combinedPricing = {
        medicinesMrpTotal: Number((pA.medicinesMrpTotal + pB.medicinesMrpTotal).toFixed(2)),
        medicinesBilledTotal: Number((pA.medicinesBilledTotal + pB.medicinesBilledTotal).toFixed(2)),
        discountSavings: Number((pA.discountSavings + pB.discountSavings).toFixed(2)),
        genericSavingsVsBranded: Number((pA.genericSavingsVsBranded + pB.genericSavingsVsBranded).toFixed(2)),
        deliveryFee: pA.deliveryFee + pB.deliveryFee,
        coldChainFee: pA.coldChainFee + pB.coldChainFee,
        convenienceFee: pA.convenienceFee + pB.convenienceFee,
        grandTotal: Number((pA.grandTotal + pB.grandTotal).toFixed(2)),
        mrpCompliant: true,
        disclosure:
          fulfillmentMode === 'pickup'
            ? 'Two nearby stops capped — ₹0 pickup fee. Base medicines capped at MRP.'
            : 'Split-leg delivery fees disclosed upfront. Second hop discounted.',
      };

      // Score: coverage heavily wins, then lower total cost, then shorter total travel
      const score = coverage * 1000 - combinedPricing.grandTotal * 1.15 - totalDist * 28;
      if (!bestSplit || score > bestSplit.score) {
        bestSplit = {
          score,
          id: `ROUTE-SPLIT-${a.pharmacy.id}-${b.pharmacy.id}`,
          strategy: 'split_two_shop',
          label:
            unmet.length === 0
              ? 'Capped 2-Shop Complete (Max Savings / Reach)'
              : 'Capped 2-Shop Partial + Waitlist',
          shopCount: 2,
          coverageCount: coverage,
          totalItems,
          coveragePct: Math.round((coverage / Math.max(1, totalItems)) * 100),
          unmetItems: unmet,
          totalDistanceKm: totalDist,
          estimatedMinutes: etaMin,
          coldChainSafe:
            (!hasColdA || a.pharmacy.hasColdChain) && (!hasColdB || b.pharmacy.hasColdChain),
          hasColdChain: hasColdA || hasColdB,
          fulfillmentMode,
          legs: [
            {
              pharmacyId: a.pharmacy.id,
              pharmacyName: a.pharmacy.name,
              pharmacyType: a.pharmacy.type,
              ward: a.pharmacy.ward,
              mapX: a.pharmacy.mapX,
              mapY: a.pharmacy.mapY,
              distanceKm: distA,
              etaMinutes: estimateTravelMinutes(distA, fulfillmentMode, isOvernight),
              hasColdChain: a.pharmacy.hasColdChain,
              coldChainTempC: a.pharmacy.coldChainTempC,
              items: legA,
              pricing: pA,
            },
            {
              pharmacyId: b.pharmacy.id,
              pharmacyName: b.pharmacy.name,
              pharmacyType: b.pharmacy.type,
              ward: b.pharmacy.ward,
              mapX: b.pharmacy.mapX,
              mapY: b.pharmacy.mapY,
              distanceKm: distHop,
              etaMinutes: estimateTravelMinutes(distHop, fulfillmentMode, isOvernight),
              hasColdChain: b.pharmacy.hasColdChain,
              coldChainTempC: b.pharmacy.coldChainTempC,
              items: legB,
              pricing: pB,
            },
          ],
          combinedPricing,
          tradeOffNote:
            unmet.length === 0
              ? `2 nearby stops (capped — never 3+), total ${totalDist} km, saves via salt/Jan Aushadhi pairing.`
              : `${unmet.length} rare item(s) unavailable locally — route directly to Waitlist / Morning-Open Queue.`,
        };
      }
    }
  }

  // Only include split route if no single shop completes 100% OR split saves meaningful money (>= ₹30)
  if (bestSplit) {
    const bestSingleCost = options[0]?.combinedPricing?.grandTotal ?? Infinity;
    if (
      options.length === 0 ||
      bestSplit.coverageCount > (options[0]?.coverageCount || 0) ||
      bestSplit.combinedPricing.grandTotal < bestSingleCost - 25
    ) {
      delete bestSplit.score;
      options.push(bestSplit);
    }
  }

  // 3) Fallback single partial shop if zero full single-shop and zero 2-shop coverage
  if (options.length === 0 && ranked.length > 0) {
    const top = ranked[0];
    const legItems = top.matchedItems.filter((m) => !m.partial).map(formatLegItem);
    const matchedIds = new Set(legItems.map((l) => l.itemId));
    const unmet = items
      .filter((it) => !matchedIds.has(it.id))
      .map((it) => {
        const doc = catalog.find((c) => c.sku === (it.selectedSku || it.sku));
        return {
          itemId: it.id,
          sku: it.selectedSku || it.sku,
          brandName: doc?.brandName || it.rawText,
          saltKey: doc?.saltKey || '',
          composition: doc?.composition || '',
          requestedQty: it.requestedQty || 1,
          coldChain: Boolean(doc?.coldChain),
          schedule: doc?.schedule || 'OTC',
        };
      });
    const hasCold = legItems.some((l) => l.coldChain);
    const pricing = computePricingBreakdown({
      lineItems: legItems,
      pharmacy: top.pharmacy,
      fulfillmentMode,
      distanceKm: top.distanceKm,
      contextMode,
      hasColdChain: hasCold,
      isSplitSecondaryLeg: false,
      catalog,
    });
    options.push({
      id: `ROUTE-PARTIAL-${top.pharmacy.id}`,
      strategy: 'partial_plus_waitlist',
      label: 'Best Available Partial + Waitlist',
      shopCount: 1,
      coverageCount: legItems.length,
      totalItems,
      coveragePct: Math.round((legItems.length / Math.max(1, totalItems)) * 100),
      unmetItems: unmet,
      totalDistanceKm: top.distanceKm,
      estimatedMinutes:
        fulfillmentMode === 'pickup' ? top.travelPickupMin : top.travelDeliveryMin,
      coldChainSafe: !hasCold || top.pharmacy.hasColdChain,
      hasColdChain: hasCold,
      fulfillmentMode,
      legs: [
        {
          pharmacyId: top.pharmacy.id,
          pharmacyName: top.pharmacy.name,
          pharmacyType: top.pharmacy.type,
          ward: top.pharmacy.ward,
          mapX: top.pharmacy.mapX,
          mapY: top.pharmacy.mapY,
          distanceKm: top.distanceKm,
          etaMinutes:
            fulfillmentMode === 'pickup' ? top.travelPickupMin : top.travelDeliveryMin,
          hasColdChain: top.pharmacy.hasColdChain,
          coldChainTempC: top.pharmacy.coldChainTempC,
          items: legItems,
          pricing,
        },
      ],
      combinedPricing: pricing,
      tradeOffNote: `${unmet.length} item(s) missing locally — add to Waitlist or Morning-Open Queue with one tap.`,
    });
  }

  return {
    fulfillmentMode,
    splitCapShops: 2,
    options,
  };
}

function formatLegItem(m) {
  return {
    itemId: m.itemId,
    sku: m.sku,
    qty: m.fulfilledQty,
    mrp: m.mrp,
    matchType: m.matchType,
    brandName: m.matchedDoc.brandName,
    composition: m.matchedDoc.composition,
    coldChain: m.matchedDoc.coldChain,
    schedule: m.matchedDoc.schedule,
    batch: m.batch,
    expiry: m.expiry,
  };
}
