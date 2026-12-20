import { icon } from '../icons.js';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderChemistView(state) {
  const pharmacies = state.data.pharmacies || [];
  const activeId = state.actingPharmacyId || pharmacies[0]?.id;
  const shop = pharmacies.find((p) => p.id === activeId) || pharmacies[0];
  const subtab = state.chemistTab || 'tickets';

  const tickets = state.data.tickets || [];
  const openTicketsCount = tickets.filter(
    (t) => (t.notifiedPharmacyIds || []).includes(shop?.id) && !t.pharmacyReplies?.[shop?.id]
  ).length;

  const isPharmacistLocked = state.authUser?.role === 'pharmacist' && Boolean(state.authUser?.pharmacyId);
  const activeHolds = (state.data.holds || []).filter(
    (h) => h.status === 'active' && (!isPharmacistLocked || h.pharmacyId === shop?.id)
  );

  return `
    <div class="stack">
      <!-- Pharmacy Identity & Sub-tabs Header -->
      <section class="card">
        <div class="card-body row-between" style="gap:14px;">
          <div class="row" style="gap:12px;">
            <div>
              ${
                isPharmacistLocked
                  ? `
                <div class="field-label" style="margin-bottom:3px;">Verified Pharmacy Counter (${esc(state.authUser?.nodeId || shop?.id || '')})</div>
                <div style="font-size:15.5px;font-weight:800;color:var(--text);">${esc(shop?.name || 'Pharmacy')}</div>
                <div style="font-size:12px;color:var(--text-muted);">${esc(shop?.address || shop?.ward || '')}</div>
              `
                  : `
                <label class="field-label" style="margin-bottom:3px;">Acting Pharmacy (Switch shop to manage its tickets &amp; stock)</label>
                <select class="select" id="acting-pharmacy-select" style="min-width:290px;font-weight:600;">
                  ${pharmacies
                    .map(
                      (p) =>
                        `<option value="${p.id}" ${p.id === shop?.id ? 'selected' : ''}>${esc(p.name)} — ${esc(p.ward)} (${p.type === 'jan_aushadhi' ? 'Jan Aushadhi' : p.is24x7 ? '24×7' : 'Independent'})</option>`
                    )
                    .join('')}
                </select>
              `
              }
            </div>
            ${
              shop
                ? `
              <div style="padding-top:16px;" class="row">
                <span class="badge ${shop.openNow !== false ? 'badge-success' : 'badge-danger'}">${shop.openNow !== false ? 'Open Now' : 'Closed'}</span>
                <span class="badge ${shop.hasColdChain ? 'badge-cold' : 'badge-neutral'}">${shop.hasColdChain ? `Cold-Chain ${shop.coldChainTempC ?? 4}°C` : 'No Cold-Chain'}</span>
                <span class="badge badge-primary">Score: ${shop.reliabilityScore ?? 0}</span>
              </div>`
                : ''
            }
          </div>
          <div class="row" style="padding-top:16px;">
            <span style="font-size:11.6px;color:var(--text-muted);">Drug Lic: <strong class="mono">${esc(shop?.licenseNo || '')}</strong></span>
          </div>
        </div>
      </section>

      <!-- Clean Inner Tabs -->
      <div class="subtabs">
        <button class="subtab ${subtab === 'tickets' ? 'active' : ''}" data-chemist-tab="tickets">
          ${icon('bell', 14)} Raised Tickets
          ${openTicketsCount > 0 ? `<span class="nav-badge">${openTicketsCount}</span>` : ''}
        </button>
        <button class="subtab ${subtab === 'inventory' ? 'active' : ''}" data-chemist-tab="inventory">
          ${icon('shield', 14)} Update Inventory &amp; Batch Data
        </button>
        <button class="subtab ${subtab === 'counter' ? 'active' : ''}" data-chemist-tab="counter">
          ${icon('check', 14)} Counter Redemption (${activeHolds.length})
        </button>
      </div>

      ${subtab === 'tickets' ? renderTicketsTab(state, shop, tickets) : ''}
      ${subtab === 'inventory' ? renderInventoryTab(state, shop) : ''}
      ${subtab === 'counter' ? renderCounterTab(state, activeHolds) : ''}
    </div>
  `;
}

