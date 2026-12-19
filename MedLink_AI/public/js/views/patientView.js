import { icon } from '../icons.js';
import { renderLocalityMap } from '../mapView.js';
import { buildOrderQrPayload, renderScannableQrSvg } from '../qrHelper.js';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const RADIUS_OPTIONS = [1, 2, 3, 5, 8.5, 12];

export function renderPatientView(state) {
  if (state.patientStage === 'detail' && state.activeTicket && state.selectedPharmacyId) {
    return renderPharmacyDetailView(state);
  }
  if (state.patientStage === 'split' && state.activeTicket) {
    return renderSplitPlanView(state);
  }
  if (state.patientStage === 'results' && state.activeTicket) {
    return renderSimpleRecommendationsView(state);
  }
  return renderEntryView(state);
}

/* STEP 1: Clean 2-Option Start Screen */
function renderEntryView(state) {
  const catalog = state.data.catalog || [];
  const tickets = state.data.tickets || [];
  const rows = state.manualRows || [{ sku: 'CEF200-BR1', qty: 1 }];
  const selectedRadius = Number(state.searchRadiusKm || 3);

  return `
    <div class="entry-hero">
      <div class="entry-heading">
        <h1>Find medicines near you</h1>
        <p>Upload a prescription or enter medicines manually to get 5–6 simple nearby pharmacy recommendations with live stock, pricing, and 30-minute QR booking.</p>
      </div>

      <div class="entry-grid">
        <!-- Option 1: Upload Prescription -->
        <section class="entry-card">
          <div class="row-between">
            <div class="entry-card-icon">${icon('upload', 20)}</div>
            <span class="badge ${state.data.geminiVisionEnabled ? 'badge-success' : 'badge-neutral'}">${state.data.geminiVisionEnabled ? 'Gemini Vision Live' : 'Local OCR'}</span>
          </div>
          <div>
            <h2 style="font-size:18px;">Upload Prescription</h2>
            <p style="font-size:12.8px;color:var(--text-secondary);margin:4px 0 0;">
              Handwritten slips, faded thermal prints, phone photos, or PDFs.
            </p>
          </div>
          <form id="prescription-upload-form" class="upload-placeholder-box" style="gap:8px;">
            <input id="prescription-file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" style="max-width:100%;" />
            <div id="prescription-preview" style="width:100%;"></div>
            <button id="btn-upload-prescription" class="btn btn-primary" type="submit" style="margin-top:4px;" disabled>
              ${icon('upload', 13)} Extract Medicines
            </button>
            <div style="font-size:10.8px;color:var(--text-muted);text-align:center;">
              Maximum 10 MB · Review every extracted medicine before use
            </div>
          </form>
        </section>

        <!-- Option 2: Manual Medicine Entry -> Raises REAL Database Ticket -->
        <section class="entry-card featured">
          <div class="row-between">
            <div class="entry-card-icon" style="background:var(--primary);color:#fff;">${icon('send', 19)}</div>
            <span class="badge badge-success">Live Ticket Search</span>
          </div>
          <div>
            <h2 style="font-size:18px;">Enter Medicines Manually</h2>
            <p style="font-size:12.8px;color:var(--text-secondary);margin:4px 0 0;">
              Add medicines &amp; quantities, pick your search radius, and raise a live request.
            </p>
          </div>

          <form id="manual-ticket-form" class="stack" style="gap:12px;">
            <div>
              <div class="row-between" style="margin-bottom:6px;">
                <label class="field-label" style="margin:0;">Medicines &amp; Quantity</label>
                <button class="btn btn-xs" type="button" id="btn-add-med-row">+ Add Medicine</button>
              </div>
              <div class="stack" style="gap:8px;">
                ${rows
                  .map(
                    (row, idx) => `
                  <div class="med-row">
                    ${row.sku
                      ? `<select class="select" data-med-select="${idx}" required>
                          ${catalog
                            .map(
                              (c) =>
                                `<option value="${c.sku}" ${row.sku === c.sku ? 'selected' : ''}>${esc(c.brandName)} — ${esc(c.strength)}${c.tier === 'jan_aushadhi' ? ' [Jan Aushadhi]' : ''}${c.coldChain ? ' [2–8°C]' : ''}</option>`
                            )
                            .join('')}
                        </select>`
                      : `<input class="input" type="text" data-med-query="${idx}" value="${esc(row.query || '')}" aria-label="Extracted medicine" />`}
                    <input class="input mono" type="number" min="1" max="30" data-med-qty="${idx}" value="${row.qty || 1}" required />
                    <button class="btn btn-xs" type="button" data-remove-med="${idx}" ${rows.length === 1 ? 'disabled' : ''}>✕</button>
                  </div>`
                  )
                  .join('')}
              </div>
            </div>

            <div>
              <div class="row-between" style="margin-bottom:6px;">
                <label class="field-label" style="margin:0;">Search Radius</label>
                <span class="mono" style="font-size:12px;font-weight:700;color:var(--primary);">${selectedRadius} km</span>
              </div>
              <div class="radius-chips">
                ${RADIUS_OPTIONS.map(
                  (km) =>
                    `<button type="button" class="radius-chip ${selectedRadius === km ? 'active' : ''}" data-radius-chip="${km}">${km} km</button>`
                ).join('')}
              </div>
            </div>

            <div class="grid-2" style="gap:10px;">
              <div>
                <label class="field-label">Your Name</label>
                <input class="input" id="manual-patient-name" placeholder="e.g. Soham" value="${esc(state.patientName || '')}" />
              </div>
              <div>
                <label class="field-label">Preference</label>
                <select class="select" id="manual-fulfill-select">
                  <option value="pickup" ${state.fulfillmentMode === 'pickup' ? 'selected' : ''}>Pickup + QR Lock (₹0)</option>
                  <option value="delivery" ${state.fulfillmentMode === 'delivery' ? 'selected' : ''}>Local Delivery</option>
                </select>
              </div>
            </div>

            <label class="row" style="font-size:12px;color:var(--text-secondary);cursor:pointer;">
              <input type="checkbox" id="chk-manual-salt" ${state.allowSaltEquivalent ? 'checked' : ''} />
              Include exact salt / Jan Aushadhi cheaper equivalents
            </label>

            <button class="btn btn-primary" type="submit" style="padding:11px 16px;font-size:14px;">
              ${icon('send', 14)} Search &amp; Raise Ticket
            </button>
          </form>
        </section>
      </div>

      ${
        state.activePrescription
          ? `
        <section class="card" style="border-color:var(--primary);">
          <div class="card-header">
            <h3 class="card-title">${icon('shield', 15)} Prescription Review Required</h3>
            <span class="badge ${state.activePrescription.engine === 'gemini-vision' ? 'badge-success' : 'badge-warning'}">${esc(state.activePrescription.engine)}</span>
          </div>
          <div class="card-body stack" style="gap:10px;">
            ${state.activePrescription.uploadedDataUrl && state.activePrescription.docType !== 'pdf'
              ? `<img src="${esc(state.activePrescription.uploadedDataUrl)}" alt="Uploaded prescription" style="width:100%;max-height:280px;object-fit:contain;border-radius:10px;background:var(--bg-subtle);" />`
              : `<div style="font-size:12px;color:var(--text-secondary);">Document: ${esc(state.activePrescription.title)}</div>`}
            ${state.activePrescription.items.map((item) => {
              const catalogItem = catalog.find((c) => c.sku === item.sku);
              return `
                <div style="display:grid;grid-template-columns:minmax(0,1fr) 90px;gap:10px;padding:10px;border:1px solid var(--border);border-radius:10px;">
                  <div>
                    <strong>${esc(catalogItem?.brandName || item.rawText)}</strong>
                    <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${esc(item.rawText)}</div>
                    ${item.flagReason ? `<div style="font-size:11.5px;color:#a15c00;margin-top:4px;">${esc(item.flagReason)}</div>` : ''}
                    <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Confidence ${Math.round(Number(item.confidence || 0) * 100)}%</div>
                  </div>
                  <div class="stack" style="gap:6px;">
                    <div style="font-size:11px;color:var(--text-muted);padding-top:2px;">OCR line</div>
                    <label style="font-size:11px;">
                      Quantity
                      <input class="input" type="number" min="1" max="30" data-prescription-qty="${esc(item.id)}" value="${Number(item.requestedQty || 1)}" />
                    </label>
                  </div>
                </div>`;
            }).join('')}
            <button class="btn btn-primary" type="button" id="btn-continue-prescription">Continue with reviewed medicines</button>
            <div style="font-size:10.8px;color:var(--text-muted);">AI extraction can be wrong. Review the original slip and confirm medicines, strength, dosage form, quantity, and schedule restrictions.</div>
          </div>
        </section>`
          : ''
      }

      ${
        tickets.length > 0
          ? `
        <section class="card">
          <div class="card-header">
            <h3 class="card-title">${icon('clock', 15)} Your Recent Tickets (${tickets.length})</h3>
          </div>
          <div class="card-body stack" style="gap:8px;">
            ${tickets
              .slice(0, 5)
              .map((t) => {
                const replyCount = Object.keys(t.pharmacyReplies || {}).length;
                return `
              <div class="row-between" style="padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--bg-subtle);">
                <div>
                  <div class="row">
                    <strong class="mono">${esc(t.id)}</strong>
                    <span class="badge ${t.status === 'responded' ? 'badge-success' : 'badge-warning'}">${esc(t.status)}</span>
                    <span class="badge badge-neutral">${t.radiusKm} km</span>
                    <span style="font-size:11.4px;color:var(--text-muted);">${replyCount}/${(t.notifiedPharmacyIds || []).length} replied</span>
                  </div>
                  <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">
                    ${t.items.map((i) => `${i.requestedQty}× ${esc(i.brandName)}`).join(' · ')}
                  </div>
                </div>
                <button class="btn btn-sm btn-primary" data-open-ticket="${t.id}">View Shops →</button>
              </div>`;
              })
              .join('')}
          </div>
        </section>`
          : ''
      }
    </div>
  `;
}

