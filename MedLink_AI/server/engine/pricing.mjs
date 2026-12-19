/**
 * Statutory MRP Integrity & Upfront Fee Transparency Engine.
 * Guarantees medicines can NEVER be priced above legal MRP — including overnight/emergency.
 */

export function validateMrpCeiling(quotedUnitPrice, statutoryMrp) {
  const quoted = Number(quotedUnitPrice);
  const mrp = Number(statutoryMrp);
  if (!Number.isFinite(quoted) || quoted < 0) {
    return { valid: false, reason: 'Invalid quoted price.', excess: 0, ceiling: mrp };
  }
  if (quoted > mrp + 0.001) {
    return {
      valid: false,
      reason: `MRP Integrity Violation: Quoted ₹${quoted.toFixed(2)} exceeds statutory MRP ceiling ₹${mrp.toFixed(2)}.`,
      excess: Number((quoted - mrp).toFixed(2)),
      ceiling: mrp,
      attempted: quoted,
    };
  }
  return { valid: true, reason: null, excess: 0, ceiling: mrp, quoted };
}

/**
 * Computes completely separated, honest upfront fee breakdown.
 */
export function computePricingBreakdown({
  lineItems,
  pharmacy,
  fulfillmentMode = 'pickup',
  distanceKm = 0.8,
  contextMode = 'day',
  hasColdChain = false,
  isSplitSecondaryLeg = false,
  catalog = [],
}) {
  let medicinesMrpTotal = 0;
  let medicinesBilledTotal = 0;
  let janAushadhiCount = 0;
  let brandedBaselineTotal = 0;

  for (const li of lineItems) {
    const skuDoc = catalog.find((c) => c.sku === li.sku);
    const qty = Number(li.qty || 1);
    const mrp = Number(skuDoc?.mrp ?? li.mrp ?? 0);
    const discountPct =
      skuDoc?.tier === 'jan_aushadhi'
        ? Math.min(pharmacy.avgDiscountPct || 0, 5)
        : pharmacy.avgDiscountPct || 0;
    const billedUnit = Math.min(mrp, Number((mrp * (1 - discountPct / 100)).toFixed(2)));

    medicinesMrpTotal += mrp * qty;
    medicinesBilledTotal += billedUnit * qty;

    if (skuDoc?.tier === 'jan_aushadhi') {
      janAushadhiCount++;
      // Find branded baseline for true savings callout
      const branded = catalog.find(
        (c) =>
          c.saltKey === skuDoc.saltKey &&
          c.releaseProfile === skuDoc.releaseProfile &&
          c.tier === 'branded'
      );
      brandedBaselineTotal += (branded ? branded.mrp : mrp) * qty;
    } else {
      brandedBaselineTotal += mrp * qty;
    }
  }

  const discountSavings = Number(Math.max(0, medicinesMrpTotal - medicinesBilledTotal).toFixed(2));
  const genericSavingsVsBranded = Number(
    Math.max(0, brandedBaselineTotal - medicinesMrpTotal).toFixed(2)
  );

  // Separated operational fees (zero hidden markup in medicine lines!)
  let deliveryFee = 0;
  if (fulfillmentMode === 'delivery') {
    const baseRiderFee = contextMode === 'overnight' ? 35 : contextMode === 'emergency' ? 40 : 20;
    const perKm = distanceKm > 1.5 ? (distanceKm - 1.5) * 7 : 0;
    deliveryFee = isSplitSecondaryLeg ? Math.round(12 + perKm * 0.6) : Math.round(baseRiderFee + perKm);
  } else if (fulfillmentMode === 'hub_escalation') {
    deliveryFee = 45;
  }

  const coldChainFee = hasColdChain ? (fulfillmentMode === 'pickup' ? 0 : 18) : 0;
  const convenienceFee =
    fulfillmentMode === 'pickup'
      ? 0
      : janAushadhiCount === lineItems.length && lineItems.length > 0
        ? 0
        : 5;

  const grandTotal = Number(
    (medicinesBilledTotal + deliveryFee + coldChainFee + convenienceFee).toFixed(2)
  );

  return {
    medicinesMrpTotal: Number(medicinesMrpTotal.toFixed(2)),
    medicinesBilledTotal: Number(medicinesBilledTotal.toFixed(2)),
    discountSavings,
    genericSavingsVsBranded,
    deliveryFee,
    coldChainFee,
    convenienceFee,
    grandTotal,
    mrpCompliant: true,
    disclosure:
      fulfillmentMode === 'pickup'
        ? '₹0 convenience & ₹0 pickup fee. Base medicines strictly capped at statutory MRP.'
        : 'Delivery & cold-chain packaging fees disclosed separately. No overnight MRP surge allowed.',
  };
}
