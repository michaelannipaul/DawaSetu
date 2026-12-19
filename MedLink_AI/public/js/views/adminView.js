import { icon } from '../icons.js';
import { MOCK_RIDERS } from '../heroGate.js';

export function renderAdminView(state) {
  const jobs = state.deliveryJobs || [];
  const holds = state.data?.holds || [];
  const tickets = state.data?.tickets || [];
  const waitlists = state.data?.waitlists || [];
  const pharmacies = state.data?.pharmacies || [];

  const totalDeliveryRevenue = jobs.reduce((s, j) => s + Number(j.totalPayable || 0), 0);
  const totalHoldRevenue = holds.reduce((s, h) => s + Number(h.totalPayable || 0), 0);
  const totalTransactions = Math.round(totalDeliveryRevenue + totalHoldRevenue);

  return `
    <div style="display:flex;flex-direction:column;gap:16px;" class="deliv-animate-in">
      <!-- KPI Summary -->
      <div class="grid-4">
        <div class="card">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;">Total Transactions</div>
          <div style="font-size:24px;font-weight:800;color:#0f766e;margin-top:4px;">₹${totalTransactions}</div>
          <div style="font-size:11px;color:var(--muted);">Deliveries + QR Holds</div>
        </div>
        <div class="card">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;">Delivery Orders</div>
          <div style="font-size:24px;font-weight:800;margin-top:4px;">${jobs.length}</div>
          <div style="font-size:11px;color:var(--muted);">${jobs.filter((j) => j.status === 'DELIVERED').length} delivered · ${jobs.filter((j) => j.status !== 'DELIVERED').length} active</div>
        </div>
        <div class="card">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;">QR Locks &amp; Tickets</div>
          <div style="font-size:24px;font-weight:800;margin-top:4px;">${holds.length} / ${tickets.length}</div>
          <div style="font-size:11px;color:var(--muted);">${holds.filter((h) => h.status === 'active').length} active holds</div>
        </div>
        <div class="card">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;">Shops &amp; Waitlists</div>
          <div style="font-size:24px;font-weight:800;margin-top:4px;">${pharmacies.length} / ${waitlists.length}</div>
          <div style="font-size:11px;color:var(--muted);">Partner pharmacies &amp; alerts</div>
        </div>
      </div>

      <!-- Complete Order & Delivery Supervision Table -->
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <div>
            <h2 style="margin:0;font-size:16px;">${icon('shield', 16)} Admin Supervision: Orders, Shops, Riders &amp; Transactions</h2>
            <p style="margin:2px 0 0;font-size:12px;color:var(--muted);">
              Full visibility across who ordered, what was ordered, source pharmacy, assigned rider, and transaction total.
            </p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-xs" data-admin-jump="audit">View Reliability &amp; Audit Ledger</button>
          </div>
        </div>

        ${
          jobs.length === 0 && holds.length === 0
            ? `<div style="padding:20px;border:1px dashed var(--border);border-radius:10px;text-align:center;font-size:12.5px;color:var(--muted);">
                No delivery orders dispatched yet. Dispatch an order in <strong>Delivery &amp; Map</strong> or lock a QR hold to supervise live transactions here.
              </div>`
            : `<div style="overflow-x:auto;">
                <table style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:left;">
                  <thead>
                    <tr style="border-bottom:1px solid var(--border);color:var(--muted);">
                      <th style="padding:8px;">Order / ID</th>
                      <th style="padding:8px;">Who Ordered</th>
                      <th style="padding:8px;">What Ordered</th>
                      <th style="padding:8px;">From Shop</th>
                      <th style="padding:8px;">Delivered By</th>
                      <th style="padding:8px;">Transaction</th>
                      <th style="padding:8px;">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${jobs
                      .map(
                        (j) => `
                      <tr style="border-bottom:1px solid var(--border);">
                        <td style="padding:8px;font-family:monospace;font-weight:700;">#${j.id}</td>
                        <td style="padding:8px;"><strong>${j.patientName}</strong></td>
                        <td style="padding:8px;">${j.itemsSummary}</td>
                        <td style="padding:8px;">${j.shopName}</td>
                        <td style="padding:8px;">${j.riderName} <span style="color:var(--muted);font-size:11px;">(${j.riderPhone})</span></td>
                        <td style="padding:8px;font-weight:700;color:#0f766e;">₹${j.totalPayable}</td>
                        <td style="padding:8px;"><span class="badge ${j.status === 'DELIVERED' ? 'badge-ok' : 'badge-warn'}">${j.status}</span></td>
                      </tr>`
                      )
                      .join('')}
                    ${holds
                      .map(
                        (h) => `
                      <tr style="border-bottom:1px solid var(--border);">
                        <td style="padding:8px;font-family:monospace;font-weight:700;">${h.code}</td>
                        <td style="padding:8px;"><strong>${h.patientName || 'Patient'}</strong></td>
                        <td style="padding:8px;">${(h.items || []).map((i) => `${i.brandName || i.sku} ×${i.qty}`).join(', ')}</td>
                        <td style="padding:8px;">${h.pharmacyName || h.pharmacyId}</td>
                        <td style="padding:8px;color:var(--muted);">Self-Pickup (QR)</td>
                        <td style="padding:8px;font-weight:700;color:#0f766e;">₹${h.totalPayable || 0}</td>
                        <td style="padding:8px;"><span class="badge">${h.status}</span></td>
                      </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </section>

      <!-- Read-Only Supervision: Partner Pharmacies & Delivery Riders -->
      <div class="grid-2">
        <section class="card">
          <h3 style="margin:0 0 10px;font-size:14px;">Partner Pharmacies Overview (${pharmacies.length})</h3>
          <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;">
            ${pharmacies
              .map((ph) => {
                const skuCount = Object.keys(ph.inventory || {}).length;
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--border);border-radius:8px;">
                    <div>
                      <strong>${ph.name}</strong>
                      <div style="font-size:11px;color:var(--muted);">${ph.ward || ph.address || ''} · ${ph.rating || 4.7}★</div>
                    </div>
                    <div style="text-align:right;">
                      <span class="badge ${ph.open24x7 ? 'badge-ok' : ''}">${ph.open24x7 ? '24×7' : 'Day'}</span>
                      <div style="font-size:11px;color:var(--muted);margin-top:2px;">${skuCount} SKUs</div>
                    </div>
                  </div>`;
              })
              .join('')}
          </div>
        </section>

        <section class="card">
          <h3 style="margin:0 0 10px;font-size:14px;">Delivery Riders Overview (${MOCK_RIDERS.length})</h3>
          <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;">
            ${MOCK_RIDERS.map((r) => {
              const active = jobs.find((j) => j.riderId === r.id && j.status !== 'DELIVERED');
              return `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--border);border-radius:8px;">
                  <div>
                    <strong>${r.name}</strong>
                    <div style="font-size:11px;color:var(--muted);">${r.phone} · ${r.vehicle}</div>
                  </div>
                  <span class="badge ${active ? 'badge-warn' : 'badge-ok'}">${active ? `On Trip #${active.id}` : 'Available'}</span>
                </div>`;
            }).join('')}
          </div>
        </section>
      </div>
    </div>
  `;
}