/* STEP 2 */

/* STEP 2: Calm, Simple 5–6 Pharmacy Recommendations (NO map here!) */
function renderSimpleRecommendationsView(state) {
  const ticket = state.activeTicket;
  const discover = state.discover;
  const allRanked = discover?.ranking?.ranked || [];
  const topRecs = allRanked.slice(0, 6);
  const w = discover?.ranking?.config?.weights || {
    w1_coverage: 0.5,
    w2_distance: 0.2,
    w3_discount: 0.16,
    w4_rating: 0.24,
    w5_stockRisk: 0.18,
  };
  const radiusKm = Number(state.searchRadiusKm || ticket.radiusKm || 3);
  const replyMap = ticket.pharmacyReplies || {};
  const splitOption = (discover?.routing?.options || []).find((o) => o.shopCount === 2);

  return `
    <div class="recs-wrap">
      <!-- Compact Search Summary -->
      <div class="ticket-bar">
        <div class="stack" style="gap:3px;">
          <div class="row">
            <strong class="mono" style="font-size:14.5px;">${esc(ticket.id)}</strong>
            <span class="badge badge-success">${topRecs.length} recommended</span>
            <span class="badge badge-primary">${radiusKm} km</span>
          </div>
          <div style="font-size:12.4px;color:var(--text-secondary);">
            ${ticket.items.map((i) => `${i.requestedQty}× <strong>${esc(i.brandName || i.rawText)}</strong>`).join(' · ')}
          </div>
        </div>
        <div class="row">
          <div class="radius-chips">
            ${RADIUS_OPTIONS.map(
              (km) =>
                `<button type="button" class="radius-chip ${radiusKm === km ? 'active' : ''}" data-live-radius="${km}">${km} km</button>`
            ).join('')}
          </div>
          <button class="btn btn-sm" id="btn-back-entry">← New Search</button>
        </div>
      </div>

      <!-- Simple Formula Ribbon -->
      <div class="formula-ribbon">
        <span class="mono" style="font-size:11.6px;">
          <strong>Score(S)</strong> = ${w.w1_coverage}·Coverage − ${w.w2_distance}·Distance + ${w.w3_discount}·Discount + ${w.w4_rating}·Rating − ${w.w5_stockRisk}·StockRisk
        </span>
        <label class="row" style="font-size:11.6px;cursor:pointer;">
          <input type="checkbox" id="chk-salt-eq" ${state.allowSaltEquivalent ? 'checked' : ''} />
          Include Jan Aushadhi / exact salt alts
        </label>
      </div>

      <!-- 5–6 Clean Recommendation Cards -->
      ${
        topRecs.length === 0
          ? `<div class="card"><div class="empty-state">No open pharmacies within ${radiusKm} km right now. Try clicking a larger radius chip above (like <strong>5 km</strong> or <strong>8.5 km</strong>).</div></div>`
          : topRecs
              .map((r, idx) => {
                const ph = r.pharmacy;
                const tReply = replyMap[ph.id];
                const full = r.coverageCount === r.totalItems;
                return `
              <article class="rec-card ${idx === 0 ? 'top-pick' : ''}" data-pick-pharmacy="${ph.id}">
                <div class="row-between">
                  <div class="row" style="gap:9px;">
                    <span class="badge ${idx === 0 ? 'badge-primary' : 'badge-neutral'} mono" style="font-size:12px;padding:3px 9px;">#${idx + 1}</span>
                    <div>
                      <div class="row" style="gap:6px;">
                        <strong style="font-size:15.5px;">${esc(ph.name)}</strong>
                        ${ph.type === 'jan_aushadhi' ? `<span class="badge badge-accent">Jan Aushadhi</span>` : ''}
                        ${ph.is24x7 ? `<span class="badge badge-cold">24×7</span>` : ''}
                        ${ph.hasColdChain ? `<span class="badge badge-cold">2–8°C</span>` : ''}
                        ${tReply ? `<span class="badge ${tReply.status === 'confirmed' ? 'badge-success' : 'badge-warning'}">Replied: ${esc(tReply.status)}</span>` : ''}
                      </div>
                      <div style="font-size:12px;color:var(--text-muted);">${esc(ph.ward)} · ${esc(ph.hours)}</div>
                    </div>
                  </div>
                  <div class="row">
                    <div style="text-align:right;">
                      <div style="font-size:10px;color:var(--text-muted);text-transform:uppercase;font-weight:700;">Score</div>
                      <div class="score-pill">${r.score}</div>
                    </div>
                  </div>
                </div>

                <!-- Essential info at a glance -->
                <div class="rec-meta-row">
                  <span class="rec-stat"><strong>${r.distanceKm} km</strong> <small>(~${r.travelPickupMin} min)</small></span>
                  <span class="rec-stat" style="color:${full ? 'var(--success)' : 'var(--warning)'};"><strong>${r.coverageCount}/${r.totalItems} in stock</strong></span>
                  <span class="rec-stat">Est. <strong>₹${r.estBilledTotal.toFixed(2)}</strong>${ph.avgDiscountPct > 0 ? ` <small style="color:var(--success);">(${ph.avgDiscountPct}% off)</small>` : ''}</span>
                  <span class="rec-stat">★ <strong>${ph.customerRating}</strong> <small>(${ph.reviewCount})</small></span>
                  ${r.lowStockFlags > 0 ? `<span class="badge badge-warning">Low stock risk</span>` : ''}
                  ${r.nearExpiryFlags > 0 ? `<span class="badge badge-danger">Near-expiry</span>` : ''}
                </div>

                <!-- Available stock pills + single clear action -->
                <div class="row-between">
                  <div class="rec-stock-line">
                    ${r.matchedItems
                      .map(
                        (m) =>
                          `<span class="stock-pill ${m.lowStockRisk ? 'low' : 'ok'}">${esc(m.matchedDoc.brandName)}: <strong>${m.availableQty} left</strong>${m.matchType !== 'exact' ? ' · salt alt' : ''}</span>`
                      )
                      .join('')}
                    ${r.missingItems
                      .map((ms) => {
                        const d = state.data.catalog.find((c) => c.sku === ms.sku);
                        return `<span class="stock-pill">Missing: ${esc(d?.brandName || ms.sku)}</span>`;
                      })
                      .join('')}
                  </div>
                  <button class="btn btn-sm btn-primary" type="button" data-pick-pharmacy="${ph.id}">
                    Select &amp; See Map →
                  </button>
                </div>
              </article>`;
              })
              .join('')
      }

      <!-- Calm Split-Store Option ONLY when useful -->
      ${
        splitOption
          ? `
        <div class="row-between" style="background:var(--accent-soft);border:1px solid color-mix(in srgb,var(--accent) 35%,transparent);border-radius:12px;padding:12px 16px;">
          <div style="font-size:12.6px;color:var(--warning);">
            <strong>Need 100% coverage / max savings?</strong> Split across <strong>2 nearby shops</strong> (${splitOption.totalDistanceKm} km total · ₹${splitOption.combinedPricing.grandTotal.toFixed(2)}).
          </div>
          <button class="btn btn-sm btn-warning" id="btn-open-split">View 2-Shop Plan →</button>
        </div>`
          : ''
      }
    </div>
  `;
}