function renderTicketsTab(state, shop, tickets) {
  const isPharmacistLocked = state.authUser?.role === 'pharmacist' && Boolean(state.authUser?.pharmacyId);
  const allPings = state.data.pings || [];
  const pings = isPharmacistLocked ? allPings.filter((p) => p.pharmacyId === shop?.id) : allPings;
  const pendingPings = pings.filter((p) => p.status === 'pending');

  return `
    <div class="grid-2" style="align-items:start;">
      <!-- Raised Patient Tickets -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${icon('bell', 16)} Patient Tickets Raised (${tickets.length})</h2>
            <div class="card-sub">Every manual search registers a live ticket in the database and notifies shops in radius</div>
          </div>
        </div>
        <div class="card-body stack">
          ${
            tickets.length === 0
              ? `<div class="empty-state">
                  No tickets raised yet.<br/>
                  Go to <strong>Patient &amp; Rx → Enter Medicines Manually → Search &amp; Raise Ticket</strong> to raise a live ticket!
                </div>`
              : tickets
                  .map((t) => {
                    const inRadius = (t.notifiedPharmacyIds || []).includes(shop?.id);
                    const myReply = t.pharmacyReplies?.[shop?.id];
                    const ceiling = t.items.reduce(
                      (acc, i) => acc + Number(i.mrp || 0) * Number(i.requestedQty || 1),
                      0
                    );
                    const allReplies = Object.values(t.pharmacyReplies || {});
                    return `
                  <article class="hitl-item ${inRadius ? 'flag-review' : 'flag-high'}" style="${inRadius ? '' : 'opacity:0.78;'}">
                    <div class="row-between">
                      <div class="row">
                        <strong class="mono" style="font-size:14px;">${esc(t.id)}</strong>
                        <span class="badge ${inRadius ? 'badge-primary' : 'badge-neutral'}">${inRadius ? 'In Your Radius' : 'Outside Radius'}</span>
                        <span class="badge badge-neutral">${t.radiusKm} km</span>
                      </div>
                      <span class="badge ${myReply ? 'badge-success' : 'badge-warning'}">${myReply ? `You replied: ${esc(myReply.status)}` : 'Awaiting reply'}</span>
                    </div>

                    <div style="font-size:12px;color:var(--text-secondary);">
                      Patient: <strong>${esc(t.patientName)}</strong> · Fulfillment: <strong>${esc(t.fulfillmentMode)}</strong>
                    </div>

                    <div style="background:var(--bg-subtle);border-radius:8px;padding:8px 10px;font-size:12px;">
                      ${t.items
                        .map(
                          (it) =>
                            `<div>• ${it.requestedQty}× <strong>${esc(it.brandName)}</strong> <span style="color:var(--text-muted);">(${esc(it.composition)} · MRP ₹${Number(it.mrp).toFixed(2)})</span></div>`
                        )
                        .join('')}
                      <div style="margin-top:4px;font-size:11px;color:var(--text-muted);">Statutory MRP ceiling: <strong class="mono">₹${ceiling.toFixed(2)}</strong></div>
                    </div>

                    <form class="stack" style="gap:7px;" data-ticket-reply-form="${t.id}">
                      <div class="grid-2" style="gap:7px;">
                        <input class="input" name="note" placeholder="Reply note (e.g. Ready in 10 min, fresh batch)" value="${esc(myReply?.note || '')}" />
                        <input class="input mono" type="number" step="0.01" name="quotedPrice" placeholder="Quoted ₹ (≤ ₹${ceiling.toFixed(0)})" value="${myReply?.quotedPrice ?? ''}" />
                      </div>
                      <div class="row">
                        <button type="submit" class="btn btn-sm btn-success" data-reply-status="confirmed">${icon('check', 12)} Confirm &amp; Hold</button>
                        <button type="submit" class="btn btn-sm btn-warning" data-reply-status="alt_offered">Offer Salt Alt</button>
                        <button type="submit" class="btn btn-sm" data-reply-status="out_of_stock">Out of Stock</button>
                      </div>
                    </form>

                    ${
                      allReplies.length > 0
                        ? `<div style="font-size:11px;color:var(--text-muted);border-top:1px solid var(--border);padding-top:6px;">
                            Replies (${allReplies.length}): ${allReplies.map((r) => `<strong>${esc(r.pharmacyName)}</strong> (${esc(r.status)}, ${r.latencySec}s)`).join(' · ')}
                          </div>`
                        : ''
                    }
                  </article>`;
                  })
                  .join('')
          }
        </div>
      </section>

      <!-- Zero-App WhatsApp / Voice Channel Preview -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${icon('message', 16)} Zero-App Channel (WhatsApp / Voice)</h2>
            <div class="card-sub">Same ticket pings mirrored to zero-app links — no login required</div>
          </div>
          ${pendingPings.length > 0 ? `<button class="btn btn-xs btn-warning" id="btn-sim-replies">Auto-Simulate ${pendingPings.length}</button>` : ''}
        </div>
        <div class="card-body stack">
          ${
            pings.length === 0
              ? `<div class="empty-state">No zero-app pings yet. Raising a manual ticket auto-creates them here.</div>`
              : pings
                  .slice(0, 5)
                  .map(
                    (ping) => `
                  <div class="wa-frame">
                    <div class="wa-header">
                      <span>${esc(ping.pharmacyName)}</span>
                      <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">${esc(ping.channel)} · ${esc(ping.status)}</span>
                    </div>
                    <div class="wa-body">
                      <div class="wa-bubble">
                        ${ping.ticketId ? `<div style="font-size:10.5px;font-weight:700;color:var(--primary);">Ticket ${esc(ping.ticketId)}</div>` : ''}
                        ${ping.items.map((i) => `${i.qty}× <strong>${esc(i.brandName)}</strong>`).join(', ')}
                      </div>
                      ${
                        ping.status === 'pending'
                          ? `
                        <div class="row">
                          <input class="input" style="flex:1;" id="voice-input-${ping.id}" value="Dada, ache, fresh batch ready" />
                          <button class="btn btn-xs btn-primary" data-ping-voice="${ping.id}">${icon('mic', 11)} Voice</button>
                          <button class="btn btn-xs btn-success" data-ping-reply="${ping.id}:confirmed:${ping.channel}">✓</button>
                        </div>`
                          : `<div style="font-size:11.3px;color:var(--text-secondary);">Replied in <strong>${ping.latencySec || 10}s</strong> — ${esc(ping.replyNote || ping.status)}</div>`
                      }
                    </div>
                  </div>`
                  )
                  .join('')
          }
        </div>
      </section>
    </div>
  `;
}

