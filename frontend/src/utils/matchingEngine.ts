import {
  DAY_RADIUS_KM,
  LATE_NIGHT_OPENING_FEE,
  MOCK_MEDICINES,
  NIGHT_RADIUS_KM,
} from '../data/mockPharmacies';
import type {
  CartItem,
  Coordinates,
  FulfillmentMode,
  MedicineItem,
  Pharmacy,
  PinStatus,
  PriceBreakdown,
  ShopMatchResult,
  SplitOrderPlan,
  TimeMode,
} from '../types/dawaSetu';

export function haversineKm(a: Coordinates, b: Coordinates): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c * 100) / 100;
}

export function getRadiusForMode(timeMode: TimeMode): number {
  return timeMode === 'night' ? NIGHT_RADIUS_KM : DAY_RADIUS_KM;
}

export function calculateDeliveryFee(distanceKm: number, fulfillmentMode: FulfillmentMode): number {
  if (fulfillmentMode === 'pickup') return 0;
  if (distanceKm <= 2.5) return 25;
  if (distanceKm <= 6) return 40;
  return 60;
}

export function computePriceBreakdown(
  items: CartItem[],
  discountPct: number,
  timeMode: TimeMode,
  fulfillmentMode: FulfillmentMode,
  distanceKm: number,
  riderCount: 1 | 2 = 1
): PriceBreakdown {
  const mrpTotal = items.reduce((sum, item) => sum + item.medicine.mrp * item.quantity, 0);

  // Night Mode Rule: Strictly billed at printed MRP (no discount, no MRP markup).
  // Late-night ₹35 fee is shown as a separate transparent line item.
  const effectiveDiscountPct = timeMode === 'night' ? 0 : discountPct;
  const discountAmount = Math.round((mrpTotal * effectiveDiscountPct) / 100);
  const lateNightOpeningFee = timeMode === 'night' && items.length > 0 ? LATE_NIGHT_OPENING_FEE : 0;

  const singleDelivery = calculateDeliveryFee(distanceKm, fulfillmentMode);
  const deliveryFee =
    fulfillmentMode === 'pickup'
      ? 0
      : riderCount === 2
        ? singleDelivery + 30 // Parallel second rider dispatch surcharge
        : singleDelivery;

  const finalPayable = Math.max(0, mrpTotal - discountAmount + lateNightOpeningFee + deliveryFee);

  return {
    mrpTotal,
    discountAmount,
    lateNightOpeningFee,
    deliveryFee,
    finalPayable,
  };
}

export function evaluatePharmacies(
  pharmacies: Pharmacy[],
  cart: CartItem[],
  userLocation: Coordinates,
  timeMode: TimeMode,
  fulfillmentMode: FulfillmentMode
): ShopMatchResult[] {
  const maxRadius = getRadiusForMode(timeMode);

  return pharmacies
    .map((pharmacy): ShopMatchResult => {
      const distanceKm = haversineKm(userLocation, { lat: pharmacy.lat, lng: pharmacy.lng });
      const isClosedForMode = timeMode === 'night' ? !pharmacy.isOpen24x7 : !pharmacy.isOpenDay;
      const withinRadius = distanceKm <= maxRadius;

      const matchedItems: CartItem[] = [];
      const missingItems: CartItem[] = [];

      let minAvailableQty = Infinity;
      let minExpiryMonths = Infinity;

      for (const cartItem of cart) {
        const entry = pharmacy.stock[cartItem.medicine.id];
        const availableQty = entry ? Math.max(0, entry.qty - entry.reservedQty) : 0;
        if (!isClosedForMode && availableQty >= cartItem.quantity) {
          matchedItems.push(cartItem);
          minAvailableQty = Math.min(minAvailableQty, availableQty);
          minExpiryMonths = Math.min(minExpiryMonths, entry.expiryMonthsLeft);
        } else {
          missingItems.push(cartItem);
        }
      }

      const totalCartCount = cart.length;
      const coverageCount = matchedItems.length;
      const coveragePct = totalCartCount > 0 ? Math.round((coverageCount / totalCartCount) * 100) : 0;

      let stockRiskLabel: ShopMatchResult['stockRiskLabel'] = 'Low Risk';
      let stockRiskScore = 95;

      if (isClosedForMode || coverageCount === 0) {
        stockRiskLabel = 'Unavailable';
        stockRiskScore = 10;
      } else if (minExpiryMonths <= 4) {
        stockRiskLabel = 'Near Expiry';
        stockRiskScore = 52;
      } else if (minAvailableQty <= 3) {
        stockRiskLabel = 'Low Stock';
        stockRiskScore = 64;
      }

      const coverageScore = coveragePct;
      const distanceScore = Math.max(5, Math.round(100 - (distanceKm / maxRadius) * 85));
      const discountScore =
        timeMode === 'night' ? 50 : Math.min(100, Math.round((pharmacy.discountPct / 15) * 100));
      const ratingScore = Math.round((pharmacy.rating / 5) * 100);

      const overallScore =
        isClosedForMode || !withinRadius
          ? 0
          : Math.round(
              coverageScore * 0.42 +
                distanceScore * 0.24 +
                ratingScore * 0.14 +
                stockRiskScore * 0.12 +
                discountScore * 0.08
            );

      let pinStatus: PinStatus = 'closed';
      if (isClosedForMode || !withinRadius) {
        pinStatus = 'closed';
      } else if (cart.length === 0) {
        pinStatus = pharmacy.isOpen24x7 ? 'overnight' : 'full';
      } else if (coverageCount === totalCartCount) {
        pinStatus = timeMode === 'night' && pharmacy.isOpen24x7 ? 'overnight' : 'full';
      } else if (coverageCount > 0) {
        pinStatus = 'partial';
      } else {
        pinStatus = timeMode === 'night' && pharmacy.isOpen24x7 ? 'overnight' : 'closed';
      }

      const pricing = computePriceBreakdown(
        matchedItems,
        pharmacy.discountPct,
        timeMode,
        fulfillmentMode,
        distanceKm,
        1
      );

      return {
        pharmacy,
        distanceKm,
        matchedItems,
        missingItems,
        coverageCount,
        totalCartCount,
        coveragePct,
        isClosedForMode: isClosedForMode || !withinRadius,
        stockRiskLabel,
        overallScore,
        scoreBreakdown: {
          coverage: coverageScore,
          distance: distanceScore,
          discount: discountScore,
          rating: ratingScore,
          stockRisk: stockRiskScore,
        },
        pricing,
        pinStatus,
      };
    })
    .sort((a, b) => b.overallScore - a.overallScore || a.distanceKm - b.distanceKm);
}

