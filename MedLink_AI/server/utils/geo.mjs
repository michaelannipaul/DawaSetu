/**
 * Geographic helpers tuned for Tier-2 / Tier-3 Indian localities.
 * Estimates straight-line distance via Haversine and realistic road factor.
 */

const EARTH_RADIUS_KM = 6371;

export function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

export function haversineKm(a, b) {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Local Indian town road multiplier (~1.28x over straight-line for mixed lanes/alleys).
 */
export function roadDistanceKm(a, b) {
  return Number((haversineKm(a, b) * 1.28).toFixed(2));
}

export function estimateTravelMinutes(distanceKm, mode = 'pickup', isOvernight = false) {
  if (mode === 'pickup') {
    // Walking under 1.1 km, e-rickshaw/two-wheeler beyond
    if (distanceKm <= 1.1) {
      return Math.max(4, Math.round((distanceKm / 4.2) * 60) + 2);
    }
    const speedKmh = isOvernight ? 24 : 18;
    return Math.max(7, Math.round((distanceKm / speedKmh) * 60) + 3);
  }
  // Rider delivery: pickup prep + ride
  const speedKmh = isOvernight ? 26 : 19;
  const prepMin = isOvernight ? 6 : 8;
  return Math.max(12, Math.round((distanceKm / speedKmh) * 60) + prepMin);
}

/**
 * Time-bounded hold TTL aligned with realistic local travel time (clamped 20–30 min).
 */
export function computeHoldTtlMinutes(distanceKm, mode = 'pickup') {
  const travel = estimateTravelMinutes(distanceKm, mode, false);
  const buffered = travel + 14;
  return Math.min(30, Math.max(20, buffered));
}
