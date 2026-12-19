import { icon } from '../icons.js';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderHubView(state) {
  const holds = state.data.holds || [];
  const activeHolds = holds.filter((h) => h.status === 'active');
  const closedHolds = holds.filter((h) => h.status !== 'active');
  const waitlists = state.data.waitlists || [];
  const waitingCount = waitlists.filter((w) => w.status === 'waiting').length;
  const notifiedCount = waitlists.filter((w) => w.status === 'notified').length;

  return `
    <div class="stack">
      <!-- Top KPI Strip -->
      <div class="grid-4">
        <div class="kpi-card">
          <div class="kpi-label">Active Protected Holds</div>
          <div class="kpi-value" style="color:var(--primary);">${activeHolds.length}</div>
          <div class="kpi-hint">20–30 min TTL · prevents walk-in race</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Waitlist &amp; Morning Queue</div>
          <div class="kpi-value" style="color:var(--accent);">${waitingCount}</div>
          <div class="kpi-hint">Structured demand by salt &amp; ward</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Priority Restock Ready</div>
          <div class="kpi-value" style="color:var(--success);">${notifiedCount}</div>
          <div class="kpi-hint">Ready for 25-min priority claim</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Audited Redemptions</div>
          <div class="kpi-value">${state.data.redemptions?.length || 0}</div>
          <div class="kpi-hint">Batch, expiry &amp; MRP verified</div>
        </div>
      </div>

      <div class="grid-2" style="align-items:start;">
        <!-- Active Holds Countdown Board -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${icon('clock', 16)} Time-Bounded Stock Holds</h2>
              <div class="card-sub">Auto-releases unredeemed stock back into live circulation on expiry</div>
            </div>
          </div>
          <div class="card-body stack">
            ${
              activeHolds.length === 0
                ? `<div class="empty-state">No active holds currently locked.</div>`
                : activeHolds
                    .map((h) => {
                      const ph = state.data.pharmacies.find((p) => p.id === h.pharmacyId);
                      return `
                    <div class="hitl-item flag-high">
                      <div class="row-between">
                        <div>
                          <strong class="mono" style="font-size:14.5px;">${esc(h.code)}</strong>
                          <span class="badge badge-primary" style="margin-left:6px;">${esc(h.fulfillmentMode)}</span>
                        </div>
                        <span class="timer-pill" data-expires="${h.expiresAt}">--:--</span>
                      </div>
                      <div style="font-size:12.5px;font-weight:600;">${esc(ph?.name || h.pharmacyName)}</div>
                      <div style="font-size:11.8px;color:var(--text-secondary);">
                        ${h.items.map((li) => `${li.qty}× ${esc(li.brandName || li.sku)}`).join(' · ')}
                        · Total <strong class="mono">₹${h.pricing.grandTotal.toFixed(2)}</strong>
                      </div>
                      <div class="row-between">
                        <span style="font-size:11px;color:var(--text-muted);">TTL ${h.ttlMinutes}m · Double-booking protected</span>
                        <div class="row">
                          <button class="btn btn-xs btn-warning" data-expire-hold="${h.id}" title="Demo: trigger immediate expiry & watch stock restore">Fast-Forward Expire</button>
                          <button class="btn btn-xs" data-cancel-hold="${h.id}">Cancel &amp; Release</button>
                        </div>
                      </div>
                    </div>`;
                    })
                    .join('')
            }

            ${
              closedHolds.length > 0
                ? `
              <div class="divider"></div>
              <div style="font-size:11.5px;font-weight:700;color:var(--text-muted);">Recent Hold Outcomes</div>
              <div class="stack" style="gap:7px;">
                ${closedHolds
                  .slice(0, 6)
                  .map(
                    (h) => `
                  <div class="row-between" style="font-size:12px;padding:7px 10px;border-radius:8px;background:var(--bg-subtle);">
                    <span><strong class="mono">${esc(h.code)}</strong> · ${esc(h.pharmacyName || h.pharmacyId)}${h.redemption ? ` → <span class="mono">${esc(h.redemption.receiptId)}</span>` : ''}</span>
                    <span class="badge ${h.status === 'redeemed' ? 'badge-success' : h.status === 'expired' ? 'badge-warning' : 'badge-neutral'}">${esc(h.status)}</span>
                  </div>`
                  )
                  .join('')}
              </div>`
                : ''
            }
          </div>
        </section>

        <!-- Waitlists, Morning-Open Queue & Refill Alerts -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${icon('bell', 16)} Waitlists, Morning-Open Queue &amp; Refill Alerts</h2>
              <div class="card-sub">No dead-end "out of stock" screens — captures demand by salt &amp; locality</div>
            </div>
          </div>
          <div class="card-body stack">
            <!-- Quick add refill / waitlist form -->
            <form id="waitlist-create-form" style="background:var(--bg-subtle);padding:11px;border-radius:10px;display:flex;flex-direction:column;gap:8px;">
              <div style="font-size:11.5px;font-weight:700;">Register Waitlist / Morning-Open / Chronic Refill Alert</div>
              <div class="grid-2" style="gap:8px;">
                <select class="select" name="sku" required>
                  ${state.data.catalog
                    .map(
                      (c) => `<option value="${c.sku}">${esc(c.brandName)} (${esc(c.strength)})</option>`
                    )
                    .join('')}
                </select>
                <select class="select" name="type">
                  <option value="waitlist">Locality Restock Waitlist</option>
                  <option value="morning_open">Morning-Open Shutter Queue (08:00)</option>
                  <option value="refill">28-Day Chronic Refill Alert</option>
                </select>
              </div>
              <div class="row">
                <input class="input" style="flex:1;" name="patientName" placeholder="Patient / Caregiver name" value="D. Chatterjee" />
                <button class="btn btn-sm btn-primary" type="submit">+ Add Alert</button>
              </div>
            </form>

            <div class="stack" style="gap:10px;">
              ${waitlists
                .map((w) => {
                  const typeLabel =
                    w.type === 'morning_open'
                      ? 'Morning-Open Queue'
                      : w.type === 'refill'
                        ? 'Refill Alert'
                        : 'Restock Waitlist';
                  const typeClass =
                    w.type === 'morning_open'
                      ? 'badge-cold'
                      : w.type === 'refill'
                        ? 'badge-primary'
                        : 'badge-accent';
                  return `
                <div class="hitl-item ${w.status === 'notified' ? 'flag-high' : w.status === 'claimed' ? 'flag-high' : 'flag-review'}">
                  <div class="row-between">
                    <div class="row">
                      <span class="badge ${typeClass}">${typeLabel}</span>
                      <span class="badge ${w.status === 'claimed' ? 'badge-success' : w.status === 'notified' ? 'badge-primary' : 'badge-warning'}">${esc(w.status)}</span>
                    </div>
                    <span class="mono" style="font-size:11px;color:var(--text-muted);">Qty ${w.requestedQty}</span>
                  </div>
                  <strong style="font-size:13px;">${esc(w.medicineLabel)}</strong>
                  <div style="font-size:11.6px;color:var(--text-secondary);">
                    ${esc(w.patientName)} · ${esc(w.ward)} · ${esc(w.targetWindow)}
                  </div>
                  <div class="row-between">
                    <span style="font-size:11px;color:var(--text-muted);">Salt key: <span class="mono">${esc(w.saltKey)}</span></span>
                    <div class="row">
                      ${
                        w.status === 'waiting'
                          ? `<button class="btn btn-xs btn-warning" data-wl-restock="${w.id}">Simulate Restock / Shutter Open</button>`
                          : w.status === 'notified'
                            ? `<button class="btn btn-xs btn-success" data-wl-claim="${w.id}">Claim Priority 25-min Hold</button>`
                            : `<span class="badge badge-success">${icon('check', 10)} Hold Locked</span>`
                      }
                    </div>
                  </div>
                </div>`;
                })
                .join('')}
            </div>
          </div>
        </section>
      </div>
    </div>
  `;
}
