import { icon } from '../icons.js';
import { buildOrderQrPayload, renderScannableQrSvg } from '../qrHelper.js';

let leafletMap = null;
let leafletLayerGroup = null;
let qrTimerInterval = null;

const DELIV_I18N = {
  en: {
    heroTitle: 'Genuine Medicines Nearby — Zero MRP Overcharge',
    heroSub: 'Compare local chemists, save with Jan Aushadhi, or lock stock for 30 mins.',
    s1: '1. Tap Need',
    s2: '2. Compare Shops',
    s3: '3. 30m QR / Rider',
    title: 'Hyperlocal Delivery & 30-Min QR Lock',
    pickup: '30-Min QR Pickup',
    delivery: 'DawaSetu Rider',
    preset: 'Load 5-Med Split Test Cart',
    saltDemo: 'Salt Match Demo',
    quickLabel: 'Quick Tap:',
    qFever: 'Fever / Pain',
    qGas: 'Gas / Acidity',
    qSugar: 'Sugar & BP',
    qAntibiotic: 'Antibiotic',
    gpsBtn: 'Use My Live GPS',
    gpsLocating: 'Locating GPS…',
    mrp: 'Printed MRP Total',
    disc: 'Shop Discount (Daytime)',
    nightFee: 'Late-Night Opening Fee (Separate)',
    delivFee: 'Delivery / Rider Fee',
    payable: 'Final Payable Total',
  },
  hi: {
    heroTitle: 'गाँव और कस्बे में सही दवा — प्रिंटेड MRP से ज़्यादा नहीं',
    heroSub: 'नज़दीकी मेडिकल स्टोर देखें, जन औषधि से बचत करें, या 30 मिनट QR लॉक करें।',
    s1: '1. दवा चुनें',
    s2: '2. दुकान देखें',
    s3: '3. QR / राइडर',
    title: 'लोकल डिलीवरी और 30-मिनट QR लॉक',
    pickup: 'खुद लें (30-मि QR)',
    delivery: 'दवासेतु राइडर',
    preset: '5-दवा टेस्ट कार्ट',
    saltDemo: 'सॉल्ट विकल्प देखें',
    quickLabel: 'आसान चुनाव:',
    qFever: 'बुखार / दर्द',
    qGas: 'गैस / एसिडिटी',
    qSugar: 'शुगर और BP',
    qAntibiotic: 'एंटीबायोटिक',
    gpsBtn: 'मेरा लाइव GPS लें',
    gpsLocating: 'GPS खोज रहे हैं…',
    mrp: 'प्रिंटेड MRP कुल',
    disc: 'दुकान की छूट',
    nightFee: 'रात खुलने का शुल्क (अलग)',
    delivFee: 'डिलीवरी / राइडर शुल्क',
    payable: 'कुल देय राशि',
  },
  bn: {
    heroTitle: 'গ্রাম ও মফঃস্বলে আসল ওষুধ — প্রিন্টেড MRP-র বেশি দাম নয়',
    heroSub: 'কাছের ফার্মেসি দেখুন, জন ঔষধিতে সাশ্রয় করুন, বা ৩০ মিনিট QR লক করুন।',
    s1: '১. ওষুধ বাছুন',
    s2: '২. দোকান দেখুন',
    s3: '৩. QR / রাইডার',
    title: 'লোকাল ডেলিভারি ও ৩০-মি QR লক',
    pickup: 'নিজে নেবেন (৩০-মি QR)',
    delivery: 'দাওয়াসেতু রাইডার',
    preset: '৫-ওষুধ টেস্ট কার্ট',
    saltDemo: 'সল্ট বিকল্প দেখুন',
    quickLabel: 'সহজ বাছাই:',
    qFever: 'জ্বর / ব্যথা',
    qGas: 'গ্যাস / অম্বল',
    qSugar: 'সুগার ও প্রেশার',
    qAntibiotic: 'অ্যান্টিবায়োটিক',
    gpsBtn: 'আমার লাইভ GPS নিন',
    gpsLocating: 'GPS খোঁজা হচ্ছে…',
    mrp: 'প্রিন্টেড MRP মোট',
    disc: 'দোকানের ছাড়',
    nightFee: 'রাতের দোকান খোলার ফি (আলাদা)',
    delivFee: 'ডেলিভারি / রাইডার ফি',
    payable: 'মোট দেয় টাকা',
  },
};

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 100) / 100;
}

export function getDeliveryRadiusKm(contextMode) {
  return contextMode === 'day' ? 4 : 14;
}

function getPharmacyAvailableQty(pharmacy, sku) {
  const inv = pharmacy.inventory || {};
  const row = inv[sku];
  if (!row) return 0;
  return Math.max(0, Number(row.qty || 0) - Number(row.reserved || 0));
}

function computePriceBreakdown(items, discountPct, contextMode, fulfillmentMode, distanceKm, riderCount = 1) {
  const mrpTotal = Math.round(
    items.reduce((sum, item) => sum + Number(item.med.mrp || 0) * Number(item.qty || 1), 0)
  );
  const isNight = contextMode !== 'day';
  const effectiveDiscountPct = isNight ? 0 : Number(discountPct || 0);
  const discountAmount = Math.round((mrpTotal * effectiveDiscountPct) / 100);
  const lateNightOpeningFee = isNight && items.length > 0 ? 35 : 0;

  let deliveryFee = 0;
  if (fulfillmentMode === 'delivery' && items.length > 0) {
    const base = distanceKm <= 2.5 ? 25 : distanceKm <= 6 ? 40 : 60;
    deliveryFee = riderCount === 2 ? base + 30 : base;
  }

  const finalPayable = Math.max(0, mrpTotal - discountAmount + lateNightOpeningFee + deliveryFee);
  return { mrpTotal, discountAmount, lateNightOpeningFee, deliveryFee, finalPayable };
}

