/**
 * Real scannable QR Code generator (using qrcode-generator) encoding full
 * DawaSetu order, pharmacy, patient, item, and payable details.
 */

export function buildOrderQrPayload({
  code,
  pharmacyName,
  pharmacyAddress,
  patientName,
  items = [],
  totalPayable = 0,
  expiresAt = null,
  fulfillment = 'pickup',
}) {
  const itemLines = items
    .map((it) => {
      const name = it.brandName || it.med?.brandName || it.sku || 'Medicine';
      const qty = it.qty || it.quantity || 1;
      const batch = it.batch ? ` [${it.batch}]` : '';
      return `${name} x${qty}${batch}`;
    })
    .join('; ');

  const expStr = expiresAt ? new Date(expiresAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '30m';

  return [
    `DAWASETU ORDER: ${code}`,
    `MODE: ${String(fulfillment).toUpperCase()}`,
    `SHOP: ${pharmacyName || 'Partner Pharmacy'}`,
    pharmacyAddress ? `ADDR: ${pharmacyAddress}` : null,
    `PATIENT: ${patientName || 'Patient'}`,
    `ITEMS: ${itemLines || 'N/A'}`,
    `PAYABLE: INR ${Number(totalPayable || 0).toFixed(2)}`,
    `VALID TILL: ${expStr}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function renderScannableQrSvg(payloadText, sizePx = 148, collected = false) {
  try {
    if (typeof window !== 'undefined' && typeof window.qrcode === 'function') {
      const qr = window.qrcode(0, 'M');
      qr.addData(String(payloadText || 'DAWASETU'));
      qr.make();
      const count = qr.getModuleCount();
      let rects = '';
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`;
          }
        }
      }
      return `<svg width="${sizePx}" height="${sizePx}" viewBox="-1 -1 ${count + 2} ${count + 2}" shape-rendering="crispEdges" style="background:#fff;display:block;${collected ? 'opacity:0.25;' : ''}" aria-label="Scannable Order QR">${rects}</svg>`;
    }
  } catch {
    // Fallback below if library failed to load
  }

  return `<div style="width:${sizePx}px;height:${sizePx}px;display:grid;place-items:center;border:1px solid #cbd5e1;font-size:11px;color:#475569;text-align:center;padding:8px;">QR Ready</div>`;
}