/* STEP 3: Selected Pharmacy Detail — MAP APPEARS ONLY HERE + QR 30-Min Lock */
function renderPharmacyDetailView(state) {
  const ticket = state.activeTicket;
  const discover = state.discover;
  const rec = (discover?.ranking?.ranked || []).find((r) => r.pharmacy.id === state.selectedPharmacyId);
  if (!rec) {
    return `<div class="recs-wrap"><div class="card"><div class="empty-state">Pharmacy is outside the current radius.<br/><button class="btn btn-sm btn-primary" id="btn-back-recs" style="margin-top:10px;">← Back to recommendations</button></div></div></div>`;
  }

  const ph = rec.pharmacy;
  const radiusKm = Number(state.searchRadiusKm || ticket.radiusKm || 3);
  const tReply = ticket.pharmacyReplies?.[ph.id];
  const terms = rec.formula?.terms || {};
  const weights = rec.formula?.weights || {};

  // Build single-leg route strictly to highlight YOU -> selected pharmacy on the map
  const mapRoute = {
    legs: [{ pharmacyId: ph.id, mapX: ph.mapX, mapY: ph.mapY }],
  };

  // Compute transparent fee breakdown for this pharmacy
  const deliveryFee = state.fulfillmentMode === 'delivery' ? Math.round((state.data.meta.contextMode === 'overnight' ? 35 : 20) + Math.max(0, rec.distanceKm - 1.5) * 7) : 0;
  const hasCold = rec.matchedItems.some((m) => m.matchedDoc?.coldChain);
  const coldFee = hasCold && state.fulfillmentMode === 'delivery' ? 18 : 0;
  const lateNightFee = state.data.meta.contextMode !== 'day' ? 15 : 0;
  const grandTotal = Number((rec.estBilledTotal + deliveryFee + coldFee + lateNightFee).toFixed(2));

  // Latest active hold for this pharmacy (if user just locked QR!)
  const activeHold = (state.data.holds || []).find(
    (h) => h.status === 'active' && h.pharmacyId === ph.id
  );

  return `
    <div class="detail-wrap">
      <div class="row-between">
        <button class="btn btn-sm" id="btn-back-recs">← Back to recommendations</button>
        <div class="row">
          <button class="btn btn-xs ${state.fulfillmentMode === 'pickup' ? 'btn-primary' : ''}" data-fulfill-mode="pickup">Pickup + QR (₹0)</button>
          <button class="btn btn-xs ${state.fulfillmentMode === 'delivery' ? 'btn-primary' : ''}" data-fulfill-mode="delivery">Local Delivery</button>
        </div>
      </div>

      <!-- Pharmacy Header Card -->
      <section class="card">
        <div class="card-body row-between">
          <div>
            <div class="row">
              <h2 style="font-size:20px;">${esc(ph.name)}</h2>
              ${ph.type === 'jan_aushadhi' ? `<span class="badge badge-accent">Jan Aushadhi Kendra</span>` : ''}
              ${ph.is24x7 ? `<span class="badge badge-cold">24×7 Verified</span>` : ''}
              ${ph.hasColdChain ? `<span class="badge badge-cold">Cold-Chain ${ph.coldChainTempC}°C</span>` : ''}
            </div>
            <div style="font-size:12.6px;color:var(--text-secondary);margin-top:4px;">
              ${esc(ph.address)} · ${esc(ph.phone || '')} · <strong>${esc(ph.hours)}</strong> · Lic <span class="mono">${esc(ph.licenseNo)}</span>
            </div>
            ${tReply ? `<div style="margin-top:6px;"><span class="badge badge-success">Shop replied: ${esc(tReply.status)} (${tReply.latencySec}s)</span> ${tReply.note ? `<span style="font-size:12px;color:var(--primary);margin-left:6px;">"${esc(tReply.note)}"</span>` : ''}</div>` : ''}
          </div>
          <div style="text-align:right;">
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Composite Score</div>
            <div class="score-pill" style="font-size:22px;padding:6px 14px;">${rec.score}</div>
          </div>
        </div>
      </section>

      <div class="grid-2" style="align-items:start;">
        <!-- LEFT: Map (ONLY shown after selecting a pharmacy!) + Formula Breakdown -->
        <div class="stack">
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">${icon('mapPin', 15)} Route to Pharmacy · ${rec.distanceKm} km (~${rec.travelPickupMin} min)</h3>
                <div class="card-sub">Search radius: ${radiusKm} km · OpenStreetMap Live GPS</div>
              </div>
              <button type="button" class="btn btn-xs btn-primary" id="patient-detail-use-gps">
                ${icon('mapPin', 12)} Use Live GPS
              </button>
            </div>
            <div class="card-body">
              <div id="patient-detail-leaflet-map" style="height:320px;width:100%;border-radius:12px;border:1px solid var(--border);z-index:1;"></div>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Score Breakdown</h3>
                <div class="card-sub mono" style="font-size:10.8px;">Score(S) = w₁·Coverage − w₂·Distance + w₃·Discount + w₄·Rating − w₅·StockRisk</div>
              </div>
            </div>
            <div class="card-body formula-table">
              <div class="formula-row pos"><span>+ w₁·Coverage (${weights.w1_coverage} × ${terms.coverage?.raw ?? 0})</span><strong class="mono">+${terms.coverage?.weighted ?? 0}</strong></div>
              <div class="formula-row neg"><span>− w₂·Distance (${weights.w2_distance} × ${terms.distance?.raw ?? 0})</span><strong class="mono">−${terms.distance?.weighted ?? 0}</strong></div>
              <div class="formula-row pos"><span>+ w₃·Discount (${weights.w3_discount} × ${terms.discount?.raw ?? 0})</span><strong class="mono">+${terms.discount?.weighted ?? 0}</strong></div>
              <div class="formula-row pos"><span>+ w₄·Rating &amp; Reliability (${weights.w4_rating} × ${terms.rating?.raw ?? 0})</span><strong class="mono">+${terms.rating?.weighted ?? 0}</strong></div>
              <div class="formula-row neg"><span>− w₅·StockRisk (${weights.w5_stockRisk} × ${terms.stockRisk?.raw ?? 0})</span><strong class="mono">−${terms.stockRisk?.weighted ?? 0}</strong></div>
              <div class="formula-row total"><span>Final Score (clamped 0–100)</span><span class="mono">${rec.score}</span></div>
            </div>
          </section>
        </div>

        <!-- RIGHT: Stock, Price, Salt Switch & 30-Min QR Lock -->
        <div class="stack">
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">${icon('rx', 15)} Available Stock &amp; Pricing</h3>
                <div class="card-sub">Live batch &amp; expiry verified from pharmacy database</div>
              </div>
              <span class="badge badge-success">MRP Compliant</span>
            </div>
            <div class="card-body stack" style="gap:10px;">
              ${rec.matchedItems
                .map(
                  (m) => `
                <div style="border:1px solid var(--border);border-radius:10px;padding:10px 12px;background:var(--bg-subtle);">
                  <div class="row-between">
                    <strong>${esc(m.matchedDoc.brandName)}</strong>
                    <span class="mono" style="font-weight:700;">₹${Number(m.mrp).toFixed(2)}</span>
                  </div>
                  <div style="font-size:11.6px;color:var(--text-secondary);margin-top:2px;">
                    ${m.fulfilledQty} req · <strong>${m.availableQty} available</strong> · Batch <span class="mono">${esc(m.batch)}</span> · Exp <span class="mono">${esc(m.expiry)}</span>
                    ${m.matchType !== 'exact' ? `<span class="badge badge-accent" style="margin-left:4px;">Salt Equivalent</span>` : ''}
                  </div>
                </div>`
                )
                .join('')}

              ${rec.missingItems
                .map((ms) => {
                  const d = state.data.catalog.find((c) => c.sku === ms.sku);
                  return `
                <div class="row-between" style="border:1px dashed var(--warning);border-radius:10px;padding:9px 12px;background:var(--warning-soft);">
                  <span style="font-size:12px;color:var(--warning);">Missing here: <strong>${esc(d?.brandName || ms.sku)}</strong></span>
                  <div class="row">
                    <button class="btn btn-xs btn-warning" data-waitlist-sku="${ms.sku}:waitlist">+ Waitlist</button>
                    <button class="btn btn-xs" data-waitlist-sku="${ms.sku}:morning_open">+ Morning Queue</button>
                  </div>
                </div>`;
                })
                .join('')}

              <div class="price-breakdown">
                <div class="price-row"><span>Base medicines (MRP total)</span><span class="mono">₹${rec.estMrpTotal.toFixed(2)}</span></div>
                ${rec.estMrpTotal > rec.estBilledTotal ? `<div class="price-row" style="color:var(--success);"><span>Discount savings</span><span class="mono">-₹${(rec.estMrpTotal - rec.estBilledTotal).toFixed(2)}</span></div>` : ''}
                ${deliveryFee > 0 ? `<div class="price-row"><span>Delivery fee</span><span class="mono">₹${deliveryFee.toFixed(2)}</span></div>` : ''}
                ${coldFee > 0 ? `<div class="price-row"><span>Cold-chain pack (2–8°C)</span><span class="mono">₹${coldFee.toFixed(2)}</span></div>` : ''}
                ${lateNightFee > 0 ? `<div class="price-row"><span>Late-night opening fee (separate from MRP)</span><span class="mono">₹${lateNightFee.toFixed(2)}</span></div>` : ''}
                <div class="price-row total"><span>Total Payable</span><span class="mono">₹${grandTotal.toFixed(2)}</span></div>
              </div>

              ${
                activeHold
                  ? (() => {
                      const linkedJob = (state.deliveryJobs || []).find(
                        (j) => j.holdCode === activeHold.code || j.id === activeHold.code
                      );
                      return `
                <div class="qr-pass">
                  <div class="qr-box">${renderScannableQrSvg(
                    buildOrderQrPayload({
                      code: activeHold.code,
                      pharmacyName: ph.name,
                      pharmacyAddress: ph.address,
                      patientName: state.authUser?.name || state.patientName || 'Patient',
                      items: rec.matchedItems.map((m) => ({
                        brandName: m.matchedDoc?.brandName || m.sku,
                        qty: m.fulfilledQty || 1,
                        batch: m.batch,
                      })),
                      totalPayable: grandTotal,
                      expiresAt: activeHold.expiresAt,
                      fulfillment: linkedJob ? 'delivery' : state.fulfillmentMode,
                    }),
                    118
                  )}</div>
                  <div class="stack" style="gap:4px;flex:1;">
                    <span class="badge badge-success" style="width:fit-content;">30-Min QR Soft-Lock Active</span>
                    <strong class="mono" style="font-size:20px;">${esc(activeHold.code)}</strong>
                    <div style="font-size:12px;color:var(--text-secondary);">Scannable QR with all order, shop, batch &amp; ₹${grandTotal.toFixed(2)} details for counter/rider.</div>
                    <span class="timer-pill" data-expires="${activeHold.expiresAt}" style="width:fit-content;">--:--</span>
                  </div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
                  <button type="button" class="btn btn-xs" data-copy-qr="${encodeURIComponent(
                    buildOrderQrPayload({
                      code: activeHold.code,
                      pharmacyName: ph.name,
                      pharmacyAddress: ph.address,
                      patientName: state.authUser?.name || state.patientName || 'Patient',
                      items: rec.matchedItems.map((m) => ({
                        brandName: m.matchedDoc?.brandName || m.sku,
                        qty: m.fulfilledQty || 1,
                        batch: m.batch,
                      })),
                      totalPayable: grandTotal,
                      expiresAt: activeHold.expiresAt,
                      fulfillment: linkedJob ? 'delivery' : state.fulfillmentMode,
                    })
                  )}">Copy QR Details</button>
                  <a class="btn btn-xs" href="https://wa.me/?text=${encodeURIComponent(
                    buildOrderQrPayload({
                      code: activeHold.code,
                      pharmacyName: ph.name,
                      pharmacyAddress: ph.address,
                      patientName: state.authUser?.name || state.patientName || 'Patient',
                      items: rec.matchedItems.map((m) => ({
                        brandName: m.matchedDoc?.brandName || m.sku,
                        qty: m.fulfilledQty || 1,
                        batch: m.batch,
                      })),
                      totalPayable: grandTotal,
                      expiresAt: activeHold.expiresAt,
                      fulfillment: linkedJob ? 'delivery' : state.fulfillmentMode,
                    })
                  )}" target="_blank" rel="noreferrer">Send via WhatsApp</a>
                </div>
                ${
                  linkedJob
                    ? `<div style="margin-top:8px;padding:9px 12px;border-radius:10px;background:#f0fdfa;border:1px solid #99f6e4;font-size:12px;color:#0f766e;">
                        <strong>Bike Rider Assigned:</strong> ${esc(linkedJob.riderName)} (${esc(linkedJob.riderPhone)}) · Status: <strong>${esc(linkedJob.status)}</strong> · QR sent to Rider Map
                      </div>`
                    : `<button class="btn btn-sm" style="margin-top:8px;width:100%;" id="btn-dispatch-hold-rider">
                        ${icon('bike', 14)} Dispatch Bike Rider with this QR
                      </button>`
                }`;
                    })()
                  : `
                <button class="btn btn-primary" style="padding:11px;font-size:14px;" id="btn-lock-selected-shop" ${rec.matchedItems.length === 0 ? 'disabled' : ''}>
                  ${icon('lock', 15)} Lock 30-Minute QR Reservation
                </button>`
              }
            </div>
          </section>
        </div>
      </div>
    </div>
  `;
}