export function evaluateDeliveryGrid(state) {
  const rawPharmacies = state.data?.pharmacies || [];
  const catalog = state.data?.catalog || [];
  const contextMode = state.data?.meta?.contextMode || 'day';
  const maxRadius = getDeliveryRadiusKm(contextMode);
  const deliv = state.delivery;
  const userLoc = deliv.userLocation;
  const cart = deliv.cart;

  // If user is far (>15 km) from seeded pharmacies, project pharmacies dynamically around their live GPS!
  const anchor = state.data?.locality?.patientAnchor || { lat: 23.5418, lng: 87.2912 };
  const distFromSeed = haversineKm(userLoc, anchor);
  const pharmacies =
    distFromSeed > 15
      ? rawPharmacies.map((ph) => ({
          ...ph,
          lat: Number((userLoc.lat + (ph.lat - anchor.lat)).toFixed(5)),
          lng: Number((userLoc.lng + (ph.lng - anchor.lng)).toFixed(5)),
          locality: ph.ward || ph.area || 'Local Belt',
        }))
      : rawPharmacies.map((ph) => ({
          ...ph,
          locality: ph.locality || ph.ward || ph.area || ph.address || 'Local Area',
        }));

  const catalogBySku = new Map(catalog.map((c) => [c.sku, c]));

  const rankedShops = pharmacies
    .map((ph) => {
      const distanceKm = haversineKm(userLoc, { lat: ph.lat, lng: ph.lng });
      const isNight = contextMode !== 'day';
      const isClosedForMode = (isNight && !ph.open24x7) || distanceKm > maxRadius;

      const matchedItems = [];
      const missingItems = [];
      let minAvail = Infinity;
      let minExpMonths = Infinity;

      for (const item of cart) {
        const avail = isClosedForMode ? 0 : getPharmacyAvailableQty(ph, item.med.sku);
        if (avail >= item.qty) {
          matchedItems.push(item);
          minAvail = Math.min(minAvail, avail);
          const expStr = ph.inventory?.[item.med.sku]?.expiry;
          if (expStr) {
            const months = Math.max(
              1,
              Math.round((new Date(expStr).getTime() - Date.now()) / (30 * 24 * 3600 * 1000))
            );
            minExpMonths = Math.min(minExpMonths, months);
          }
        } else {
          missingItems.push(item);
        }
      }

      const coverageCount = matchedItems.length;
      const totalCartCount = cart.length;
      const coveragePct = totalCartCount > 0 ? Math.round((coverageCount / totalCartCount) * 100) : 0;

      let stockRiskScore = 95;
      if (isClosedForMode || coverageCount === 0) stockRiskScore = 10;
      else if (minExpMonths <= 4) stockRiskScore = 52;
      else if (minAvail <= 3) stockRiskScore = 64;

      const distanceScore = Math.max(5, Math.round(100 - (distanceKm / maxRadius) * 85));
      const discountPct = Number(ph.defaultDiscountPct ?? 8);
      const discountScore = isNight ? 50 : Math.min(100, Math.round((discountPct / 15) * 100));
      const ratingScore = Math.round(((Number(ph.rating || 4.5)) / 5) * 100);

      const overallScore = isClosedForMode
        ? 0
        : Math.round(
            coveragePct * 0.42 +
              distanceScore * 0.24 +
              ratingScore * 0.14 +
              stockRiskScore * 0.12 +
              discountScore * 0.08
          );

      let pinStatus = 'closed';
      if (isClosedForMode) {
        pinStatus = 'closed';
      } else if (cart.length === 0) {
        pinStatus = ph.open24x7 ? 'overnight' : 'full';
      } else if (coverageCount === totalCartCount) {
        pinStatus = isNight && ph.open24x7 ? 'overnight' : 'full';
      } else if (coverageCount > 0) {
        pinStatus = 'partial';
      } else {
        pinStatus = isNight && ph.open24x7 ? 'overnight' : 'closed';
      }

      const pricing = computePriceBreakdown(
        matchedItems,
        discountPct,
        contextMode,
        deliv.fulfillmentMode,
        distanceKm,
        1
      );

      return {
        pharmacy: ph,
        distanceKm,
        matchedItems,
        missingItems,
        coverageCount,
        totalCartCount,
        coveragePct,
        isClosedForMode,
        overallScore,
        scoreBreakdown: {
          coverage: coveragePct,
          distance: distanceScore,
          discount: discountScore,
          rating: ratingScore,
          stockRisk: stockRiskScore,
        },
        pricing,
        pinStatus,
        discountPct,
      };
    })
    .sort((a, b) => b.overallScore - a.overallScore || a.distanceKm - b.distanceKm);

  const riderLoc =
    distFromSeed > 15
      ? { lat: userLoc.lat - 0.008, lng: userLoc.lng + 0.009 }
      : deliv.riderLocation;
  const eligible = rankedShops.filter((s) => !s.isClosedForMode && s.coverageCount > 0);
  const splitPlans = [];

  if (cart.length >= 2) {
    for (let i = 0; i < eligible.length; i++) {
      for (let j = i + 1; j < eligible.length; j++) {
        const a = eligible[i];
        const b = eligible[j];
        if (a.coverageCount === cart.length || b.coverageCount === cart.length) continue;

        const aSet = new Set(a.matchedItems.map((m) => m.med.sku));
        const bSet = new Set(b.matchedItems.map((m) => m.med.sku));
        const union = new Set([...aSet, ...bSet]);
        if (union.size < cart.length) continue;

        const shopAItems = [];
        const shopBItems = [];
        for (const item of cart) {
          if (aSet.has(item.med.sku)) shopAItems.push(item);
          else if (bSet.has(item.med.sku)) shopBItems.push(item);
        }
        if (!shopAItems.length || !shopBItems.length) continue;

        const rToA = haversineKm(riderLoc, { lat: a.pharmacy.lat, lng: a.pharmacy.lng });
        const aToB = haversineKm(
          { lat: a.pharmacy.lat, lng: a.pharmacy.lng },
          { lat: b.pharmacy.lat, lng: b.pharmacy.lng }
        );
        const bToU = haversineKm({ lat: b.pharmacy.lat, lng: b.pharmacy.lng }, userLoc);

        const singleRiderDistanceKm = Math.round((rToA + aToB + bToU) * 100) / 100;
        const twoRiderDistanceKm = Math.round((a.distanceKm + b.distanceKm) * 100) / 100;

        const weightedDiscount =
          contextMode !== 'day'
            ? 0
            : Math.round(
                (a.discountPct * shopAItems.length + b.discountPct * shopBItems.length) / cart.length
              );

        const singleRiderPricing = computePriceBreakdown(
          cart,
          weightedDiscount,
          contextMode,
          deliv.fulfillmentMode,
          singleRiderDistanceKm,
          1
        );
        const twoRiderPricing = computePriceBreakdown(
          cart,
          weightedDiscount,
          contextMode,
          deliv.fulfillmentMode,
          twoRiderDistanceKm,
          2
        );

        if (contextMode !== 'day') {
          singleRiderPricing.lateNightOpeningFee = 55;
          singleRiderPricing.finalPayable += 20;
          twoRiderPricing.lateNightOpeningFee = 70;
          twoRiderPricing.finalPayable += 35;
        }

        splitPlans.push({
          id: `${a.pharmacy.id}__${b.pharmacy.id}`,
          shopA: a,
          shopB: b,
          shopAItems,
          shopBItems,
          singleRiderDistanceKm,
          twoRiderDistanceKm,
          singleRiderPricing,
          twoRiderPricing,
        });
      }
    }
  }

  splitPlans.sort((x, y) => x.singleRiderDistanceKm - y.singleRiderDistanceKm);

  return { rankedShops, splitPlans, catalogBySku, maxRadius };
}

