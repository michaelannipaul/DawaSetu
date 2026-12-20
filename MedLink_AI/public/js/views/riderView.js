import { icon } from '../icons.js';
import { buildOrderQrPayload, renderScannableQrSvg } from '../qrHelper.js';

let riderLeafletMap = null;

function getRiderJobs(state) {
  const user = state.authUser;
  const jobs = [...(state.deliveryJobs || [])].sort(
    (a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)
  );
  const myJobs = jobs.filter((j) => j.riderId === user?.id || !j.riderId);
  const activeJob =
    (state.selectedRiderJobId && myJobs.find((j) => j.id === state.selectedRiderJobId)) ||
    myJobs.find((j) => j.status !== 'DELIVERED') ||
    myJobs[0] ||
    null;
  return { myJobs, activeJob };
}

export function renderRiderView(state) {
  const user = state.authUser;
  const { myJobs, activeJob } = getRiderJobs(state);

  return `
    <div class="delivery-split-grid deliv-animate-in">
      <!-- LEFT: Rider Trip Queue & Pickup/Dropoff Controls -->
      <div style="display:flex;flex-direction:column;gap:14px;">
        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <h2 style="margin:0;font-size:16px;">${icon('bike', 16)} Rider Delivery Console</h2>
              <p style="margin:2px 0 0;font-size:12px;color:var(--muted);">
                ${user?.name || 'Rider'} · ${user?.vehicle || 'Delivery Partner'} · Live GPS Broadcast Active
              </p>
            </div>
            <button type="button" class="btn btn-xs" id="rider-use-gps">
              ${icon('mapPin', 13)} Update My GPS
            </button>
          </div>
        </section>

        ${
          !activeJob
            ? `<section class="card" style="text-align:center;padding:24px;">
                <p style="font-size:13px;color:var(--muted);margin:0 0 12px;">
                  No active delivery jobs assigned yet. Orders dispatched by patients appear here automatically.
                </p>
                <button type="button" class="btn btn-primary btn-sm" id="rider-create-sample">
                  Simulate Assigned Delivery Job
                </button>
              </section>`
            : `<section class="card" style="border:2px solid #0f766e;">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                  <span class="badge badge-ok">Job #${activeJob.id}</span>
                  <span class="badge badge-warn">${activeJob.status.replace('_', ' ')}</span>
                </div>

                <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px;">
                  <div style="padding:10px;border-radius:10px;background:#f0fdfa;border:1px solid #99f6e4;">
                    <div style="font-size:11px;font-weight:700;color:#0f766e;text-transform:uppercase;">1. Pick Up From Pharmacy</div>
                    <strong style="font-size:13.5px;">${activeJob.shopName}</strong>
                    <div style="font-size:12px;color:#475569;margin-top:2px;">${activeJob.shopAddress || 'Local Partner Pharmacy'}</div>
                    <div style="font-size:11.5px;color:#0f172a;margin-top:6px;">
                      <strong>Medicines:</strong> ${activeJob.itemsSummary}
                    </div>
                  </div>

                  <div style="padding:10px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;">
                    <div style="font-size:11px;font-weight:700;color:#b45309;text-transform:uppercase;">2. Deliver To Patient</div>
                    <strong style="font-size:13.5px;">${activeJob.patientName}</strong>
                    <div style="font-size:12px;color:#475569;margin-top:2px;">
                      Dropoff GPS: ${activeJob.patientLat.toFixed(4)}, ${activeJob.patientLng.toFixed(4)}
                    </div>
                    <div style="font-size:12px;font-weight:700;color:#0f766e;margin-top:4px;">
                      Collect / Prepaid Total: ₹${activeJob.totalPayable}
                    </div>
                  </div>

                  <div style="display:flex;align-items:center;gap:12px;padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
                    <div style="padding:6px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;flex-shrink:0;">
                      ${renderScannableQrSvg(
                        buildOrderQrPayload({
                          code: activeJob.id,
                          pharmacyName: activeJob.shopName,
                          pharmacyAddress: activeJob.shopAddress,
                          patientName: activeJob.patientName,
                          items: [{ brandName: activeJob.itemsSummary, qty: 1 }],
                          totalPayable: activeJob.totalPayable,
                          fulfillment: 'delivery',
                        }),
                        96,
                        activeJob.status === 'DELIVERED'
                      )}
                    </div>
                    <div style="font-size:11.5px;color:#475569;">
                      <strong style="color:#0f172a;display:block;">Rider Pickup &amp; Handoff QR</strong>
                      Contains Order ID, Pharmacy, Patient, Medicines &amp; ₹${activeJob.totalPayable} total. Show at pharmacy counter to collect.
                    </div>
                  </div>
                </div>

                <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;">
                  ${
                    activeJob.status !== 'DELIVERED'
                      ? `<button type="button" class="btn btn-sm" data-rider-step="${activeJob.id}">
                          Move Rider GPS Closer
                        </button>`
                      : ''
                  }
                  ${
                    activeJob.status === 'ASSIGNED'
                      ? `<button type="button" class="btn btn-primary btn-sm" data-rider-status="${activeJob.id}|PICKED_UP">
                          Confirm Picked Up from Shop
                        </button>`
                      : activeJob.status === 'PICKED_UP' || activeJob.status === 'IN_TRANSIT'
                        ? `<button type="button" class="btn btn-primary btn-sm" data-rider-status="${activeJob.id}|DELIVERED">
                            Mark Delivered ✓
                          </button>`
                        : `<span class="badge badge-ok">Delivered Successfully ✓</span>`
                  }
                </div>
              </section>`
        }

        ${
          myJobs.length > 0
            ? `<section class="card">
                <h3 style="margin:0 0 8px;font-size:13px;">Assigned Deliveries (${myJobs.length})</h3>
                <div style="display:flex;flex-direction:column;gap:6px;">
                  ${myJobs
                    .map(
                      (j) => `
                    <button type="button" data-select-rider-job="${j.id}" style="width:100%;text-align:left;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 10px;border:1.5px solid ${activeJob?.id === j.id ? '#0f766e' : 'var(--border)'};background:${activeJob?.id === j.id ? '#f0fdfa' : 'var(--bg-elevated)'};border-radius:10px;font-size:12px;">
                      <div style="min-width:0;">
                        <div style="font-weight:700;color:#0f172a;">#${j.id} · ${j.shopName} → ${j.patientName}</div>
                        <div style="font-size:11px;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${j.itemsSummary || 'Prescription order'} · ₹${j.totalPayable}</div>
                      </div>
                      <span class="badge ${j.status === 'DELIVERED' ? 'badge-ok' : 'badge-warn'}">${j.status.replace('_', ' ')}</span>
                    </button>`
                    )
                    .join('')}
                </div>
              </section>`
            : ''
        }
      </div>

      <!-- RIGHT: Live Rider Route Map -->
      <div class="delivery-map-sticky">
        <div id="rider-leaflet-map" class="delivery-map-canvas"></div>
        <div class="delivery-radius-pill">
          ${activeJob ? `Trip #${activeJob.id} · ${activeJob.status}` : 'Rider GPS Ready'}
        </div>
        <div class="delivery-map-legend">
          <span><span class="legend-dot" style="background:#0f172a;"></span>You (Rider GPS)</span>
          <span><span class="legend-dot" style="background:#0f766e;"></span>Pickup Shop</span>
          <span><span class="legend-dot" style="background:#2563eb;"></span>Patient Dropoff</span>
        </div>
      </div>
    </div>
  `;
}

export function mountRiderMap(state) {
  const container = document.getElementById('rider-leaflet-map');
  if (!container || typeof window.L === 'undefined') return;
  const L = window.L;

  if (riderLeafletMap) {
    riderLeafletMap.remove();
    riderLeafletMap = null;
  }

  const { activeJob } = getRiderJobs(state);
  const center = activeJob
    ? [activeJob.riderLat, activeJob.riderLng]
    : [state.delivery.userLocation.lat, state.delivery.userLocation.lng];

  riderLeafletMap = L.map(container, { scrollWheelZoom: true }).setView(center, 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(riderLeafletMap);

  if (!activeJob) return;

  const riderPos = [activeJob.riderLat, activeJob.riderLng];
  const shopPos = [activeJob.shopLat, activeJob.shopLng];
  const patientPos = [activeJob.patientLat, activeJob.patientLng];

  const riderIcon = L.divIcon({
    className: 'custom-rider-pin',
    html: `<div style="width:30px;height:30px;border-radius:9999px;background:#0f172a;border:3px solid #fff;color:#fff;font-weight:800;font-size:12px;display:grid;place-items:center;box-shadow:0 4px 10px rgba(0,0,0,.35);">R</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
  const shopIcon = L.divIcon({
    className: 'custom-shop-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0f766e;border:2.5px solid #fff;color:#fff;font-weight:800;font-size:13px;display:grid;place-items:center;box-shadow:0 3px 8px rgba(0,0,0,.3);">+</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
  const patientIcon = L.divIcon({
    className: 'custom-patient-pin',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.3);"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

  L.marker(riderPos, { icon: riderIcon }).addTo(riderLeafletMap).bindPopup(`<strong>Rider: ${activeJob.riderName}</strong>`);
  L.marker(shopPos, { icon: shopIcon }).addTo(riderLeafletMap).bindPopup(`<strong>Pickup: ${activeJob.shopName}</strong>`);
  L.marker(patientPos, { icon: patientIcon }).addTo(riderLeafletMap).bindPopup(`<strong>Dropoff: ${activeJob.patientName}</strong>`);

  L.polyline([riderPos, shopPos], { color: '#0f766e', weight: 4, dashArray: '6 6' }).addTo(riderLeafletMap);
  L.polyline([shopPos, patientPos], { color: '#2563eb', weight: 4 }).addTo(riderLeafletMap);

  const bounds = L.latLngBounds([riderPos, shopPos, patientPos]);
  riderLeafletMap.fitBounds(bounds, { padding: [45, 45] });
}