function renderInventoryTab(state, shop) {
  if (!shop) return `<div class="empty-state">Select a pharmacy to manage inventory.</div>`;
  const catalog = state.data.catalog || [];
  const invEntries = Object.entries(shop.inventory || {});

  const missingCatalog = catalog.filter((c) => !shop.inventory[c.sku]);

  return `
    <div class="stack">
      <!-- Shop Settings -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${esc(shop.name)} — Store &amp; Cold-Chain Settings</h2>
            <div class="card-sub">Changes save straight to the database and immediately recalculate Patient Search &amp; Map ranking</div>
          </div>
        </div>
        <div class="card-body">
          <form id="shop-settings-form" class="row" style="gap:16px;align-items:end;">
            <label class="row" style="font-size:12.5px;cursor:pointer;padding-bottom:7px;">
              <input type="checkbox" name="openNow" ${shop.openNow !== false ? 'checked' : ''} />
              <strong>Open Now</strong>
            </label>
            <label class="row" style="font-size:12.5px;cursor:pointer;padding-bottom:7px;">
              <input type="checkbox" name="hasColdChain" ${shop.hasColdChain ? 'checked' : ''} />
              <strong>Cold-Chain Verified (2–8°C)</strong>
            </label>
            <div style="width:130px;">
              <label class="field-label">Fridge Temp (°C)</label>
              <input class="input mono" type="number" step="0.1" name="coldChainTempC" value="${shop.coldChainTempC ?? ''}" placeholder="e.g. 4.2" />
            </div>
            <div style="width:130px;">
              <label class="field-label">Avg Discount (%)</label>
              <input class="input mono" type="number" step="1" min="0" max="40" name="avgDiscountPct" value="${shop.avgDiscountPct ?? 0}" />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Save Store Settings</button>
          </form>
        </div>
      </section>

      <!-- Add Medicine to Inventory -->
      <section class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">+ Add New Medicine / Batch to ${esc(shop.name)}</h3>
            <div class="card-sub">Add out-of-catalog stock (e.g. Jan Aushadhi or Monocef-O 50) — appears immediately in Patient Search!</div>
          </div>
        </div>
        <div class="card-body">
          <form id="inv-add-form" class="row" style="gap:10px;align-items:end;">
            <div style="flex:1;min-width:230px;">
              <label class="field-label">Medicine</label>
              <select class="select" name="sku" required>
                ${(missingCatalog.length > 0 ? missingCatalog : catalog)
                  .map(
                    (c) =>
                      `<option value="${c.sku}">${esc(c.brandName)} (${esc(c.strength)}) — Ceiling ₹${c.mrp.toFixed(2)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div style="width:82px;">
              <label class="field-label">Qty</label>
              <input class="input mono" type="number" min="0" name="qty" value="8" required />
            </div>
            <div style="width:130px;">
              <label class="field-label">Batch No.</label>
              <input class="input mono" name="batch" value="DGP2612A" required />
            </div>
            <div style="width:110px;">
              <label class="field-label">Expiry</label>
              <input class="input mono" name="expiry" value="2028-08" placeholder="YYYY-MM" required />
            </div>
            <button type="submit" class="btn btn-success btn-sm">+ Add to Live Stock</button>
          </form>
        </div>
      </section>

      <!-- Editable Live Batch Table -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Live Inventory &amp; Batch Table (${invEntries.length} SKUs)</h2>
            <div class="card-sub">MRP edits above the statutory catalog ceiling are automatically blocked &amp; logged</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Qty</th>
                <th>Held</th>
                <th>Batch No.</th>
                <th>Expiry (YYYY-MM)</th>
                <th>MRP ₹ (Ceiling)</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${invEntries
                .map(([sku, slot]) => {
                  const doc = catalog.find((c) => c.sku === sku);
                  return `
                <tr data-inv-row="${sku}">
                  <td>
                    <strong>${esc(doc?.brandName || sku)}</strong>
                    <div style="font-size:10.8px;color:var(--text-muted);">${esc(doc?.composition || '')}${doc?.coldChain ? ' · 2–8°C' : ''}</div>
                  </td>
                  <td><input class="input mono inv-input inv-input-qty" type="number" min="${slot.held || 0}" data-f="qty" value="${slot.qty}" /></td>
                  <td class="mono" style="color:var(--text-muted);">${slot.held || 0}</td>
                  <td><input class="input mono inv-input" data-f="batch" value="${esc(slot.batch)}" /></td>
                  <td><input class="input mono inv-input inv-input-exp" data-f="expiry" value="${esc(slot.expiry)}" /></td>
                  <td>
                    <input class="input mono inv-input inv-input-mrp" type="number" step="0.01" data-f="mrp" value="${slot.mrp}" />
                    <div style="font-size:10px;color:var(--text-muted);">max ₹${Number(doc?.mrp || slot.mrp).toFixed(2)}</div>
                  </td>
                  <td>
                    <div class="row" style="flex-wrap:nowrap;">
                      <button class="btn btn-xs btn-primary" data-inv-save="${sku}">Save</button>
                      <button class="btn btn-xs btn-danger" data-inv-remove="${sku}" ${slot.held > 0 ? 'disabled' : ''}>Del</button>
                    </div>
                  </td>
                </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderCounterTab(state, activeHolds) {
  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${icon('shield', 16)} Counter Redemption &amp; Batch Verification</h2>
          <div class="card-sub">Enforces Batch No., Expiry Check, MRP Ceiling, Cold-Chain Temp (2–8°C) &amp; Schedule H/H1 Sign-Off</div>
        </div>
        <span class="badge badge-primary">${activeHolds.length} active hold(s)</span>
      </div>
      <div class="card-body grid-2" style="align-items:start;">
        ${
          activeHolds.length === 0
            ? `<div class="empty-state" style="grid-column:1/-1;">No active holds waiting at the counter.<br/>Lock a hold in <strong>Patient &amp; Rx</strong> to test auditable redemption.</div>`
            : activeHolds
                .map((hold) => {
                  const ph = state.data.pharmacies.find((p) => p.id === hold.pharmacyId);
                  const needsCold = hold.items.some((i) => i.coldChain);
                  const needsH1 = hold.items.some((i) => i.schedule === 'H1' || i.schedule === 'H');
                  return `
                <form class="hitl-item flag-high" data-redeem-form="${hold.id}">
                  <div class="row-between">
                    <div>
                      <strong class="mono" style="font-size:14px;">${esc(hold.code)}</strong>
                      <span style="margin-left:6px;font-weight:600;">${esc(ph?.name || hold.pharmacyName)}</span>
                    </div>
                    <span class="timer-pill" data-expires="${hold.expiresAt}">--:--</span>
                  </div>
                  <div style="font-size:12px;color:var(--text-secondary);">
                    ${hold.items.map((li) => `${li.qty}× <strong>${esc(li.brandName || li.sku)}</strong>`).join(' · ')}
                  </div>
                  <div class="grid-2" style="gap:8px;">
                    <div>
                      <label class="field-label">Batch No. *</label>
                      <input class="input mono" name="batchNo" value="${esc(hold.items[0]?.batch || 'ALX2604A')}" required />
                    </div>
                    <div>
                      <label class="field-label">Expiry (YYYY-MM) *</label>
                      <input class="input mono" name="expiryDate" value="${esc(hold.items[0]?.expiry || '2028-04')}" required />
                    </div>
                    <div>
                      <label class="field-label">Billed ₹ (≤ MRP ₹${hold.pricing.medicinesMrpTotal.toFixed(2)})</label>
                      <input class="input mono" type="number" step="0.01" name="billedTotal" value="${hold.pricing.medicinesBilledTotal.toFixed(2)}" required />
                    </div>
                    ${
                      needsCold
                        ? `<div><label class="field-label">Cold-Chain °C (2–8)</label><input class="input mono" type="number" step="0.1" name="coldChainTempC" value="${ph?.coldChainTempC ?? 4.2}" required /></div>`
                        : `<div><label class="field-label">Cold-Chain</label><div style="font-size:12px;padding-top:7px;color:var(--text-muted);">Ambient</div></div>`
                    }
                  </div>
                  ${
                    needsH1
                      ? `
                    <div class="grid-2" style="gap:8px;background:var(--danger-soft);padding:8px 10px;border-radius:8px;">
                      <div><label class="field-label" style="color:var(--danger);">Pharmacist *</label><input class="input" name="pharmacistName" value="${esc(ph?.pharmacistName || 'B. Pharm S. Maity')}" required /></div>
                      <div><label class="field-label" style="color:var(--danger);">License No. *</label><input class="input mono" name="pharmacistLicense" value="${esc(ph?.licenseNo || 'WB-DGP-R-21409')}" required /></div>
                    </div>`
                      : ''
                  }
                  <div class="row-between">
                    <button type="button" class="btn btn-xs btn-danger" data-test-expired="${hold.id}">Test Expired Block</button>
                    <button type="submit" class="btn btn-sm btn-success">${icon('check', 13)} Complete Redemption</button>
                  </div>
                </form>`;
                })
                .join('')
        }
      </div>
    </section>
  `;
}