function renderPriceBox(pricing, contextMode, fulfillmentMode, lang = 'en') {
  const isNight = contextMode !== 'day';
  const t = DELIV_I18N[lang] || DELIV_I18N.en;
  return `
    <div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:12px;">
      <div style="display:flex;justify-content:space-between;color:#475569;margin-bottom:4px;">
        <span>${t.mrp}</span>
        <strong>₹${pricing.mrpTotal}</strong>
      </div>
      ${
        !isNight && pricing.discountAmount > 0
          ? `<div style="display:flex;justify-content:space-between;color:#059669;margin-bottom:4px;">
              <span>${t.disc}</span>
              <strong>-₹${pricing.discountAmount}</strong>
            </div>`
          : ''
      }
      ${
        isNight && pricing.lateNightOpeningFee > 0
          ? `<div style="display:flex;justify-content:space-between;color:#4338ca;margin-bottom:4px;">
              <span>${t.nightFee}</span>
              <strong>+₹${pricing.lateNightOpeningFee}</strong>
            </div>`
          : ''
      }
      ${
        fulfillmentMode === 'delivery'
          ? `<div style="display:flex;justify-content:space-between;color:#475569;margin-bottom:4px;">
              <span>${t.delivFee}</span>
              <strong>+₹${pricing.deliveryFee}</strong>
            </div>`
          : ''
      }
      <div style="display:flex;justify-content:space-between;border-top:1px solid #cbd5e1;padding-top:6px;margin-top:4px;font-size:13px;font-weight:700;color:#0f172a;">
        <span>${t.payable}</span>
        <span style="color:#0f766e;">₹${pricing.finalPayable}</span>
      </div>
    </div>
  `;
}

function renderQrSvg(value, collected) {
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let rects = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const tl = r < 7 && c < 7;
      const tr = r < 7 && c >= size - 7;
      const bl = r >= size - 7 && c < 7;
      let fill = false;
      if (tl || tr || bl) {
        const lr = bl ? r - (size - 7) : r;
        const lc = tr ? c - (size - 7) : c;
        fill = lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        const seed = (hash ^ (r * 31 + c * 17)) >>> 0;
        fill = seed % 3 !== 0;
      }
      if (fill) rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a" rx="0.12"/>`;
    }
  }
  return `<svg width="148" height="148" viewBox="0 0 ${size} ${size}" style="${collected ? 'opacity:0.25;' : ''}">${rects}</svg>`;
}

