import { icon } from '../icons.js';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderAuditView(state) {
  const shops = [...(state.data.pharmacies || [])].sort(
    (a, b) => (b.reliabilityScore || 0) - (a.reliabilityScore || 0)
  );
  const logs = state.data.auditLog || [];
  const filterCat = state.auditFilter || 'all';
  const filtered = filterCat === 'all' ? logs : logs.filter((l) => l.category === filterCat);

  const mrpBlocks = logs.filter((l) => l.category === 'mrp_guard').length;
  const totalHonored = shops.reduce((a, p) => a + (p.reliability?.holdsHonored || 0), 0);
  const totalHolds = shops.reduce((a, p) => a + (p.reliability?.holdsTotal || 0), 0);
  const networkHonorRate = totalHolds > 0 ? ((totalHonored / totalHolds) * 100).toFixed(1) : '100.0';

  return `
    <div class="stack">
      <div class="grid-4">
        <div class="kpi-card">
          <div class="kpi-label">Network Hold-Honor Rate</div>
          <div class="kpi-value" style="color:var(--success);">${networkHonorRate}%</div>
          <div class="kpi-hint">${totalHonored} honored of ${totalHolds} total holds</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">MRP Violations Blocked</div>
          <div class="kpi-value" style="color:var(--danger);">${mrpBlocks}</div>
          <div class="kpi-hint">Zero midnight surcharges permitted</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Jan Aushadhi Kendras</div>
          <div class="kpi-value" style="color:var(--accent);">${shops.filter((s) => s.type === 'jan_aushadhi').length}</div>
          <div class="kpi-hint">Fair merit-based visibility</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Audit Ledger Events</div>
          <div class="kpi-value">${logs.length}</div>
          <div class="kpi-hint">Verifiable chain of custody</div>
        </div>
      </div>

      <!-- Shop Reliability Leaderboard -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${icon('shield', 16)} Shop Reliability, Reputation &amp; Compliance Leaderboard</h2>
            <div class="card-sub">Honest independent chemists &amp; Jan Aushadhi Kendras earn equal visibility via verified behavior</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Pharmacy</th>
                <th>Type</th>
                <th>Channel</th>
                <th>Reliability</th>
                <th>Hold Honor</th>
                <th>Avg Reply</th>
                <th>Batch Acc.</th>
                <th>MRP Flags</th>
                <th>H1 Comp.</th>
              </tr>
            </thead>
            <tbody>
              ${shops
                .map((p) => {
                  const r = p.reliability || {};
                  const honorPct = r.holdsTotal > 0 ? Math.round((r.holdsHonored / r.holdsTotal) * 100) : 100;
                  return `
                <tr>
                  <td>
                    <strong>${esc(p.name)}</strong>
                    <div style="font-size:11px;color:var(--text-muted);">${esc(p.ward)} · ${esc(p.licenseNo)}</div>
                  </td>
                  <td>
                    ${p.type === 'jan_aushadhi' ? '<span class="badge badge-accent">Jan Aushadhi</span>' : p.type === 'hospital_24x7' ? '<span class="badge badge-cold">24×7 Hub</span>' : '<span class="badge badge-neutral">Independent</span>'}
                  </td>
                  <td><span class="mono" style="font-size:11.5px;">${esc(p.zeroAppChannel)}</span></td>
                  <td>
                    <span class="score-pill" style="font-size:12.5px;padding:3px 8px;">${p.reliabilityScore ?? 0}</span>
                  </td>
                  <td class="mono">${honorPct}% <small style="color:var(--text-muted);">(${r.holdsHonored}/${r.holdsTotal})</small></td>
                  <td class="mono">${r.avgReplySec}s</td>
                  <td class="mono">${r.batchAccuracyPct}%</td>
                  <td>
                    ${r.mrpViolations > 0 ? `<span class="badge badge-danger">${r.mrpViolations} flag</span>` : `<span class="badge badge-success">Clean</span>`}
                  </td>
                  <td class="mono">${r.h1CompliancePct}%</td>
                </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Filterable Audit Ledger -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Immutable Event Audit Ledger</h2>
            <div class="card-sub">Every OCR parse, ping reply, hold, expiry release, MRP block, and batch redemption</div>
          </div>
          <div class="row">
            ${['all', 'mrp_guard', 'redemption', 'hold', 'expiry_release', 'ping_reply', 'waitlist_restock']
              .map(
                (cat) =>
                  `<button class="btn btn-xs ${filterCat === cat ? 'btn-primary' : ''}" data-audit-filter="${cat}">${cat.replace('_', ' ')}</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Severity</th>
                <th>Category</th>
                <th>Actor</th>
                <th>Event Summary</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .slice(0, 50)
                .map((ev) => {
                  const sevClass =
                    ev.severity === 'critical'
                      ? 'badge-danger'
                      : ev.severity === 'warning'
                        ? 'badge-warning'
                        : ev.severity === 'success'
                          ? 'badge-success'
                          : 'badge-neutral';
                  const t = new Date(ev.timestamp).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });
                  return `
                <tr>
                  <td class="mono" style="white-space:nowrap;font-size:11.5px;">${t}</td>
                  <td><span class="badge ${sevClass}">${esc(ev.severity)}</span></td>
                  <td><span class="mono" style="font-size:11.5px;">${esc(ev.category)}</span></td>
                  <td style="font-size:11.5px;color:var(--text-muted);">${esc(ev.actor)}</td>
                  <td>${esc(ev.summary)}</td>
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