/* STEP 4 */

/* Split-Store 2-Shop Plan View (only shown when user clicks "View 2-Shop Plan") */
function renderSplitPlanView(state) {
  const discover = state.discover;
  const splitOption = (discover?.routing?.options || []).find((o) => o.shopCount === 2);
  if (!splitOption) {
    return `<div class="recs-wrap"><button class="btn btn-sm" id="btn-back-recs">← Back</button><div class="empty-state">No split plan needed right now.</div></div>`;
  }
  const cp = splitOption.combinedPricing;

  return `
    <div class="detail-wrap">
      <div class="row-between">
        <button class="btn btn-sm" id="btn-back-recs">← Back to recommendations</button>
        <span class="badge badge-accent">Capped 2-Shop Split · ${splitOption.totalDistanceKm} km total</span>
      </div>
      <div class="grid-2" style="align-items:start;">
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">${icon('mapPin', 15)} Combined 2-Shop Route (Live GPS)</h3>
              <div class="card-sub">OpenStreetMap · Stop 1 → Stop 2</div>
            </div>
            <button type="button" class="btn btn-xs btn-primary" id="patient-split-use-gps">
              ${icon('mapPin', 12)} Use Live GPS
            </button>
          </div>
          <div class="card-body">
            <div id="patient-split-leaflet-map" style="height:340px;width:100%;border-radius:12px;border:1px solid var(--border);z-index:1;"></div>
          </div>
        </section>
        <section class="card">
          <div class="card-header"><h3 class="card-title">${icon('route', 15)} 2-Stop Pickup Plan</h3></div>
          <div class="card-body stack" style="gap:10px;">
            ${splitOption.legs
              .map(
                (leg, idx) => `
              <div style="border:1px solid var(--border);border-radius:10px;padding:10px 12px;background:var(--bg-subtle);">
                <strong>Stop ${idx + 1}: ${esc(leg.pharmacyName)}</strong> <small>(${leg.distanceKm} km)</small>
                <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">
                  ${leg.items.map((li) => `${li.qty}× ${esc(li.brandName)}`).join(', ')}
                </div>
              </div>`
              )
              .join('')}
            <div class="price-breakdown">
              <div class="price-row"><span>Medicines (MRP)</span><span class="mono">₹${cp.medicinesMrpTotal.toFixed(2)}</span></div>
              <div class="price-row" style="color:var(--success);"><span>Discount savings</span><span class="mono">-₹${cp.discountSavings.toFixed(2)}</span></div>
              <div class="price-row total"><span>Combined Total</span><span class="mono">₹${cp.grandTotal.toFixed(2)}</span></div>
            </div>
            <button class="btn btn-primary" data-hold-route="${splitOption.id}">${icon('lock', 14)} Lock 30-Min QR Holds (Both Shops)</button>
          </div>
        </section>
      </div>
    </div>
  `;
}

