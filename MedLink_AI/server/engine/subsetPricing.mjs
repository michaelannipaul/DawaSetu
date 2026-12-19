const CHRONIC_KEYWORDS = [
  'telmisartan',
  'metformin',
  'atorvastatin',
  'glimepiride',
  'amlodipine',
  'losartan',
];

export function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function isChronicMedicine(item) {
  const txt = `${item?.brand_name || item?.brandName || ''} ${item?.composition || ''} ${item?.salt_key || item?.saltKey || ''}`.toLowerCase();
  return CHRONIC_KEYWORDS.some((kw) => txt.includes(kw));
}

export function computeGenericMrp(brandedMrp) {
  const mrp = Math.max(0, Number(brandedMrp) || 0);
  return round2(Math.max(5.0, round2(mrp * 0.4)));
}

/**
 * Computes MRP-compliant pricing strictly following the P1-P5 node specification.
 * Never folds fees_inr (e.g. P4 late-night fee) into selling_price.
 */
export function computeNodePricing({ nodeId, mrp, bucket, item }) {
  const baseMrp = round2(mrp);
  if (nodeId === 'P1') {
    const genericMrp = computeGenericMrp(baseMrp);
    return {
      mrp_inr: genericMrp,
      discount_pct: 0,
      selling_price: genericMrp,
      fees_inr: 0,
      formula: 'selling_price = generic_mrp (max(5, 40% of branded))',
    };
  }
  if (nodeId === 'P2') {
    const isCommon = bucket === 'common_core';
    const disc = isCommon ? 5 : 0;
    const selling = isCommon ? round2(baseMrp * 0.95) : baseMrp;
    return {
      mrp_inr: baseMrp,
      discount_pct: disc,
      selling_price: selling,
      fees_inr: 0,
      formula: isCommon ? 'round(mrp * 0.95, 2)' : 'selling_price = mrp',
    };
  }
  if (nodeId === 'P3') {
    let disc = 10;
    if (bucket === 'p3_exclusive') {
      disc = isChronicMedicine(item) ? 12 : 8;
    }
    return {
      mrp_inr: baseMrp,
      discount_pct: disc,
      selling_price: round2(baseMrp * (1 - disc / 100)),
      fees_inr: 0,
      formula: `round(mrp * (1 - ${disc}/100), 2)`,
    };
  }
  if (nodeId === 'P4') {
    return {
      mrp_inr: baseMrp,
      discount_pct: 0,
      selling_price: baseMrp,
      fees_inr: 40,
      formula: 'selling_price = mrp (flat ₹40 fee returned separately in fees_inr)',
    };
  }
  if (nodeId === 'P5') {
    return {
      mrp_inr: baseMrp,
      discount_pct: 15,
      selling_price: round2(baseMrp * 0.85),
      fees_inr: 0,
      formula: 'round(mrp * 0.85, 2)',
    };
  }
  return {
    mrp_inr: baseMrp,
    discount_pct: 0,
    selling_price: baseMrp,
    fees_inr: 0,
    formula: 'selling_price = mrp',
  };
}