export function findBestSplitOrderPlans(
  rankedShops: ShopMatchResult[],
  cart: CartItem[],
  userLocation: Coordinates,
  riderLocation: Coordinates,
  timeMode: TimeMode,
  fulfillmentMode: FulfillmentMode
): SplitOrderPlan[] {
  if (cart.length < 2) return [];

  const eligible = rankedShops.filter((s) => !s.isClosedForMode && s.coverageCount > 0);
  const plans: SplitOrderPlan[] = [];

  for (let i = 0; i < eligible.length; i++) {
    for (let j = i + 1; j < eligible.length; j++) {
      const a = eligible[i];
      const b = eligible[j];

      // Skip pairs where one already has 100% (single shop is always preferred)
      if (a.coverageCount === cart.length || b.coverageCount === cart.length) continue;

      const aIds = new Set(a.matchedItems.map((m) => m.medicine.id));
      const bIds = new Set(b.matchedItems.map((m) => m.medicine.id));

      const unionIds = new Set([...aIds, ...bIds]);
      if (unionIds.size < cart.length) continue;

      // Partition cart items cleanly: prioritize Shop A for items it has, Shop B for the rest
      const shopAItems: CartItem[] = [];
      const shopBItems: CartItem[] = [];
      for (const item of cart) {
        if (aIds.has(item.medicine.id)) {
          shopAItems.push(item);
        } else if (bIds.has(item.medicine.id)) {
          shopBItems.push(item);
        }
      }

      if (shopAItems.length === 0 || shopBItems.length === 0) continue;

      const riderToA = haversineKm(riderLocation, { lat: a.pharmacy.lat, lng: a.pharmacy.lng });
      const aToB = haversineKm(
        { lat: a.pharmacy.lat, lng: a.pharmacy.lng },
        { lat: b.pharmacy.lat, lng: b.pharmacy.lng }
      );
      const bToUser = haversineKm({ lat: b.pharmacy.lat, lng: b.pharmacy.lng }, userLocation);

      const singleRiderDistanceKm = Math.round((riderToA + aToB + bToUser) * 100) / 100;
      const twoRiderDistanceKm = Math.round((a.distanceKm + b.distanceKm) * 100) / 100;

      // Weighted average discount for split order
      const weightedDiscount =
        timeMode === 'night'
          ? 0
          : Math.round(
              (a.pharmacy.discountPct * shopAItems.length +
                b.pharmacy.discountPct * shopBItems.length) /
                cart.length
            );

      const singleRiderPricing = computePriceBreakdown(
        cart,
        weightedDiscount,
        timeMode,
        fulfillmentMode,
        singleRiderDistanceKm,
        1
      );

      const twoRiderPricing = computePriceBreakdown(
        cart,
        weightedDiscount,
        timeMode,
        fulfillmentMode,
        twoRiderDistanceKm,
        2
      );

      // In Night Mode, 2 shops might each charge ₹35 if opened separately; keep ₹35 base + ₹20 second shutter
      if (timeMode === 'night') {
        singleRiderPricing.lateNightOpeningFee = LATE_NIGHT_OPENING_FEE + 20;
        singleRiderPricing.finalPayable += 20;
        twoRiderPricing.lateNightOpeningFee = LATE_NIGHT_OPENING_FEE * 2;
        twoRiderPricing.finalPayable += LATE_NIGHT_OPENING_FEE;
      }

      const combinedScore = Math.round(
        ((a.overallScore + b.overallScore) / 2) * 0.85 + Math.max(0, 20 - singleRiderDistanceKm)
      );

      plans.push({
        id: `${a.pharmacy.id}__${b.pharmacy.id}`,
        shopA: a,
        shopB: b,
        shopAItems,
        shopBItems,
        singleRiderDistanceKm,
        twoRiderDistanceKm,
        singleRiderPricing,
        twoRiderPricing,
        combinedScore,
      });
    }
  }

  return plans.sort((a, b) => a.singleRiderDistanceKm - b.singleRiderDistanceKm);
}

export function findChemicalAlternatives(medicine: MedicineItem): MedicineItem[] {
  if (!medicine.alternativeIds || medicine.alternativeIds.length === 0) {
    return MOCK_MEDICINES.filter(
      (m) =>
        m.id !== medicine.id &&
        m.isAvailable &&
        m.saltComposition.toLowerCase() === medicine.saltComposition.toLowerCase() &&
        m.dosageForm === medicine.dosageForm
    );
  }
  return MOCK_MEDICINES.filter((m) => medicine.alternativeIds?.includes(m.id) && m.isAvailable);
}
