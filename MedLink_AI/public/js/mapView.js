/**
 * Zero-CDN interactive SVG map of Durgapur (Benachity, City Centre, Bidhannagar,
 * Muchipara, Station Belt, A-Zone Hospital Rd).
 * Displays adaptive search radius rings, Jan Aushadhi Kendras, 24×7 hubs,
 * live reverse-ping pulses, and single/2-shop split route legs.
 */

export function renderLocalityMap({
  locality,
  pharmacies,
  contextMode = 'day',
  radiusKm = 2.8,
  activeRoute = null,
  pendingPingPharmacyIds = [],
  selectedPharmacyId = null,
}) {
  const anchorX = 41;
  const anchorY = 44;

  // Scale radius ring proportionally to actual user-selected radiusKm (1 km -> ~9, 2.8 km -> ~20, 5 km -> ~31, 8.5 km -> ~42, 12 km -> ~54)
  const clampedKm = Math.max(0.5, Math.min(14, Number(radiusKm || 2.8)));
  const radiusPct = Math.round(Math.min(55, Math.max(9, 6 + Math.sqrt(clampedKm) * 13.5)));
  const isDark = contextMode !== 'day';

  const roadColor = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,28,25,0.12)';
  const majorRoadColor = isDark ? 'rgba(148,163,184,0.3)' : 'rgba(15,28,25,0.22)';
  const wardLabelColor = isDark ? 'rgba(148,163,184,0.45)' : 'rgba(67,87,81,0.52)';
  const ringStroke = contextMode === 'emergency' ? '#fb7185' : contextMode === 'overnight' ? '#38bdf8' : '#0f5c52';

  const pendingSet = new Set(pendingPingPharmacyIds);

  // Build route leg SVG paths
  let routeLines = '';
  if (activeRoute && Array.isArray(activeRoute.legs)) {
    let prevX = anchorX;
    let prevY = anchorY;
    activeRoute.legs.forEach((leg, idx) => {
      const color = idx === 0 ? '#0f5c52' : '#d97706';
      const strokeCol = isDark && idx === 0 ? '#2dd4bf' : color;
      routeLines += `
        <line x1="${prevX}" y1="${prevY}" x2="${leg.mapX}" y2="${leg.mapY}"
              stroke="${strokeCol}" stroke-width="0.95" stroke-dasharray="2.1 1.3" stroke-linecap="round"/>
        <circle cx="${(prevX + leg.mapX) / 2}" cy="${(prevY + leg.mapY) / 2}" r="2.2" fill="${strokeCol}"/>
        <text x="${(prevX + leg.mapX) / 2}" y="${(prevY + leg.mapY) / 2 + 0.8}" text-anchor="middle"
              font-size="2.3" font-weight="800" fill="${isDark ? '#0b1220' : '#fff'}">${idx + 1}</text>
      `;
      prevX = leg.mapX;
      prevY = leg.mapY;
    });
  }

  // Pharmacy nodes
  const shopNodes = pharmacies
    .map((ph) => {
      const isJan = ph.type === 'jan_aushadhi';
      const is24 = ph.is24x7;
      const fill = is24 ? '#0284c7' : isJan ? '#d97706' : '#0f5c52';
      const dimmed = (contextMode !== 'day' && !ph.is24x7) || ph.openNow === false;
      const isSelected = selectedPharmacyId === ph.id;
      const inRoute = activeRoute?.legs?.some((l) => l.pharmacyId === ph.id);
      const isPinging = pendingSet.has(ph.id);

      const shortName = ph.name
        .replace('PMBJP Jan Aushadhi Kendra — ', 'JA ')
        .replace('Durgapur ', '')
        .replace(' Pharmacy (24×7)', ' 24×7')
        .replace(' Medical Hall', '')
        .replace(' Chemist & Druggist', '')
        .replace(' Regional Hub (24×7)', ' Hub')
        .replace(' Medical Store', '')
        .replace(' Care Chemists', '')
        .replace(' Janata Pharmacy', '');

      return `
        <g class="map-node" data-pharmacy-id="${ph.id}" style="cursor:pointer; opacity:${dimmed ? 0.3 : 1};">
          ${isPinging ? `<circle cx="${ph.mapX}" cy="${ph.mapY}" r="2" fill="none" stroke="#d97706" stroke-width="0.65" class="ping-pulse"/>` : ''}
          ${inRoute || isSelected ? `<circle cx="${ph.mapX}" cy="${ph.mapY}" r="3.9" fill="none" stroke="${isDark ? '#2dd4bf' : '#0f5c52'}" stroke-width="0.7"/>` : ''}
          <circle cx="${ph.mapX}" cy="${ph.mapY}" r="2.6" fill="${fill}" stroke="${isDark ? '#0b1220' : '#fff'}" stroke-width="0.65"/>
          ${ph.hasColdChain ? `<circle cx="${ph.mapX + 2.1}" cy="${ph.mapY - 1.9}" r="0.9" fill="#38bdf8" stroke="#fff" stroke-width="0.25"/>` : ''}
          <text x="${ph.mapX}" y="${ph.mapY + 5.2}" text-anchor="middle" font-size="2.35" font-weight="700"
                fill="${isDark ? '#e2e8f0' : '#102420'}">${shortName}</text>
        </g>
      `;
    })
    .join('');

  const wardLabels = (locality.wards || [])
    .map(
      (w) => `
      <text x="${w.x}" y="${w.y - 6}" text-anchor="middle" font-size="2.4" font-weight="600"
            letter-spacing="0.25" fill="${wardLabelColor}">${w.name.toUpperCase()}</text>`
    )
    .join('');

  return `
    <div class="map-box">
      <svg viewBox="0 0 100 92" role="img" aria-label="Durgapur local pharmacy discovery map">
        <!-- Subtle grid blocks -->
        <defs>
          <pattern id="townGrid" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 8 0 L 0 0 0 8" fill="none" stroke="${isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,28,25,0.04)'}" stroke-width="0.25"/>
          </pattern>
        </defs>
        <rect width="100" height="92" fill="url(#townGrid)"/>

        <!-- Realistic arterial roads (NH-19, Nachan Rd, City Centre Link, Hospital Rd) -->
        <path d="M 0 64 Q 30 58 60 62 T 100 54" fill="none" stroke="${majorRoadColor}" stroke-width="1.8"/>
        <path d="M 18 0 L 38 40 L 58 60 L 48 92" fill="none" stroke="${roadColor}" stroke-width="1.15"/>
        <path d="M 38 40 Q 56 36 74 44 L 96 66" fill="none" stroke="${roadColor}" stroke-width="1.15"/>
        <path d="M 4 28 Q 35 28 66 24 L 100 32" fill="none" stroke="${roadColor}" stroke-width="0.8"/>
        <path d="M 60 62 L 83 70 L 100 72" fill="none" stroke="${majorRoadColor}" stroke-width="1.1"/>

        <text x="8" y="61.5" font-size="2.0" fill="${wardLabelColor}" font-weight="600">NH-19 CORRIDOR</text>

        <!-- Adaptive search radius ring -->
        <circle cx="${anchorX}" cy="${anchorY}" r="${radiusPct}"
                fill="${ringStroke}" fill-opacity="0.06"
                stroke="${ringStroke}" stroke-width="0.45" stroke-dasharray="1.8 1.2"/>
        <text x="${anchorX}" y="${Math.max(4, anchorY - radiusPct - 1.4)}" text-anchor="middle"
              font-size="2.3" font-weight="700" fill="${ringStroke}">
          ${radiusKm} km ${contextMode === 'day' ? 'LOCAL BELT' : contextMode === 'overnight' ? 'OVERNIGHT 24×7 REACH' : 'EMERGENCY HUB REACH'}
        </text>

        ${wardLabels}
        ${routeLines}

        <!-- Patient home anchor -->
        <g>
          <circle cx="${anchorX}" cy="${anchorY}" r="3.4" fill="#ef4444" fill-opacity="0.22"/>
          <circle cx="${anchorX}" cy="${anchorY}" r="1.9" fill="#ef4444" stroke="#fff" stroke-width="0.6"/>
          <text x="${anchorX}" y="${anchorY - 3.6}" text-anchor="middle" font-size="2.2" font-weight="800"
                fill="${isDark ? '#fda4af' : '#991b1b'}">YOU</text>
        </g>

        ${shopNodes}
      </svg>
      <div class="map-legend">
        <span><i class="legend-dot" style="background:#ef4444"></i>Patient Anchor</span>
        <span><i class="legend-dot" style="background:#0f5c52"></i>Independent Chemist</span>
        <span><i class="legend-dot" style="background:#d97706"></i>Jan Aushadhi Kendra</span>
        <span><i class="legend-dot" style="background:#0284c7"></i>Verified 24×7 Hub</span>
        <span><i class="legend-dot" style="background:#38bdf8"></i>Cold-Chain (2–8°C)</span>
      </div>
    </div>
  `;
}