export function renderDeliveryView(state) {
  const deliv = state.delivery;
  const lang = deliv.lang || 'en';
  const t = DELIV_I18N[lang] || DELIV_I18N.en;
  const catalog = state.data?.catalog || [];
  const contextMode = state.data?.meta?.contextMode || 'day';
  const isNight = contextMode !== 'day';

  const { rankedShops, splitPlans, maxRadius } = evaluateDeliveryGrid(state);

  const fullShops = rankedShops.filter((s) => !s.isClosedForMode && s.coverageCount === deliv.cart.length && deliv.cart.length > 0);
  const bestSingle = fullShops[0] || null;
  const bestSplit = splitPlans[0] || null;

  // Determine active route
  let activeRoute = deliv.selectedRoute;
  if (!activeRoute) {
    if (bestSingle) activeRoute = { type: 'single', shopId: bestSingle.pharmacy.id };
    else if (bestSplit) activeRoute = { type: 'split', shopAId: bestSplit.shopA.pharmacy.id, shopBId: bestSplit.shopB.pharmacy.id, riderMode: deliv.splitRiderMode };
  }

  const q = (deliv.searchQuery || '').trim().toLowerCase();
  const useRemote = q.length >= 2 && (deliv.remoteSearchResults || []).length > 0;
  const suggestions = deliv.searchOpen
    ? useRemote
      ? deliv.remoteSearchResults
      : catalog
          .filter(
            (m) =>
              !q ||
              m.brandName.toLowerCase().includes(q) ||
              m.composition.toLowerCase().includes(q) ||
              m.dosageForm.toLowerCase().includes(q)
          )
          .slice(0, 8)
    : [];

  // Chemical alternative check for inspected SKU
  let altCardHtml = '';
  if (deliv.inspectOutOfStockSku) {
    const orig = catalog.find((m) => m.sku === deliv.inspectOutOfStockSku);
    if (orig) {
      const alts = catalog.filter(
        (m) => m.sku !== orig.sku && m.saltKey === orig.saltKey && m.dosageForm === orig.dosageForm
      );
      altCardHtml = `
        <div class="card" style="margin-top:10px;border:1px solid #fcd34d;background:#fffbeb;padding:12px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
            <div>
              <strong style="font-size:12px;color:#78350f;">Same Chemical Composition Found</strong>
              <div style="font-size:11px;color:#92400e;">${orig.brandName} (${orig.composition} | ${orig.dosageForm})</div>
            </div>
            <span class="badge badge-warn">Subject to Pharmacist Verification</span>
          </div>
          <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
            ${
              alts.length
                ? alts
                    .map(
                      (a) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;background:#fff;border:1px solid #fde68a;border-radius:8px;padding:7px 10px;">
                    <div>
                      <strong style="font-size:12px;">${a.brandName}</strong>
                      ${a.tier === 'jan_aushadhi' ? '<span class="badge badge-ok" style="margin-left:6px;">Jan Aushadhi</span>' : ''}
                      <div style="font-size:11px;color:#64748b;">${a.composition} · MRP ₹${a.mrp}</div>
                    </div>
                    <button class="btn btn-primary btn-xs" data-deliv-add-sku="${a.sku}" data-deliv-sub-from="${orig.sku}">+ Substitute</button>
                  </div>`
                    )
                    .join('')
                : `<div style="font-size:11px;color:#92400e;">No direct salt substitute in catalog. <button class="btn btn-xs" data-deliv-waitlist-sku="${orig.sku}">Notify When Available</button></div>`
            }
          </div>
        </div>
      `;
    }
  }

  const qr = deliv.qrReservation;
  const qrModalHtml = qr
    ? `
      <div class="deliv-modal-backdrop" id="deliv-qr-modal">
        <div class="deliv-modal-card">
          <div style="background:#0f766e;color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-weight:700;font-size:14px;">30-Minute QR Stock Soft-Lock</div>
              <div style="font-size:11px;opacity:0.85;">Live Hold ID: ${qr.bookingId} · Stock moved to reserved_qty</div>
            </div>
            <button class="btn btn-xs" id="deliv-qr-close" style="background:rgba(255,255,255,0.2);color:#fff;border:none;">✕</button>
          </div>
          <div style="padding:18px;">
            <div style="display:flex;justify-content:space-between;align-items:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 14px;">
              <div>
                <div style="font-size:11px;color:#64748b;">Booking Code</div>
                <strong style="font-family:monospace;font-size:14px;">${qr.bookingId}</strong>
              </div>
              <div style="text-align:right;">
                <div style="font-size:11px;color:#64748b;">${qr.status === 'COLLECTED' ? 'Status' : 'Hold Expires In'}</div>
                <strong id="deliv-qr-countdown" style="font-family:monospace;font-size:15px;color:${qr.status === 'COLLECTED' ? '#059669' : '#d97706'};">
                  ${qr.status === 'COLLECTED' ? 'COLLECTED ✓' : '30:00'}
                </strong>
              </div>
            </div>

            <div style="margin:14px 0;text-align:center;">
              <div style="display:inline-block;padding:10px;border:2px solid #e2e8f0;border-radius:14px;background:#fff;">
                ${renderScannableQrSvg(
                  buildOrderQrPayload({
                    code: qr.bookingId,
                    pharmacyName: qr.pharmacy.name,
                    pharmacyAddress: qr.pharmacy.address,
                    patientName: state.authUser?.name || state.patientName || 'Patient',
                    items: qr.items,
                    totalPayable: qr.pricing.finalPayable,
                    expiresAt: qr.expiresAt,
                    fulfillment: 'pickup',
                  }),
                  156,
                  qr.status === 'COLLECTED'
                )}
              </div>
              <div style="font-size:11px;color:#64748b;margin-top:6px;">Scan with phone/rider app for full shop, item &amp; ₹${qr.pricing.finalPayable} details</div>
              <div style="display:flex;justify-content:center;gap:8px;margin-top:8px;">
                <button type="button" class="btn btn-xs" data-copy-qr="${encodeURIComponent(
                  buildOrderQrPayload({
                    code: qr.bookingId,
                    pharmacyName: qr.pharmacy.name,
                    pharmacyAddress: qr.pharmacy.address,
                    patientName: state.authUser?.name || state.patientName || 'Patient',
                    items: qr.items,
                    totalPayable: qr.pricing.finalPayable,
                    expiresAt: qr.expiresAt,
                    fulfillment: 'pickup',
                  })
                )}">Copy QR Details</button>
                <a class="btn btn-xs" href="https://wa.me/?text=${encodeURIComponent(
                  buildOrderQrPayload({
                    code: qr.bookingId,
                    pharmacyName: qr.pharmacy.name,
                    pharmacyAddress: qr.pharmacy.address,
                    patientName: state.authUser?.name || state.patientName || 'Patient',
                    items: qr.items,
                    totalPayable: qr.pricing.finalPayable,
                    expiresAt: qr.expiresAt,
                    fulfillment: 'pickup',
                  })
                )}" target="_blank" rel="noreferrer">Send via WhatsApp</a>
              </div>
            </div>

            ${renderPriceBox(qr.pricing, contextMode, 'pickup')}

            <div style="display:flex;gap:8px;margin-top:14px;">
              ${
                qr.status !== 'COLLECTED'
                  ? `<button class="btn btn-primary" style="flex:1;" id="deliv-qr-scan-btn">Simulate Pharmacist QR Scan</button>`
                  : `<div style="flex:1;text-align:center;padding:8px;border-radius:8px;background:#ecfdf5;color:#059669;font-weight:700;font-size:12px;">Handed Over &amp; Verified</div>`
              }
              <a class="btn" href="https://www.openstreetmap.org/directions?to=${qr.pharmacy.lat}%2C${qr.pharmacy.lng}" target="_blank" rel="noreferrer">Directions</a>
            </div>
          </div>
        </div>
      </div>
    `
    : '';

  const activeTrackingJob = (state.deliveryJobs || []).find((j) => j.status !== 'DELIVERED') || null;
  const trackingBannerHtml = activeTrackingJob
    ? `<div class="card" style="border:1.5px solid #0f766e;background:#f0fdfa;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <div>
          <strong style="font-size:13px;color:#0f766e;">Live Rider GPS Tracking · #${activeTrackingJob.id}</strong>
          <div style="font-size:12px;color:#334155;">
            Rider <strong>${activeTrackingJob.riderName}</strong> (${activeTrackingJob.riderPhone}) · Status: <strong>${activeTrackingJob.status}</strong> · Live GPS: ${activeTrackingJob.riderLat.toFixed(4)}, ${activeTrackingJob.riderLng.toFixed(4)}
          </div>
        </div>
        <span class="badge badge-ok">En Route</span>
      </div>`
    : '';

  return `
    ${trackingBannerHtml}
    <div class="deliv-hero-strip deliv-animate-in">
      <div>
        <div style="font-size:14px;font-weight:800;color:#0f172a;">${t.heroTitle}</div>
        <div style="font-size:12px;color:#475569;margin-top:2px;">${t.heroSub}</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
        <span class="deliv-step-pill">${t.s1}</span>
        <span style="color:#94a3b8;">→</span>
        <span class="deliv-step-pill">${t.s2}</span>
        <span style="color:#94a3b8;">→</span>
        <span class="deliv-step-pill" style="background:#fffbeb;border-color:#fcd34d;color:#92400e;">${t.s3}</span>
      </div>
    </div>
    <div class="delivery-split-grid deliv-animate-in">
      <!-- LEFT PANEL: Search, Cart & Smart Ranking -->
      <div style="display:flex;flex-direction:column;gap:14px;">
        <!-- Fulfillment & Quick Preset Card -->
        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
              <h2 style="margin:0;font-size:15px;">${t.title}</h2>
              <p style="margin:2px 0 0;font-size:12px;color:var(--muted);">
                ${isNight ? `Night/Urgent Mode: 24×7 pharmacies within ${maxRadius} km · Strict MRP + ₹35 fee` : `Daytime Mode: Local belt within ${maxRadius} km`}
              </p>
            </div>
            <div class="mode-switch" role="group" aria-label="Fulfillment Mode">
              <button class="mode-btn ${deliv.fulfillmentMode === 'pickup' ? 'active' : ''}" data-deliv-fulfill="pickup">
                <span data-icon="qr"></span><span>${t.pickup}</span>
              </button>
              <button class="mode-btn ${deliv.fulfillmentMode === 'delivery' ? 'active' : ''}" data-deliv-fulfill="delivery">
                <span data-icon="bike"></span><span>${t.delivery}</span>
              </button>
            </div>
          </div>

          <!-- Search + Test Cart -->
          <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
            <div style="position:relative;flex:1;min-width:220px;">
              <input
                type="text"
                id="deliv-med-search"
                class="input"
                value="${deliv.searchQuery || ''}"
                placeholder="Search brand or salt (Taxim-O, Pan-D, Telma-AM, Metformin)..."
                autocomplete="off"
              />
              ${
                deliv.searchOpen
                  ? `<div class="deliv-search-dropdown">
                      ${
                        deliv.remoteSearchLoading
                          ? `<div style="padding:8px 10px;font-size:11px;color:#0f766e;font-weight:600;">Searching Supabase catalog…</div>`
                          : useRemote
                            ? `<div style="padding:4px 10px;font-size:10px;font-weight:700;color:#0f766e;text-transform:uppercase;">Live Supabase Catalog (${suggestions.length})</div>`
                            : ''
                      }
                      ${
                        suggestions.length
                          ? suggestions
                              .map(
                                (m) => `
                            <button type="button" class="deliv-search-item" data-deliv-add-sku="${m.sku}">
                              <div>
                                <strong style="font-size:12px;">${m.brandName}</strong>
                                <span class="badge" style="margin-left:4px;">${m.dosageForm} ${m.releaseProfile || ''}</span>
                                <div style="font-size:11px;color:#64748b;">${m.composition}</div>
                              </div>
                              <div style="text-align:right;">
                                <strong style="font-size:12px;">₹${m.mrp}</strong>
                                <div style="font-size:10px;color:#0f766e;">+ Add</div>
                              </div>
                            </button>`
                              )
                              .join('')
                          : `<div style="padding:10px;font-size:12px;color:#64748b;">No matching medicines.</div>`
                      }
                    </div>`
                  : ''
              }
            </div>
            <button class="btn btn-primary btn-sm" id="deliv-load-preset">
              <span data-icon="sparkles"></span> ${t.preset}
            </button>
            <button class="btn btn-sm" id="deliv-test-salt-alt" title="Test Chemical Composition Substitute">
              ${t.saltDemo}
            </button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px;font-size:11px;">
            <span style="color:#64748b;font-weight:600;">${t.quickLabel}</span>
            <button type="button" class="btn btn-xs" data-deliv-add-sku="PARA650-BR1">+ ${t.qFever}</button>
            <button type="button" class="btn btn-xs" data-deliv-add-sku="PANDSR-BR1">+ ${t.qGas}</button>
            <button type="button" class="btn btn-xs" data-deliv-add-sku="TELMA-AM-BR1">+ ${t.qSugar}</button>
            <button type="button" class="btn btn-xs" data-deliv-add-sku="CEF200-BR1">+ ${t.qAntibiotic}</button>
          </div>

          ${altCardHtml}

          <!-- Cart Items -->
          <div style="margin-top:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px;">
              <strong>Prescription Cart (${deliv.cart.length} items)</strong>
              ${
                deliv.cart.length
                  ? `<button class="btn btn-xs" id="deliv-clear-cart">Clear Cart</button>`
                  : ''
              }
            </div>
            ${
              deliv.cart.length === 0
                ? `<div style="padding:14px;border:1px dashed var(--border);border-radius:10px;text-align:center;font-size:12px;color:var(--muted);">
                    Cart is empty. Click <strong>Load 5-Med Split Test Cart</strong> or search above.
                  </div>`
                : `<div style="display:flex;flex-direction:column;gap:6px;">
                    ${deliv.cart
                      .map(
                        (item) => `
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2,#f8fafc);">
                        <div style="min-width:0;">
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            <strong style="font-size:12px;">${item.med.brandName}</strong>
                            <span class="badge">${item.med.dosageForm}</span>
                            ${item.med.schedule && item.med.schedule !== 'OTC' ? `<span class="badge badge-warn">Sch ${item.med.schedule}</span>` : ''}
                            ${item.med.coldChain ? `<span class="badge">2–8°C</span>` : ''}
                          </div>
                          <div style="font-size:11px;color:var(--muted);">${item.med.composition} · MRP ₹${item.med.mrp}</div>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                          <button class="btn btn-xs" data-deliv-qty="${item.med.sku}:-1">-</button>
                          <strong style="font-size:12px;min-width:16px;text-align:center;">${item.qty}</strong>
                          <button class="btn btn-xs" data-deliv-qty="${item.med.sku}:1">+</button>
                          <button class="btn btn-xs" data-deliv-rm="${item.med.sku}" title="Remove">✕</button>
                        </div>
                      </div>`
                      )
                      .join('')}
                  </div>`
            }
          </div>
        </section>

        <!-- Option A: Single Shop -->
        ${
          bestSingle
            ? `<section class="card" style="cursor:pointer;border:2px solid ${
                activeRoute?.type === 'single' && activeRoute.shopId === bestSingle.pharmacy.id
                  ? '#0f766e'
                  : '#a7f3d0'
              };" data-deliv-select-single="${bestSingle.pharmacy.id}">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
                  <div>
                    <span class="badge badge-ok">Option A · Single Shop (${bestSingle.coverageCount}/${bestSingle.totalCartCount}) · Lowest Fuel</span>
                    <h3 style="margin:6px 0 2px;font-size:15px;">${bestSingle.pharmacy.name}</h3>
                    <div style="font-size:12px;color:var(--muted);">${bestSingle.distanceKm} km · ${bestSingle.pharmacy.locality} · ${bestSingle.pharmacy.rating || 4.7}★</div>
                  </div>
                  <span class="badge">Score ${bestSingle.overallScore}/100</span>
                </div>
                <div class="deliv-score-grid">
                  ${[
                    ['Coverage', bestSingle.scoreBreakdown.coverage],
                    ['Distance', bestSingle.scoreBreakdown.distance],
                    ['Discount', bestSingle.scoreBreakdown.discount],
                    ['Rating', bestSingle.scoreBreakdown.rating],
                    ['Safety', bestSingle.scoreBreakdown.stockRisk],
                  ]
                    .map(
                      ([lbl, val]) => `
                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>${lbl}</span><strong>${val}</strong></div>
                      <div class="deliv-score-bar-track"><div class="deliv-score-bar-fill" style="width:${val}%;"></div></div>
                    </div>`
                    )
                    .join('')}
                </div>
                ${renderPriceBox(bestSingle.pricing, contextMode, deliv.fulfillmentMode)}
                <div style="display:flex;justify-content:flex-end;margin-top:10px;">
                  ${
                    deliv.fulfillmentMode === 'pickup'
                      ? `<button class="btn btn-primary btn-sm" data-deliv-lock-qr="${bestSingle.pharmacy.id}">Lock Stock (30 Min QR)</button>`
                      : `<button class="btn btn-primary btn-sm" data-deliv-dispatch="${bestSingle.pharmacy.id}|${bestSingle.pharmacy.name}|${bestSingle.pricing.finalPayable}|${bestSingle.pharmacy.lat}|${bestSingle.pharmacy.lng}|${bestSingle.pharmacy.address || bestSingle.pharmacy.locality}">Dispatch DawaSetu Rider</button>`
                  }
                </div>
              </section>`
            : ''
        }

        <!-- Option B: 2-Shop Split Order -->
        ${
          bestSplit
            ? `<section class="card" style="cursor:pointer;border:2px solid ${
                activeRoute?.type === 'split' ? '#d97706' : '#fde68a'
              };" data-deliv-select-split="${bestSplit.shopA.pharmacy.id}|${bestSplit.shopB.pharmacy.id}">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                  <span class="badge badge-warn">Option B · 2-Shop Split (${bestSplit.shopAItems.length} in Shop A + ${bestSplit.shopBItems.length} in Shop B)</span>
                  <span class="badge">Route: ${
                    deliv.splitRiderMode === 'single_rider'
                      ? bestSplit.singleRiderDistanceKm
                      : bestSplit.twoRiderDistanceKm
                  } km</span>
                </div>

                <div class="grid-2" style="margin-top:10px;gap:8px;">
                  <div style="padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--surface-2,#f8fafc);">
                    <strong style="font-size:12px;">Shop A: ${bestSplit.shopA.pharmacy.name}</strong>
                    <div style="font-size:11px;color:var(--muted);">${bestSplit.shopA.distanceKm} km · ${bestSplit.shopAItems.map((i) => i.med.brandName).join(', ')}</div>
                  </div>
                  <div style="padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--surface-2,#f8fafc);">
                    <strong style="font-size:12px;">Shop B: ${bestSplit.shopB.pharmacy.name}</strong>
                    <div style="font-size:11px;color:var(--muted);">${bestSplit.shopB.distanceKm} km · ${bestSplit.shopBItems.map((i) => i.med.brandName).join(', ')}</div>
                  </div>
                </div>

                <div class="grid-2" style="margin-top:10px;gap:8px;">
                  <button type="button" class="btn btn-sm ${deliv.splitRiderMode === 'single_rider' ? 'btn-primary' : ''}" data-deliv-rider-mode="single_rider">
                    1 Rider (Shop A → B → You) · Recommended
                  </button>
                  <button type="button" class="btn btn-sm ${deliv.splitRiderMode === 'two_riders' ? 'btn-primary' : ''}" data-deliv-rider-mode="two_riders">
                    2 Riders (Parallel Pickup) · Urgent
                  </button>
                </div>

                ${renderPriceBox(
                  deliv.splitRiderMode === 'single_rider'
                    ? bestSplit.singleRiderPricing
                    : bestSplit.twoRiderPricing,
                  contextMode,
                  deliv.fulfillmentMode
                )}

                <div style="display:flex;justify-content:flex-end;margin-top:10px;">
                  ${
                    deliv.fulfillmentMode === 'pickup'
                      ? `<button class="btn btn-primary btn-sm" data-deliv-lock-qr="${bestSplit.shopA.pharmacy.id}">Lock Shop A (30 Min QR)</button>`
                      : `<button class="btn btn-primary btn-sm" data-deliv-dispatch="${bestSplit.shopA.pharmacy.id}|${bestSplit.shopA.pharmacy.name} + ${bestSplit.shopB.pharmacy.name}|${
                          deliv.splitRiderMode === 'single_rider'
                            ? bestSplit.singleRiderPricing.finalPayable
                            : bestSplit.twoRiderPricing.finalPayable
                        }|${bestSplit.shopA.pharmacy.lat}|${bestSplit.shopA.pharmacy.lng}|${bestSplit.shopA.pharmacy.address || bestSplit.shopA.pharmacy.locality}">Dispatch ${deliv.splitRiderMode === 'single_rider' ? '1 Rider' : '2 Riders'}</button>`
                  }
                </div>
              </section>`
            : ''
        }

        ${
          deliv.cart.length > 0 && !bestSingle && !bestSplit
            ? `<section class="card" style="border:1px solid #fecaca;background:#fef2f2;">
                <strong style="font-size:13px;color:#991b1b;">No Single or 2-Shop Combination Covers All ${deliv.cart.length} Items</strong>
                <p style="font-size:12px;color:#b91c1c;margin:4px 0 8px;">Switch to Night/Urgent Mode (14 km radius) or drop a Waitlist Request.</p>
                <button class="btn btn-sm" data-deliv-waitlist-sku="${deliv.cart[0].med.sku}">Notify When Available / Drop Morning Request</button>
              </section>`
            : ''
        }
      </div>

      <!-- RIGHT PANEL: Interactive Leaflet OpenStreetMap -->
      <div class="delivery-map-sticky">
        <div id="delivery-leaflet-map" class="delivery-map-canvas"></div>
        <div style="position:absolute;top:12px;left:52px;z-index:450;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <button type="button" id="deliv-use-gps" class="btn btn-primary btn-xs" style="box-shadow:0 2px 8px rgba(15,23,42,0.18);">
            <span data-icon="mapPin"></span>
            <span>${deliv.gpsStatus === 'locating' ? t.gpsLocating : t.gpsBtn}</span>
          </button>
          ${
            deliv.userLocation.source === 'gps'
              ? `<span style="background:rgba(255,255,255,0.95);border:1px solid #cbd5e1;border-radius:8px;padding:4px 8px;font-size:11px;font-weight:600;color:#0f766e;">
                  GPS ±${Math.round(deliv.userLocation.accuracy || 25)}m (${deliv.userLocation.lat.toFixed(4)}, ${deliv.userLocation.lng.toFixed(4)})
                </span>
                <button type="button" id="deliv-reset-anchor" class="btn btn-xs" style="background:rgba(255,255,255,0.95);">
                  Reset to Demo Grid
                </button>`
              : ''
          }
        </div>
        <div class="delivery-radius-pill">
          Radius: <span style="color:${isNight ? '#4338ca' : '#0f766e'};">${maxRadius} km (${isNight ? 'Night/Urgent' : 'Day'})</span>
        </div>
        <div class="delivery-map-legend">
          <span><span class="legend-dot" style="background:#2563eb;"></span>You (Drag Pin)</span>
          <span><span class="legend-dot" style="background:#059669;"></span>Full Stock</span>
          <span><span class="legend-dot" style="background:#d97706;"></span>Partial</span>
          <span><span class="legend-dot" style="background:#4338ca;"></span>24×7 Night</span>
          <span><span class="legend-dot" style="background:#64748b;"></span>Closed / Out</span>
        </div>
      </div>
    </div>
    ${qrModalHtml}
  `;
}