let patientDetailMap = null;

export function mountPatientDetailMap(state) {
  const container = document.getElementById('patient-detail-leaflet-map');
  if (!container || typeof window.L === 'undefined') return;
  const L = window.L;

  if (patientDetailMap) {
    patientDetailMap.remove();
    patientDetailMap = null;
  }

  const ph = state.data?.pharmacies?.find((p) => p.id === state.selectedPharmacyId);
  const userLoc = state.delivery?.userLocation || { lat: 23.5418, lng: 87.2912 };
  const radiusKm = Number(state.searchRadiusKm || 3);

  patientDetailMap = L.map(container, { scrollWheelZoom: true }).setView([userLoc.lat, userLoc.lng], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(patientDetailMap);

  L.circle([userLoc.lat, userLoc.lng], {
    radius: radiusKm * 1000,
    color: '#0f766e',
    fillColor: '#14b8a6',
    fillOpacity: 0.08,
    weight: 1.5,
    dashArray: '6 4',
  }).addTo(patientDetailMap);

  const userIcon = L.divIcon({
    className: 'custom-user-pin',
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
  L.marker([userLoc.lat, userLoc.lng], { icon: userIcon })
    .addTo(patientDetailMap)
    .bindPopup('<strong>Your Location</strong>');

  if (ph) {
    const phIcon = L.divIcon({
      className: 'custom-ph-pin',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0f766e;border:2.5px solid #fff;color:#fff;font-weight:800;display:grid;place-items:center;box-shadow:0 3px 8px rgba(0,0,0,.3);">+</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    L.marker([ph.lat, ph.lng], { icon: phIcon })
      .addTo(patientDetailMap)
      .bindPopup(`<strong>${esc(ph.name)}</strong><br/>${esc(ph.address || '')}`);

    L.polyline(
      [
        [userLoc.lat, userLoc.lng],
        [ph.lat, ph.lng],
      ],
      { color: '#0f766e', weight: 4, dashArray: '7 5' }
    ).addTo(patientDetailMap);

    const bounds = L.latLngBounds([
      [userLoc.lat, userLoc.lng],
      [ph.lat, ph.lng],
    ]);
    patientDetailMap.fitBounds(bounds, { padding: [40, 40] });
  }
}

let patientSplitMap = null;

export function mountPatientSplitMap(state) {
  const container = document.getElementById('patient-split-leaflet-map');
  if (!container || typeof window.L === 'undefined') return;
  const L = window.L;

  if (patientSplitMap) {
    patientSplitMap.remove();
    patientSplitMap = null;
  }

  const splitOption = (state.discover?.routing?.options || []).find((o) => o.shopCount === 2);
  const userLoc = state.delivery?.userLocation || { lat: 23.5418, lng: 87.2912 };
  const radiusKm = Number(state.searchRadiusKm || 3);

  patientSplitMap = L.map(container, { scrollWheelZoom: true }).setView([userLoc.lat, userLoc.lng], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(patientSplitMap);

  L.circle([userLoc.lat, userLoc.lng], {
    radius: radiusKm * 1000,
    color: '#0f766e',
    fillColor: '#14b8a6',
    fillOpacity: 0.08,
    weight: 1.5,
    dashArray: '6 4',
  }).addTo(patientSplitMap);

  const userIcon = L.divIcon({
    className: 'custom-user-pin',
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
  L.marker([userLoc.lat, userLoc.lng], { icon: userIcon })
    .addTo(patientSplitMap)
    .bindPopup('<strong>Your Live GPS</strong>');

  if (splitOption?.legs?.length) {
    const coords = [[userLoc.lat, userLoc.lng]];
    splitOption.legs.forEach((leg, idx) => {
      const ph = state.data?.pharmacies?.find((p) => p.id === leg.pharmacyId);
      if (!ph) return;
      coords.push([ph.lat, ph.lng]);
      const bg = idx === 0 ? '#0f766e' : '#d97706';
      const stopIcon = L.divIcon({
        className: 'custom-stop-pin',
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};border:2.5px solid #fff;color:#fff;font-weight:800;font-size:12px;display:grid;place-items:center;box-shadow:0 3px 8px rgba(0,0,0,.3);">${idx + 1}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([ph.lat, ph.lng], { icon: stopIcon })
        .addTo(patientSplitMap)
        .bindPopup(`<strong>Stop ${idx + 1}: ${esc(ph.name)}</strong><br/>${esc(ph.address || '')}`);
    });

    if (coords.length >= 2) {
      L.polyline(coords, { color: '#0f766e', weight: 4, dashArray: '7 5' }).addTo(patientSplitMap);
      patientSplitMap.fitBounds(L.latLngBounds(coords), { padding: [40, 40] });
    }
  }
}

/**
 * Deterministic crisp SVG QR visual seeded from booking code (zero CDN dependency).
 */
function renderMiniQR(code = 'DS-1234') {
  const size = 11;
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const rects = [];
  const finder = (ox, oy) => {
    rects.push(`<rect x="${ox}" y="${oy}" width="3" height="3" fill="#0f1c19"/>`);
    rects.push(`<rect x="${ox + 0.55}" y="${oy + 0.55}" width="1.9" height="1.9" fill="#fff"/>`);
    rects.push(`<rect x="${ox + 1}" y="${oy + 1}" width="1" height="1" fill="#0f1c19"/>`);
  };
  finder(0, 0);
  finder(size - 3, 0);
  finder(0, size - 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inFinder = (x < 4 && y < 4) || (x >= size - 4 && y < 4) || (x < 4 && y >= size - 4);
      if (inFinder) continue;
      hash = Math.imul(hash ^ (x * 31 + y * 17), 16777619);
      if ((hash >>> 0) % 2 === 0) {
        rects.push(`<rect x="${x}" y="${y}" width="0.92" height="0.92" fill="#0f1c19"/>`);
      }
    }
  }
  return `<svg viewBox="0 0 ${size} ${size}" width="92" height="92" role="img" aria-label="QR lock ${esc(code)}">${rects.join('')}</svg>`;
}