export function mountDeliveryMap(state, callbacks) {
  const container = document.getElementById('delivery-leaflet-map');
  if (!container || typeof window.L === 'undefined') return;

  const L = window.L;
  const deliv = state.delivery;
  const contextMode = state.data?.meta?.contextMode || 'day';
  const maxRadius = getDeliveryRadiusKm(contextMode);
  const { rankedShops, splitPlans } = evaluateDeliveryGrid(state);

  const fullShops = rankedShops.filter((s) => !s.isClosedForMode && s.coverageCount === deliv.cart.length && deliv.cart.length > 0);
  const bestSingle = fullShops[0] || null;
  const bestSplit = splitPlans[0] || null;

  let activeRoute = deliv.selectedRoute;
  if (!activeRoute) {
    if (bestSingle) activeRoute = { type: 'single', shopId: bestSingle.pharmacy.id };
    else if (bestSplit) activeRoute = { type: 'split', shopAId: bestSplit.shopA.pharmacy.id, shopBId: bestSplit.shopB.pharmacy.id, riderMode: deliv.splitRiderMode };
  }

  // Re-create map if container changed
  if (leafletMap) {
    leafletMap.remove();
    leafletMap = null;
  }

  const zoom = contextMode === 'day' ? 13 : 11;
  leafletMap = L.map(container, { scrollWheelZoom: true }).setView(
    [deliv.userLocation.lat, deliv.userLocation.lng],
    zoom
  );

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(leafletMap);

  leafletLayerGroup = L.layerGroup().addTo(leafletMap);

  // Search Radius Circle
  L.circle([deliv.userLocation.lat, deliv.userLocation.lng], {
    radius: maxRadius * 1000,
    color: contextMode === 'day' ? '#0f766e' : '#4338ca',
    fillColor: contextMode === 'day' ? '#14b8a6' : '#6366f1',
    fillOpacity: 0.08,
    weight: 1.5,
    dashArray: '6 4',
  }).addTo(leafletLayerGroup);

  // GPS Accuracy Circle when real browser GPS is active
  if (deliv.userLocation.source === 'gps' && deliv.userLocation.accuracy) {
    L.circle([deliv.userLocation.lat, deliv.userLocation.lng], {
      radius: Math.min(deliv.userLocation.accuracy, 500),
      color: '#2563eb',
      fillColor: '#3b82f6',
      fillOpacity: 0.16,
      weight: 1,
    }).addTo(leafletLayerGroup);
  }

  // Draggable User Pin
  const userIcon = L.divIcon({
    className: 'custom-user-pin',
    html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <div class="user-pulse-ring" style="position:absolute;width:28px;height:28px;border-radius:9999px;background:rgba(37,99,235,0.35);"></div>
      <div style="position:relative;width:15px;height:15px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

  const userMarker = L.marker([deliv.userLocation.lat, deliv.userLocation.lng], {
    icon: userIcon,
    draggable: true,
  }).addTo(leafletLayerGroup);

  userMarker.bindPopup('<strong>Your Location</strong><br/>Drag pin anywhere to test live radius &amp; distance.');
  userMarker.on('dragend', (e) => {
    const pos = e.target.getLatLng();
    callbacks.onUserDrag({
      lat: Math.round(pos.lat * 10000) / 10000,
      lng: Math.round(pos.lng * 10000) / 10000,
    });
  });

  const posU = [deliv.userLocation.lat, deliv.userLocation.lng];
  const anchor = state.data?.locality?.patientAnchor || { lat: 23.5418, lng: 87.2912 };
  const isRemoteGps = haversineKm(deliv.userLocation, anchor) > 15;
  const activeTrackingJob = (state.deliveryJobs || []).find((j) => j.status !== 'DELIVERED') || null;
  const activeRiderLoc = activeTrackingJob
    ? { lat: activeTrackingJob.riderLat, lng: activeTrackingJob.riderLng }
    : isRemoteGps
      ? { lat: deliv.userLocation.lat - 0.008, lng: deliv.userLocation.lng + 0.009 }
      : deliv.riderLocation;
  const posR = [activeRiderLoc.lat, activeRiderLoc.lng];

  // Rider Pin & Polylines
  const shopMap = new Map(rankedShops.map((s) => [s.pharmacy.id, s]));
  if (activeRoute) {

    if (deliv.fulfillmentMode === 'delivery' || activeRoute.type === 'split') {
      const rIcon = L.divIcon({
        className: 'custom-rider-pin',
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#0f172a;border:2px solid #fff;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;">R</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      L.marker(posR, { icon: rIcon }).addTo(leafletLayerGroup).bindTooltip('DawaSetu Rider');
    }

    if (activeRoute.type === 'single') {
      const s = shopMap.get(activeRoute.shopId);
      if (s) {
        const posS = [s.pharmacy.lat, s.pharmacy.lng];
        if (deliv.fulfillmentMode === 'pickup') {
          L.polyline([posU, posS], { color: '#0f766e', weight: 4, dashArray: '8 6' })
            .addTo(leafletLayerGroup)
            .bindTooltip(`${s.distanceKm} km`, { permanent: true, direction: 'center' });
        } else {
          L.polyline([posR, posS], { color: '#0f766e', weight: 4, dashArray: '6 6' }).addTo(leafletLayerGroup);
          L.polyline([posS, posU], { color: '#0f766e', weight: 4 })
            .addTo(leafletLayerGroup)
            .bindTooltip(`${s.distanceKm} km`, { permanent: true, direction: 'center' });
        }
      }
    } else if (activeRoute.type === 'split') {
      const a = shopMap.get(activeRoute.shopAId);
      const b = shopMap.get(activeRoute.shopBId);
      if (a && b) {
        const posA = [a.pharmacy.lat, a.pharmacy.lng];
        const posB = [b.pharmacy.lat, b.pharmacy.lng];
        if (activeRoute.riderMode === 'single_rider') {
          L.polyline([posR, posA], { color: '#0f766e', weight: 4, dashArray: '6 6' }).addTo(leafletLayerGroup);
          L.polyline([posA, posB], { color: '#0f766e', weight: 4 }).addTo(leafletLayerGroup);
          L.polyline([posB, posU], { color: '#0f766e', weight: 4 })
            .addTo(leafletLayerGroup)
            .bindTooltip('Shop A → Shop B → You', { permanent: true, direction: 'center' });
        } else {
          L.polyline([posA, posU], { color: '#0f766e', weight: 4, dashArray: '7 5' }).addTo(leafletLayerGroup);
          L.polyline([posB, posU], { color: '#d97706', weight: 4, dashArray: '7 5' }).addTo(leafletLayerGroup);
        }
      }
    }
  }

  // Pharmacy Markers
  const pinColors = {
    full: '#059669',
    partial: '#d97706',
    overnight: '#4338ca',
    closed: '#64748b',
  };

  for (const s of rankedShops) {
    const bg = pinColors[s.pinStatus] || '#64748b';
    const phIcon = L.divIcon({
      className: 'custom-ph-pin',
      html: `<div style="width:30px;height:30px;border-radius:9999px;background:${bg};border:2.5px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;color:#fff;">
        ${s.pinStatus === 'overnight' ? '☾' : '+'}
      </div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -16],
    });

    const m = L.marker([s.pharmacy.lat, s.pharmacy.lng], { icon: phIcon }).addTo(leafletLayerGroup);
    m.bindPopup(`
      <div style="min-width:210px;font-size:12px;">
        <strong>${s.pharmacy.name}</strong>
        <div style="font-size:11px;color:#64748b;">${s.pharmacy.locality} · ${s.distanceKm} km</div>
        <div style="margin-top:6px;display:flex;justify-content:space-between;font-size:11px;">
          <span>Rating: <strong>${s.pharmacy.rating || 4.7}★</strong></span>
          <span>Coverage: <strong style="color:#0f766e;">${s.coverageCount}/${s.totalCartCount}</strong></span>
        </div>
        <div style="margin-top:4px;font-size:11px;color:#475569;">
          ${s.isClosedForMode ? 'Closed / Out of Radius' : s.pharmacy.open24x7 ? '24×7 Open · MRP Only at Night' : `Open · ${s.discountPct}% Day Discount`}
        </div>
      </div>
    `);
  }

  // Ensure QR countdown ticks if open
  if (qrTimerInterval) clearInterval(qrTimerInterval);
  if (deliv.qrReservation && deliv.qrReservation.status !== 'COLLECTED') {
    qrTimerInterval = setInterval(() => {
      const el = document.getElementById('deliv-qr-countdown');
      if (!el || !deliv.qrReservation) return;
      const secs = Math.max(0, Math.floor((deliv.qrReservation.expiresAt - Date.now()) / 1000));
      const mm = String(Math.floor(secs / 60)).padStart(2, '0');
      const ss = String(secs % 60).padStart(2, '0');
      el.textContent = `${mm}:${ss}`;
    }, 1000);
  }
}
