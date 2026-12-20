import { hydrateIcons } from './icons.js';
import { applyGlobalChromeI18n, getLang, gt, setLang, translateViewDom } from './i18n.js';
import { MOCK_RIDERS, renderHeroGate, stopHeroAnimation } from './heroGate.js';
import { renderPatientView, mountPatientDetailMap, mountPatientSplitMap } from './views/patientView.js';
import { renderChemistView } from './views/chemistView.js';
import { renderHubView } from './views/hubView.js';
import { renderAuditView } from './views/auditView.js';
import { renderRiderView, mountRiderMap } from './views/riderView.js';
import { renderAdminView } from './views/adminView.js';
import {
  renderDeliveryView,
  mountDeliveryMap,
  evaluateDeliveryGrid,
} from './views/deliveryView.js';

const state = {
  lang: getLang(),
  authUser: (() => {
    try {
      const raw = sessionStorage.getItem('dawasetu_auth_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })(),
  deliveryJobs: (() => {
    try {
      return JSON.parse(localStorage.getItem('dawasetu_deliveries_v1') || '[]');
    } catch {
      return [];
    }
  })(),
  view: window.location.pathname.startsWith('/ping/') ? 'chemist' : 'patient',
  patientStage: 'entry', // 'entry' (2 clean options) | 'results' (active ticket results)
  chemistTab: 'tickets', // 'tickets' | 'inventory' | 'counter'
  actingPharmacyId: 'PH-BEN-01',
  manualRows: [
    { sku: 'CEF200-BR1', qty: 1 },
    { sku: 'PANDSR-BR1', qty: 1 },
  ],
  patientName: '',
  searchRadiusKm: 3,
  fulfillmentMode: 'pickup',
  allowSaltEquivalent: true,
  activeTicket: null,
  activePrescription: null,
  prescriptionFile: null,
  prescriptionParsing: false,
  data: null,
  discover: null,
  selectedRouteId: null,
  selectedPharmacyId: null,
  auditFilter: 'all',
  delivery: {
    lang: localStorage.getItem('dawasetu_lang') || 'en',
    fulfillmentMode: 'pickup',
    splitRiderMode: 'single_rider',
    userLocation: { lat: 23.5418, lng: 87.2912, source: 'anchor', accuracy: null },
    gpsStatus: 'idle',
    riderLocation: { lat: 23.535, lng: 87.302 },
    cart: [],
    searchQuery: '',
    searchOpen: false,
    remoteSearchResults: [],
    remoteSearchLoading: false,
    selectedRoute: null,
    inspectOutOfStockSku: null,
    qrReservation: null,
    initializedPreset: false,
  },
};

const rootEl = document.getElementById('app-root');
const heroGateEl = document.getElementById('hero-gate');
const topbarEl = document.querySelector('.topbar');
const bannerEl = document.getElementById('context-banner');
const toastStack = document.getElementById('toast-stack');

async function reverseGeocodeLocality(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=13`
    );
    if (!res.ok) return;
    const data = await res.json();
    const addr = data?.address || {};
    const place =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.suburb ||
      addr.county ||
      addr.state_district;
    if (place) {
      state.detectedPlace = place;
      const sub = document.getElementById('locality-subtitle');
      if (sub) sub.textContent = `${place} · Last-Mile Medicine Grid`;
    }
  } catch {
    // non-fatal offline
  }
}

function requestLiveGps(silent = false) {
  if (!navigator.geolocation) {
    if (!silent) toast('Browser GPS is not supported on this device.', 'error');
    return;
  }
  state.delivery.gpsStatus = 'locating';
  if (!silent) render();
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.delivery.gpsStatus = 'locked';
      state.delivery.userLocation = {
        lat: Math.round(pos.coords.latitude * 100000) / 100000,
        lng: Math.round(pos.coords.longitude * 100000) / 100000,
        accuracy: pos.coords.accuracy,
        source: 'gps',
      };
      state.delivery.selectedRoute = null;
      reverseGeocodeLocality(state.delivery.userLocation.lat, state.delivery.userLocation.lng);
      render();
      if (!silent) {
        toast(
          `GPS Locked: ${state.delivery.userLocation.lat.toFixed(4)}, ${state.delivery.userLocation.lng.toFixed(4)}`,
          'success'
        );
      }
    },
    (err) => {
      state.delivery.gpsStatus = 'error';
      if (!silent) {
        render();
        toast(`GPS unavailable: ${err.message}`, 'error');
      }
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

let catalogSearchTimer = null;

function restoreDeliverySearchFocus() {
  const el = document.getElementById('deliv-med-search');
  if (el) {
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }
}
function saveDeliveryJobs(syncJob = null, isPatch = false) {
  localStorage.setItem('dawasetu_deliveries_v1', JSON.stringify(state.deliveryJobs));
  if (syncJob) {
    const url = isPatch ? `/api/deliveries/${encodeURIComponent(syncJob.id)}` : '/api/deliveries';
    api(url, {
      method: isPatch ? 'PATCH' : 'POST',
      body: JSON.stringify(syncJob),
    })
      .then((res) => {
        if (res?.job) {
          const idx = state.deliveryJobs.findIndex((j) => j.id === res.job.id);
          if (idx >= 0) state.deliveryJobs[idx] = res.job;
          else state.deliveryJobs.unshift(res.job);
          localStorage.setItem('dawasetu_deliveries_v1', JSON.stringify(state.deliveryJobs));
        }
      })
      .catch((err) => {
        console.warn('Delivery sync warning:', err?.message || err);
      });
  }
}

const ROLE_ALLOWED_VIEWS = {
  patient: ['patient', 'delivery', 'hub'],
  pharmacist: ['chemist'],
  delivery: ['rider'],
  admin: ['admin', 'audit'],
};

function syncAuthGateChrome() {
  const isPingRoute = window.location.pathname.startsWith('/ping/');
  const gated = !state.authUser && !isPingRoute;
  if (heroGateEl) heroGateEl.hidden = !gated;
  if (topbarEl) topbarEl.style.display = gated ? 'none' : '';
  if (rootEl) rootEl.style.display = gated ? 'none' : '';
  if (gated && bannerEl) bannerEl.hidden = true;

  const signOutBtn = document.getElementById('btn-sign-out');
  const userNameEl = document.getElementById('user-pill-name');
  if (signOutBtn && userNameEl) {
    if (state.authUser) {
      signOutBtn.style.display = 'inline-flex';
      userNameEl.textContent = state.authUser.name.split(' ')[0];
    } else {
      signOutBtn.style.display = 'none';
    }
  }

  // Role-based tab segregation
  if (state.authUser) {
    const allowed = ROLE_ALLOWED_VIEWS[state.authUser.role] || ['patient'];
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const v = btn.getAttribute('data-view');
      btn.style.display = allowed.includes(v) ? '' : 'none';
    });
    if (!allowed.includes(state.view)) {
      state.view = allowed[0];
    }
  }

  if (gated && heroGateEl) {
    const curLang = state.lang || 'en';
    if (heroGateEl.dataset.mounted !== '1' || heroGateEl.dataset.renderedLang !== curLang) {
      heroGateEl.dataset.mounted = '1';
      heroGateEl.dataset.renderedLang = curLang;
      renderHeroGate(heroGateEl, state, (user) => {
        heroGateEl.dataset.mounted = '';
        state.authUser = user;
        sessionStorage.setItem('dawasetu_auth_user', JSON.stringify(user));
        if (user.role === 'pharmacist') {
          state.actingPharmacyId = user.pharmacyId || 'PH-BEN-01';
          state.view = 'chemist';
        } else if (user.role === 'delivery') {
          state.view = 'rider';
        } else if (user.role === 'admin') {
          state.view = 'admin';
        } else {
          state.patientName = user.name;
          state.view = 'patient';
        }
        syncAuthGateChrome();
        applyModeChrome();
        render();
        if (user.role === 'patient' || user.role === 'delivery') {
          requestLiveGps(true);
        }
        toast(`Welcome, ${user.name}!`, 'success');
      });
    }
  } else {
    if (heroGateEl) heroGateEl.dataset.mounted = '';
    stopHeroAnimation();
  }
}

function toast(message, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  toastStack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 4200);
}

async function api(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = json;
    throw err;
  }
  return json;
}

async function loadBootstrap(preserveTicket = true) {
  const prevTicketId = state.activeTicket?.id;
  const prevSelectedSkus = {};
  if (state.activeTicket?.items) {
    state.activeTicket.items.forEach((it) => {
      if (it.selectedSku) prevSelectedSkus[it.id] = it.selectedSku;
    });
  }

  const snap = await api('/api/bootstrap');
  state.data = snap;
  if (Array.isArray(snap.deliveryJobs) && snap.deliveryJobs.length > 0) {
    state.deliveryJobs = snap.deliveryJobs;
    localStorage.setItem('dawasetu_deliveries_v1', JSON.stringify(state.deliveryJobs));
  }

  if (!state.data.pharmacies.some((p) => p.id === state.actingPharmacyId)) {
    state.actingPharmacyId = state.data.pharmacies[0]?.id || 'PH-BEN-01';
  }

  if (!state.delivery.initializedPreset && state.data.catalog?.length) {
    const anchor = state.data.locality?.patientAnchor;
    if (anchor?.lat && anchor?.lng) {
      state.delivery.userLocation = { lat: anchor.lat, lng: anchor.lng };
    }
    const presetSkus = ['CEF200-BR1', 'PANDSR-BR1', 'TELMA-AM-BR1', 'MET500SR-BR1', 'AZI500-BR1'];
    state.delivery.cart = presetSkus
      .map((sku) => state.data.catalog.find((m) => m.sku === sku))
      .filter(Boolean)
      .map((med) => ({ med, qty: 1 }));
    if (!state.delivery.cart.length) {
      state.delivery.cart = state.data.catalog.slice(0, 5).map((med) => ({ med, qty: 1 }));
    }
    state.delivery.initializedPreset = true;
  }

  if (preserveTicket && prevTicketId) {
    const freshTicket = (snap.tickets || []).find((t) => t.id === prevTicketId);
    if (freshTicket) {
      state.activeTicket = structuredClone(freshTicket);
      state.activeTicket.items.forEach((it) => {
        if (prevSelectedSkus[it.id]) it.selectedSku = prevSelectedSkus[it.id];
      });
    } else {
      state.activeTicket = null;
      state.patientStage = 'entry';
    }
  } else if (!preserveTicket) {
    state.activeTicket = null;
    state.patientStage = 'entry';
  }

  applyModeChrome();
  updateBadges();
  if (['results', 'detail', 'split'].includes(state.patientStage) && state.activeTicket) {
    await runDiscover();
  }
  render();
}

async function runDiscover() {
  if (!state.activeTicket) return;
  const res = await api('/api/discover', {
    method: 'POST',
    body: JSON.stringify({
      items: state.activeTicket.items,
      contextMode: state.data.meta.contextMode,
      fulfillmentMode: state.fulfillmentMode,
      allowSaltEquivalent: state.allowSaltEquivalent,
      radiusKm: state.searchRadiusKm,
    }),
  });
  state.discover = res;
  const routes = res.routing?.options || [];
  if (!routes.some((r) => r.id === state.selectedRouteId)) {
    state.selectedRouteId = routes[0]?.id || null;
  }
}

function applyModeChrome() {
  const mode = state.data?.meta?.contextMode || 'day';
  document.documentElement.setAttribute('data-mode', mode);
  document.querySelectorAll('[data-mode-btn]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-mode-btn') === mode);
  });

  if (mode === 'day') {
    bannerEl.hidden = true;
  } else if (mode === 'overnight') {
    bannerEl.hidden = false;
    bannerEl.innerHTML = `<span>${gt(state.lang, 'banner_overnight')}</span><button class="btn btn-xs" id="banner-day-btn">${gt(state.lang, 'banner_back')}</button>`;
    document.getElementById('banner-day-btn')?.addEventListener('click', () => switchContextMode('day'));
  } else {
    bannerEl.hidden = false;
    bannerEl.innerHTML = `<span>${gt(state.lang, 'banner_emergency')}</span><button class="btn btn-xs" id="banner-day-btn">${gt(state.lang, 'banner_back')}</button>`;
    document.getElementById('banner-day-btn')?.addEventListener('click', () => switchContextMode('day'));
  }
  applyGlobalChromeI18n(state.lang);
}

function updateBadges() {
  const openTickets = (state.data?.tickets || []).filter((t) => t.status === 'open').length;
  const activeHolds = (state.data?.holds || []).filter((h) => h.status === 'active').length;
  const bp = document.getElementById('badge-pings');
  const bh = document.getElementById('badge-holds');
  if (bp) {
    bp.hidden = openTickets === 0;
    bp.textContent = String(openTickets);
  }
  if (bh) {
    bh.hidden = activeHolds === 0;
    bh.textContent = String(activeHolds);
  }
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-view') === state.view);
  });
}

function render() {
  syncAuthGateChrome();
  if (!state.data) return;
  if (!state.authUser && !window.location.pathname.startsWith('/ping/')) return;
  updateBadges();

  if (state.view === 'patient') {
    rootEl.innerHTML = renderPatientView(state);
  } else if (state.view === 'delivery') {
    state.delivery.lang = state.lang;
    rootEl.innerHTML = renderDeliveryView(state);
  } else if (state.view === 'rider') {
    rootEl.innerHTML = renderRiderView(state);
  } else if (state.view === 'admin') {
    rootEl.innerHTML = renderAdminView(state);
  } else if (state.view === 'chemist') {
    rootEl.innerHTML = renderChemistView(state);
  } else if (state.view === 'hub') {
    rootEl.innerHTML = renderHubView(state);
  } else {
    rootEl.innerHTML = renderAuditView(state);
  }
  applyGlobalChromeI18n(state.lang);
  translateViewDom(rootEl, state.lang);

  hydrateIcons(rootEl);
  bindViewEvents();
  if (state.view === 'patient') {
    mountPatientDetailMap(state);
    mountPatientSplitMap(state);
    document.getElementById('patient-detail-use-gps')?.addEventListener('click', () => {
      requestLiveGps(false);
    });
    document.getElementById('patient-split-use-gps')?.addEventListener('click', () => {
      requestLiveGps(false);
    });
  } else if (state.view === 'delivery') {
    mountDeliveryMap(state, {
      onUserDrag: (coords) => {
        state.delivery.userLocation = { ...coords, source: 'manual', accuracy: null };
        state.delivery.selectedRoute = null;
        reverseGeocodeLocality(coords.lat, coords.lng);
        render();
        toast(`Location updated (${coords.lat}, ${coords.lng})`, 'info');
      },
    });
  } else if (state.view === 'rider') {
    mountRiderMap(state);
  }
  tickTimers();
}

async function switchContextMode(mode) {
  try {
    await api('/api/context-mode', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    });
    state.data.meta.contextMode = mode;
    if (mode === 'overnight' && state.searchRadiusKm < 8.5) state.searchRadiusKm = 8.5;
    if (mode === 'emergency' && state.searchRadiusKm < 12) state.searchRadiusKm = 12;
    applyModeChrome();
    if (['results', 'detail', 'split'].includes(state.patientStage) && state.activeTicket) {
      await runDiscover();
    }
    render();
    toast(`Switched to ${mode.toUpperCase()} mode`, 'info');
  } catch (err) {
    toast(err.message, 'error');
  }
}

function bindViewEvents() {
  // === PATIENT ENTRY SCREEN ===
  rootEl.querySelectorAll('[data-prescription-qty]').forEach((input) => {
    input.addEventListener('change', () => {
      const itemId = input.getAttribute('data-prescription-qty');
      const item = state.activePrescription?.items?.find((candidate) => candidate.id === itemId);
      if (!item) return;
      item.requestedQty = Math.max(1, Math.min(30, Number(input.value || 1)));
      const row = state.manualRows.find((candidate) => candidate.sku === item.sku);
      if (row) row.qty = item.requestedQty;
      input.value = String(item.requestedQty);
    });

    rootEl.querySelectorAll('[data-prescription-sku]').forEach((select) => {
      select.addEventListener('change', () => {
        const itemId = select.getAttribute('data-prescription-sku');
        const item = state.activePrescription?.items?.find((candidate) => candidate.id === itemId);
        if (!item) return;
        item.sku = select.value || null;
        item.verified = false;
        item.flagReason = item.sku
          ? 'Manually matched to catalog; pharmacist review still required.'
          : 'Medicine could not be matched to the catalog.';
        state.manualRows = state.activePrescription.items
          .map((candidate) => ({
            sku: candidate.sku || '',
            query: candidate.rawText || '',
            qty: Number(candidate.requestedQty || 1),
          }));
        render();
      });
    });
  });

  document.getElementById('btn-continue-prescription')?.addEventListener('click', () => {
    document.getElementById('manual-ticket-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('Confirm each medicine and quantity in the manual form, then raise the ticket.', 'info');
  });

  const prescriptionFile = document.getElementById('prescription-file');
  prescriptionFile?.addEventListener('change', () => {
    const file = prescriptionFile.files?.[0];
    state.prescriptionFile = file || null;
    const uploadButton = document.getElementById('btn-upload-prescription');
    if (uploadButton) uploadButton.disabled = !file;

    const preview = document.getElementById('prescription-preview');
    if (!preview) return;
    preview.innerHTML = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      preview.innerHTML = '<span style="color:#b42318;font-size:12px;">Unsupported file type.</span>';
      state.prescriptionFile = null;
      if (uploadButton) uploadButton.disabled = true;
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      preview.innerHTML = '<span style="color:#b42318;font-size:12px;">File exceeds 10 MB.</span>';
      state.prescriptionFile = null;
      if (uploadButton) uploadButton.disabled = true;
      return;
    }
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      preview.innerHTML = `<img src="${url}" alt="Prescription preview" style="width:100%;max-height:180px;object-fit:contain;border-radius:8px;background:var(--bg-subtle);" />`;
    } else {
      preview.innerHTML = `<div style="font-size:12px;color:var(--text-secondary);">PDF ready: ${esc(file.name)}</div>`;
    }
  });

  document.getElementById('prescription-upload-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = state.prescriptionFile;
    if (!file || state.prescriptionParsing) return;
    state.prescriptionParsing = true;
    const uploadButton = document.getElementById('btn-upload-prescription');
    if (uploadButton) {
      uploadButton.disabled = true;
      uploadButton.textContent = 'Reading prescription…';
    }
    try {
      const base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(new Error('Could not read the selected file.'));
        reader.readAsDataURL(file);
      });
      const res = await api('/api/prescriptions/parse', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          base64Data,
        }),
      });
      const prescription = res.prescription;
      state.activePrescription = prescription;
      state.manualRows = prescription.items.map((item) => ({
        sku: item.sku || '',
        query: item.rawText || '',
        qty: Number(item.requestedQty || 1),
      }));
      render();
      toast(`Prescription read via ${prescription.engine}. Review every line before searching.`, 'success');
    } catch (err) {
      toast(err.message, 'error');
      if (uploadButton) {
        uploadButton.disabled = false;
        uploadButton.textContent = 'Extract Medicines';
      }
    } finally {
      state.prescriptionParsing = false;
    }
  });

  document.getElementById('btn-add-med-row')?.addEventListener('click', () => {
    const unused = state.data.catalog.find((c) => !state.manualRows.some((r) => r.sku === c.sku));
    state.manualRows.push({ sku: unused?.sku || state.data.catalog[0].sku, qty: 1 });
    render();
  });

  rootEl.querySelectorAll('[data-med-select]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const idx = Number(sel.getAttribute('data-med-select'));
      if (state.manualRows[idx]) state.manualRows[idx].sku = e.target.value;
    });
  });

  rootEl.querySelectorAll('[data-med-qty]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      const idx = Number(inp.getAttribute('data-med-qty'));
      if (state.manualRows[idx]) state.manualRows[idx].qty = Math.max(1, Number(e.target.value || 1));
    });

    rootEl.querySelectorAll('[data-med-query]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        const idx = Number(inp.getAttribute('data-med-query'));
        if (state.manualRows[idx]) state.manualRows[idx].query = String(e.target.value || '').trim();
      });
    });
  });

  rootEl.querySelectorAll('[data-remove-med]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-remove-med'));
      if (state.manualRows.length > 1) {
        state.manualRows.splice(idx, 1);
        render();
      }
    });
  });

  rootEl.querySelectorAll('[data-radius-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.searchRadiusKm = Number(btn.getAttribute('data-radius-chip'));
      render();
    });
  });

  document.getElementById('manual-patient-name')?.addEventListener('input', (e) => {
    state.patientName = e.target.value;
  });

  document.getElementById('manual-fulfill-select')?.addEventListener('change', (e) => {
    state.fulfillmentMode = e.target.value;
  });

  document.getElementById('chk-manual-salt')?.addEventListener('change', (e) => {
    state.allowSaltEquivalent = e.target.checked;
  });

  // Submit manual medicines -> registers REAL database ticket!
  document.getElementById('manual-ticket-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/tickets', {
        method: 'POST',
        body: JSON.stringify({
          items: state.manualRows.map((r) => ({
            sku: r.sku,
            query: r.query || '',
            requestedQty: Number(r.qty || 1),
          })),
          source: state.activePrescription ? 'prescription' : 'manual',
          radiusKm: state.searchRadiusKm,
          patientName: state.patientName || 'Patient / Caregiver',
          fulfillmentMode: state.fulfillmentMode,
          allowSaltEquivalent: state.allowSaltEquivalent,
          contextMode: state.data.meta.contextMode,
        }),
      });
      state.activeTicket = res.ticket;
      state.patientStage = 'results';
      state.selectedRouteId = null;
      await loadBootstrap(true);
      toast(`Ticket ${res.ticket.id} saved to database! Notified ${res.notifiedCount} shop(s) within ${state.searchRadiusKm} km.`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  rootEl.querySelectorAll('[data-open-ticket]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const tid = btn.getAttribute('data-open-ticket');
      const t = (state.data.tickets || []).find((x) => x.id === tid);
      if (!t) return;
      state.activeTicket = structuredClone(t);
      state.searchRadiusKm = Number(t.radiusKm || 3);
      state.fulfillmentMode = t.fulfillmentMode || 'pickup';
      state.allowSaltEquivalent = t.allowSaltEquivalent !== false;
      state.patientStage = 'results';
      state.selectedRouteId = null;
      await runDiscover();
      render();
    });
  });

  // === PATIENT RESULTS, DETAIL & SPLIT VIEWS ===
  document.getElementById('btn-back-entry')?.addEventListener('click', () => {
    state.patientStage = 'entry';
    render();
  });

  document.getElementById('btn-back-recs')?.addEventListener('click', () => {
    state.patientStage = 'results';
    render();
  });

  document.getElementById('btn-open-split')?.addEventListener('click', () => {
    state.patientStage = 'split';
    render();
  });

  rootEl.querySelectorAll('[data-pick-pharmacy]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      state.selectedPharmacyId = el.getAttribute('data-pick-pharmacy');
      state.patientStage = 'detail';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  function dispatchRiderForHold(holdCode, rec) {
    if (!rec) return null;
    const existing = state.deliveryJobs.find((j) => j.holdCode === holdCode || j.id === holdCode);
    if (existing) return existing;
    const assignedRider = MOCK_RIDERS[state.deliveryJobs.length % MOCK_RIDERS.length];
    const userLoc = state.delivery?.userLocation || { lat: 23.5418, lng: 87.2912 };
    const totalPayable = Number(
      (
        Number(rec.estBilledTotal || 0) +
        (state.fulfillmentMode === 'delivery' ? 28 : 0) +
        (rec.hasColdChain ? 20 : 0) +
        (state.data?.meta?.contextMode === 'overnight' ? 35 : 0)
      ).toFixed(2)
    );
    const job = {
      id: holdCode,
      holdCode,
      shopId: rec.pharmacy.id,
      shopName: rec.pharmacy.name,
      shopAddress: rec.pharmacy.address || rec.pharmacy.ward || '',
      shopLat: rec.pharmacy.lat,
      shopLng: rec.pharmacy.lng,
      patientName: state.authUser?.name || state.activeTicket?.patientName || 'Patient',
      patientLat: userLoc.lat,
      patientLng: userLoc.lng,
      riderId: assignedRider.id,
      riderName: assignedRider.name,
      riderPhone: assignedRider.phone,
      riderLat: Number((rec.pharmacy.lat - 0.006).toFixed(5)),
      riderLng: Number((rec.pharmacy.lng + 0.006).toFixed(5)),
      itemsSummary: rec.matchedItems
        .map((m) => `${m.matchedDoc?.brandName || m.sku} ×${m.fulfilledQty || 1}`)
        .join(', '),
      totalPayable,
      status: 'ASSIGNED',
      createdAt: Date.now(),
    };
    state.deliveryJobs.unshift(job);
    saveDeliveryJobs(job, false);
    return job;
  }

  document.getElementById('btn-lock-selected-shop')?.addEventListener('click', async () => {
    const rec = (state.discover?.ranking?.ranked || []).find(
      (r) => r.pharmacy.id === state.selectedPharmacyId
    );
    if (!rec || rec.matchedItems.length === 0) return;
    try {
      const res = await api('/api/holds', {
        method: 'POST',
        body: JSON.stringify({
          pharmacyId: rec.pharmacy.id,
          items: rec.matchedItems.map((m) => ({ sku: m.sku, qty: m.fulfilledQty })),
          fulfillmentMode: state.fulfillmentMode,
          patientName: state.activeTicket?.patientName || 'Caregiver',
          customTtlMinutes: 30,
        }),
      });
      if (state.fulfillmentMode === 'delivery') {
        const job = dispatchRiderForHold(res.hold.code, rec);
        toast(
          `30-Min QR ${res.hold.code} locked & sent to Rider ${job?.riderName || ''}!`,
          'success'
        );
      } else {
        toast(`30-Min QR Lock confirmed: ${res.hold.code}!`, 'success');
      }
      await loadBootstrap(true);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  rootEl.querySelectorAll('[data-copy-qr]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const payload = decodeURIComponent(btn.getAttribute('data-copy-qr') || '');
      try {
        await navigator.clipboard.writeText(payload);
        toast('Order QR details copied to clipboard!', 'success');
      } catch {
        toast('Copy failed — please select manually.', 'warning');
      }
    });
  });
  document.getElementById('btn-dispatch-hold-rider')?.addEventListener('click', () => {
    const rec = (state.discover?.ranking?.ranked || []).find(
      (r) => r.pharmacy.id === state.selectedPharmacyId
    );
    const activeHold = (state.data?.holds || []).find(
      (h) => h.status === 'active' && h.pharmacyId === state.selectedPharmacyId
    );
    if (!rec || !activeHold) return;
    const job = dispatchRiderForHold(activeHold.code, rec);
    render();
    toast(`Bike Rider ${job?.riderName} dispatched with QR ${activeHold.code}!`, 'success');
  });

  rootEl.querySelectorAll('[data-live-radius]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.searchRadiusKm = Number(btn.getAttribute('data-live-radius'));
      await runDiscover();
      render();
    });
  });

  rootEl.querySelectorAll('[data-switch-sku]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const [itemId, newSku] = btn.getAttribute('data-switch-sku').split(':');
      const item = state.activeTicket?.items?.find((i) => i.id === itemId);
      if (!item) return;
      item.selectedSku = newSku;
      await runDiscover();
      render();
      const doc = state.data.catalog.find((c) => c.sku === newSku);
      toast(`Switched to ${doc?.brandName || newSku} — ranking updated`, 'success');
    });
  });

  rootEl.querySelectorAll('[data-fulfill-mode]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.fulfillmentMode = btn.getAttribute('data-fulfill-mode');
      await runDiscover();
      render();
    });
  });

  document.getElementById('chk-salt-eq')?.addEventListener('change', async (e) => {
    state.allowSaltEquivalent = e.target.checked;
    await runDiscover();
    render();
  });

  rootEl.querySelectorAll('[data-select-route]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      state.selectedRouteId = el.getAttribute('data-select-route');
      render();
    });
  });

  rootEl.querySelectorAll('[data-hold-route]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const rtId = btn.getAttribute('data-hold-route');
      const rt = state.discover?.routing?.options?.find((r) => r.id === rtId);
      if (!rt) return;
      try {
        const codes = [];
        for (const leg of rt.legs) {
          const res = await api('/api/holds', {
            method: 'POST',
            body: JSON.stringify({
              pharmacyId: leg.pharmacyId,
              items: leg.items.map((i) => ({ sku: i.sku, qty: i.qty })),
              fulfillmentMode: rt.fulfillmentMode,
              patientName: state.activeTicket?.patientName || 'Caregiver',
              customTtlMinutes: 30,
            }),
          });
          codes.push(`${res.hold.code} (${res.hold.ttlMinutes}m)`);
        }
        toast(`Stock locked: ${codes.join(' + ')}`, 'success');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  rootEl.querySelectorAll('[data-waitlist-sku]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const [sku, type] = btn.getAttribute('data-waitlist-sku').split(':');
      try {
        await api('/api/waitlists', {
          method: 'POST',
          body: JSON.stringify({
            sku,
            type,
            patientName: state.activeTicket?.patientName || 'Patient',
          }),
        });
        toast(`Added to ${type === 'morning_open' ? 'Morning-Open Queue' : 'Restock Waitlist'}!`, 'success');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  rootEl.querySelectorAll('[data-pharmacy-id]').forEach((node) => {
    node.addEventListener('click', () => {
      const pid = node.getAttribute('data-pharmacy-id');
      state.selectedPharmacyId = pid;
      const ph = state.data.pharmacies.find((p) => p.id === pid);
      if (ph) toast(`${ph.name} (${ph.ward}) · ${ph.hours}${ph.hasColdChain ? ` · ${ph.coldChainTempC}°C` : ''}`, 'info');
    });
  });

  // === CHEMIST PORTAL ===
  document.getElementById('acting-pharmacy-select')?.addEventListener('change', (e) => {
    state.actingPharmacyId = e.target.value;
    render();
  });

  rootEl.querySelectorAll('[data-chemist-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.chemistTab = btn.getAttribute('data-chemist-tab');
      render();
    });
  });

  // Ticket Reply submission
  rootEl.querySelectorAll('[data-ticket-reply-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const ticketId = form.getAttribute('data-ticket-reply-form');
      const status = e.submitter?.getAttribute('data-reply-status') || 'confirmed';
      const fd = new FormData(form);
      try {
        await api(`/api/tickets/${ticketId}/reply`, {
          method: 'POST',
          body: JSON.stringify({
            pharmacyId: state.actingPharmacyId,
            status,
            note: fd.get('note') || '',
            quotedPrice: fd.get('quotedPrice') || undefined,
          }),
        });
        toast(`Replied "${status}" to ticket ${ticketId}!`, 'success');
        await loadBootstrap(true);
      } catch (err) {
        toast(`🛡 ${err.message}`, 'error');
        await loadBootstrap(true);
      }
    });
  });

  // Store Settings Save
  document.getElementById('shop-settings-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api(`/api/pharmacies/${state.actingPharmacyId}/inventory`, {
        method: 'PATCH',
        body: JSON.stringify({
          openNow: fd.get('openNow') === 'on',
          hasColdChain: fd.get('hasColdChain') === 'on',
          coldChainTempC: fd.get('coldChainTempC') !== '' ? Number(fd.get('coldChainTempC')) : null,
          avgDiscountPct: Number(fd.get('avgDiscountPct') || 0),
        }),
      });
      toast('Store settings saved & reflected live in Patient Search!', 'success');
      await loadBootstrap(true);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // Add Medicine to Inventory
  document.getElementById('inv-add-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api(`/api/pharmacies/${state.actingPharmacyId}/inventory`, {
        method: 'PATCH',
        body: JSON.stringify({
          items: [
            {
              sku: fd.get('sku'),
              qty: Number(fd.get('qty')),
              batch: fd.get('batch'),
              expiry: fd.get('expiry'),
            },
          ],
        }),
      });
      toast('Added new batch to live stock — Patient Search updated!', 'success');
      await loadBootstrap(true);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // Save single inventory row
  rootEl.querySelectorAll('[data-inv-save]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sku = btn.getAttribute('data-inv-save');
      const row = rootEl.querySelector(`[data-inv-row="${sku}"]`);
      if (!row) return;
      const qty = Number(row.querySelector('[data-f="qty"]')?.value || 0);
      const batch = row.querySelector('[data-f="batch"]')?.value || '';
      const expiry = row.querySelector('[data-f="expiry"]')?.value || '';
      const mrp = Number(row.querySelector('[data-f="mrp"]')?.value || 0);
      try {
        await api(`/api/pharmacies/${state.actingPharmacyId}/inventory`, {
          method: 'PATCH',
          body: JSON.stringify({
            items: [{ sku, qty, batch, expiry, mrp }],
          }),
        });
        toast(`Saved ${sku} (qty=${qty}, batch=${batch}) — live in Patient Search!`, 'success');
        await loadBootstrap(true);
      } catch (err) {
        toast(`🛡 ${err.message}`, 'error');
        await loadBootstrap(true);
      }
    });
  });

  // Remove inventory row
  rootEl.querySelectorAll('[data-inv-remove]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sku = btn.getAttribute('data-inv-remove');
      try {
        await api(`/api/pharmacies/${state.actingPharmacyId}/inventory`, {
          method: 'PATCH',
          body: JSON.stringify({ items: [{ sku, remove: true }] }),
        });
        toast(`Removed ${sku} from shop inventory.`, 'info');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  // Simulate zero-app replies / voice
  document.getElementById('btn-sim-replies')?.addEventListener('click', async () => {
    try {
      const res = await api('/api/pings/simulate-replies', { method: 'POST' });
      toast(`Simulated ${res.count} chemist reply(ies)!`, 'success');
      await loadBootstrap(true);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  rootEl.querySelectorAll('[data-ping-reply]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const [id, status, channel] = btn.getAttribute('data-ping-reply').split(':');
      try {
        await api(`/api/pings/${id}/reply`, {
          method: 'POST',
          body: JSON.stringify({ status, channel, note: 'Confirmed at counter.' }),
        });
        toast(`Replied "${status}" via ${channel}`, 'success');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  rootEl.querySelectorAll('[data-ping-voice]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-ping-voice');
      const transcript = document.getElementById(`voice-input-${id}`)?.value || '';
      try {
        const res = await api(`/api/pings/${id}/reply`, {
          method: 'POST',
          body: JSON.stringify({ channel: 'voice', voiceTranscript: transcript }),
        });
        toast(res.ping.replyNote || 'Voice reply parsed!', 'success');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  // Counter Redemption
  rootEl.querySelectorAll('[data-redeem-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const holdId = form.getAttribute('data-redeem-form');
      const fd = new FormData(form);
      try {
        const res = await api(`/api/holds/${holdId}/redeem`, {
          method: 'POST',
          body: JSON.stringify({
            batchNo: fd.get('batchNo'),
            expiryDate: fd.get('expiryDate'),
            billedTotal: Number(fd.get('billedTotal')),
            coldChainTempC: fd.get('coldChainTempC') ? Number(fd.get('coldChainTempC')) : null,
            pharmacistName: fd.get('pharmacistName') || undefined,
            pharmacistLicense: fd.get('pharmacistLicense') || undefined,
          }),
        });
        toast(`Redeemed! Receipt ${res.redemption.receiptId} logged.`, 'success');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  rootEl.querySelectorAll('[data-test-expired]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const holdId = btn.getAttribute('data-test-expired');
      try {
        await api(`/api/holds/${holdId}/redeem`, {
          method: 'POST',
          body: JSON.stringify({ batchNo: 'OLD2301X', expiryDate: '2024-01', billedTotal: 50 }),
        });
      } catch (err) {
        toast(`🛡 ${err.message}`, 'error');
        await loadBootstrap(true);
      }
    });
  });

  // === HUB VIEW ===
  rootEl.querySelectorAll('[data-expire-hold]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/holds/${btn.getAttribute('data-expire-hold')}/expire-now`, { method: 'POST' });
        toast('Hold expired — stock returned to live inventory!', 'warning');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  rootEl.querySelectorAll('[data-cancel-hold]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/holds/${btn.getAttribute('data-cancel-hold')}/cancel`, { method: 'POST', body: JSON.stringify({}) });
        toast('Hold cancelled & stock released.', 'info');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  document.getElementById('waitlist-create-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/api/waitlists', {
        method: 'POST',
        body: JSON.stringify({
          sku: fd.get('sku'),
          type: fd.get('type'),
          patientName: fd.get('patientName') || 'Patient',
        }),
      });
      toast('Demand alert registered!', 'success');
      await loadBootstrap(true);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  rootEl.querySelectorAll('[data-wl-restock]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await api(`/api/waitlists/${btn.getAttribute('data-wl-restock')}/restock`, { method: 'POST', body: JSON.stringify({}) });
        toast(`Restock verified at ${res.pharmacyName}! Priority claim sent.`, 'success');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  rootEl.querySelectorAll('[data-wl-claim]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await api(`/api/waitlists/${btn.getAttribute('data-wl-claim')}/claim`, { method: 'POST', body: JSON.stringify({}) });
        toast(`Priority hold ${res.hold.code} locked!`, 'success');
        await loadBootstrap(true);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  // === AUDIT VIEW ===
  rootEl.querySelectorAll('[data-audit-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.auditFilter = btn.getAttribute('data-audit-filter');
      render();
    });
  });

  // === DELIVERY & MAP VIEW ===
  if (state.view === 'patient') {
    mountPatientDetailMap(state);
    mountPatientSplitMap(state);
    document.getElementById('patient-detail-use-gps')?.addEventListener('click', () => {
      requestLiveGps(false);
    });
    document.getElementById('patient-split-use-gps')?.addEventListener('click', () => {
      requestLiveGps(false);
    });
  } else if (state.view === 'delivery') {
    const deliv = state.delivery;

    rootEl.querySelectorAll('[data-deliv-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deliv.lang = btn.getAttribute('data-deliv-lang');
        localStorage.setItem('dawasetu_lang', deliv.lang);
        render();
      });
    });

    document.getElementById('deliv-use-gps')?.addEventListener('click', () => {
      requestLiveGps(false);
    });

    document.getElementById('deliv-reset-anchor')?.addEventListener('click', () => {
      const anchor = state.data?.locality?.patientAnchor || { lat: 22.5415, lng: 88.3845 };
      deliv.userLocation = { lat: anchor.lat, lng: anchor.lng, source: 'anchor', accuracy: null };
      deliv.gpsStatus = 'idle';
      deliv.selectedRoute = null;
      render();
      toast('Reset map to Topsia, Kolkata 700039.', 'info');
    });

    rootEl.querySelectorAll('[data-deliv-fulfill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deliv.fulfillmentMode = btn.getAttribute('data-deliv-fulfill');
        render();
      });
    });

    const searchInput = document.getElementById('deliv-med-search');
    if (searchInput) {
      searchInput.addEventListener('focus', () => {
        if (!deliv.searchOpen) {
          deliv.searchOpen = true;
          render();
          const el = document.getElementById('deliv-med-search');
          if (el) {
            el.focus();
            el.setSelectionRange(el.value.length, el.value.length);
          }
        }
      });
      searchInput.addEventListener('input', (e) => {
        deliv.searchQuery = e.target.value;
        deliv.searchOpen = true;
        const q = deliv.searchQuery.trim();
        if (catalogSearchTimer) clearTimeout(catalogSearchTimer);
        if (q.length < 2) {
          deliv.remoteSearchResults = [];
          deliv.remoteSearchLoading = false;
          render();
          restoreDeliverySearchFocus();
          return;
        }
        deliv.remoteSearchLoading = true;
        render();
        restoreDeliverySearchFocus();
        catalogSearchTimer = setTimeout(async () => {
          try {
            const res = await api(`/api/catalog/search?q=${encodeURIComponent(q)}&limit=20`);
            deliv.remoteSearchResults = res.items || [];
          } catch {
            deliv.remoteSearchResults = [];
          } finally {
            deliv.remoteSearchLoading = false;
            if (state.view === 'patient') {
    mountPatientDetailMap(state);
    mountPatientSplitMap(state);
    document.getElementById('patient-detail-use-gps')?.addEventListener('click', () => {
      requestLiveGps(false);
    });
    document.getElementById('patient-split-use-gps')?.addEventListener('click', () => {
      requestLiveGps(false);
    });
  } else if (state.view === 'delivery') {
              render();
              restoreDeliverySearchFocus();
            }
          }
        }, 240);
      });
    }

    rootEl.querySelectorAll('[data-deliv-add-sku]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sku = btn.getAttribute('data-deliv-add-sku');
        const med =
          state.data?.catalog?.find((m) => m.sku === sku) ||
          deliv.remoteSearchResults?.find((m) => m.sku === sku);
        if (!med) return;
        const existing = deliv.cart.find((i) => i.med.sku === sku);
        if (existing) existing.qty += 1;
        else deliv.cart.push({ med, qty: 1 });
        deliv.searchQuery = '';
        deliv.searchOpen = false;
        deliv.remoteSearchResults = [];
        deliv.inspectOutOfStockSku = null;
        deliv.selectedRoute = null;
        render();
      });
    });

    document.getElementById('deliv-load-preset')?.addEventListener('click', () => {
      const presetSkus = ['CEF200-BR1', 'PANDSR-BR1', 'TELMA-AM-BR1', 'MET500SR-BR1', 'AZI500-BR1'];
      deliv.cart = presetSkus
        .map((sku) => state.data.catalog.find((m) => m.sku === sku))
        .filter(Boolean)
        .map((med) => ({ med, qty: 1 }));
      if (!deliv.cart.length) {
        deliv.cart = (state.data.catalog || []).slice(0, 5).map((med) => ({ med, qty: 1 }));
      }
      deliv.selectedRoute = null;
      deliv.inspectOutOfStockSku = null;
      render();
      toast('Loaded 5-Medicine Split Test Cart', 'info');
    });

    document.getElementById('deliv-test-salt-alt')?.addEventListener('click', () => {
      deliv.inspectOutOfStockSku = deliv.inspectOutOfStockSku ? null : 'CEF200-BR1';
      render();
    });

    document.getElementById('deliv-clear-cart')?.addEventListener('click', () => {
      deliv.cart = [];
      deliv.selectedRoute = null;
      render();
    });

    rootEl.querySelectorAll('[data-deliv-qty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [sku, deltaStr] = btn.getAttribute('data-deliv-qty').split(':');
        const delta = Number(deltaStr);
        const item = deliv.cart.find((i) => i.med.sku === sku);
        if (!item) return;
        item.qty += delta;
        if (item.qty <= 0) deliv.cart = deliv.cart.filter((i) => i.med.sku !== sku);
        deliv.selectedRoute = null;
        render();
      });
    });

    rootEl.querySelectorAll('[data-deliv-rm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sku = btn.getAttribute('data-deliv-rm');
        deliv.cart = deliv.cart.filter((i) => i.med.sku !== sku);
        deliv.selectedRoute = null;
        render();
      });
    });

    rootEl.querySelectorAll('[data-deliv-select-single]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        deliv.selectedRoute = { type: 'single', shopId: card.getAttribute('data-deliv-select-single') };
        render();
      });
    });

    rootEl.querySelectorAll('[data-deliv-select-split]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const [shopAId, shopBId] = card.getAttribute('data-deliv-select-split').split('|');
        deliv.selectedRoute = { type: 'split', shopAId, shopBId, riderMode: deliv.splitRiderMode };
        render();
      });
    });

    rootEl.querySelectorAll('[data-deliv-rider-mode]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        deliv.splitRiderMode = btn.getAttribute('data-deliv-rider-mode');
        if (deliv.selectedRoute?.type === 'split') {
          deliv.selectedRoute.riderMode = deliv.splitRiderMode;
        }
        render();
      });
    });

    rootEl.querySelectorAll('[data-deliv-lock-qr]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const shopId = btn.getAttribute('data-deliv-lock-qr');
        const { rankedShops } = evaluateDeliveryGrid(state);
        const shopMatch = rankedShops.find((s) => s.pharmacy.id === shopId);
        if (!shopMatch) return;

        let bookingId = `DS-QR-${Math.floor(1000 + Math.random() * 9000)}`;
        try {
          const res = await api('/api/holds', {
            method: 'POST',
            body: JSON.stringify({
              pharmacyId: shopMatch.pharmacy.id,
              patientName: state.patientName || 'Walk-in Patient',
              items: shopMatch.matchedItems.map((i) => ({ sku: i.med.sku, qty: i.qty })),
              contextMode: state.data?.meta?.contextMode || 'day',
              fulfillmentMode: 'pickup',
            }),
          });
          if (res?.hold?.code) bookingId = res.hold.code;
          await loadBootstrap(true);
        } catch {
          // Fallback to local reservation if API rejects partial/demo state
        }

        const now = Date.now();
        deliv.qrReservation = {
          bookingId,
          pharmacy: shopMatch.pharmacy,
          items: shopMatch.matchedItems,
          pricing: shopMatch.pricing,
          createdAt: now,
          expiresAt: now + 30 * 60 * 1000,
          status: 'RESERVED',
        };
        render();
        toast(`30-Min QR Hold ${bookingId} locked!`, 'success');
      });
    });

    document.getElementById('deliv-qr-close')?.addEventListener('click', () => {
      deliv.qrReservation = null;
      render();
    });

    document.getElementById('deliv-qr-scan-btn')?.addEventListener('click', () => {
      if (deliv.qrReservation) {
        deliv.qrReservation.status = 'COLLECTED';
        render();
        toast(`QR ${deliv.qrReservation.bookingId} verified & collected!`, 'success');
      }
    });

    rootEl.querySelectorAll('[data-deliv-dispatch]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const parts = btn.getAttribute('data-deliv-dispatch').split('|');
        const [shopId, shopName, total, sLat, sLng, shopAddress] = parts;
        const assignedRider = MOCK_RIDERS[state.deliveryJobs.length % MOCK_RIDERS.length];
        const newJob = {
          id: `DLV-${Math.floor(1000 + Math.random() * 9000)}`,
          shopId,
          shopName,
          shopAddress: shopAddress || '',
          shopLat: Number(sLat) || state.delivery.userLocation.lat + 0.005,
          shopLng: Number(sLng) || state.delivery.userLocation.lng + 0.005,
          patientName: state.authUser?.name || state.patientName || 'Patient',
          patientLat: state.delivery.userLocation.lat,
          patientLng: state.delivery.userLocation.lng,
          riderId: assignedRider.id,
          riderName: assignedRider.name,
          riderPhone: assignedRider.phone,
          riderLat: Number(sLat || state.delivery.userLocation.lat) - 0.006,
          riderLng: Number(sLng || state.delivery.userLocation.lng) + 0.006,
          itemsSummary: deliv.cart.map((i) => `${i.med.brandName} ×${i.qty}`).join(', '),
          totalPayable: Number(total || 0),
          status: 'ASSIGNED',
          createdAt: Date.now(),
        };
        state.deliveryJobs.unshift(newJob);
        saveDeliveryJobs(newJob, false);
        render();
        toast(`Rider ${assignedRider.name} dispatched for ${shopName} · ₹${total}`, 'success');
      });
    });

    rootEl.querySelectorAll('[data-deliv-waitlist-sku]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sku = btn.getAttribute('data-deliv-waitlist-sku');
        try {
          await api('/api/waitlists', {
            method: 'POST',
            body: JSON.stringify({
              sku,
              patientName: state.patientName || 'Patient',
              channel: 'whatsapp',
            }),
          });
          toast('Waitlist / Morning-Open Request queued in Holds & Waitlists!', 'success');
          await loadBootstrap(true);
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  // === RIDER VIEW ===
  if (state.view === 'rider') {
    document.getElementById('rider-use-gps')?.addEventListener('click', () => {
      if (!navigator.geolocation) return toast('GPS not supported.', 'error');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const active = state.deliveryJobs.find((j) => j.status !== 'DELIVERED');
          if (active) {
            active.riderLat = Math.round(pos.coords.latitude * 100000) / 100000;
            active.riderLng = Math.round(pos.coords.longitude * 100000) / 100000;
            saveDeliveryJobs();
            render();
          }
          toast('Rider live GPS updated!', 'success');
        },
        (err) => toast(err.message, 'error'),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });

    document.getElementById('rider-create-sample')?.addEventListener('click', () => {
      const ph = state.data?.pharmacies?.[0];
      const u = state.authUser;
      const anchor = state.delivery.userLocation;
      state.deliveryJobs.unshift({
        id: `DLV-${Math.floor(1000 + Math.random() * 9000)}`,
        shopId: ph?.id || 'PH-BEN-01',
        shopName: ph?.name || 'Local Partner Pharmacy',
        shopAddress: ph?.address || 'Main Road',
        shopLat: ph?.lat || anchor.lat + 0.006,
        shopLng: ph?.lng || anchor.lng + 0.006,
        patientName: 'Soham Chatterjee',
        patientLat: anchor.lat,
        patientLng: anchor.lng,
        riderId: u?.id || 'rider-1',
        riderName: u?.name || 'Bikram Das',
        riderPhone: u?.phone || '9830511111',
        riderLat: (ph?.lat || anchor.lat) - 0.007,
        riderLng: (ph?.lng || anchor.lng) + 0.007,
        itemsSummary: 'Taxim-O 200 ×1, Pan-D Capsule PR ×1',
        totalPayable: 328,
        status: 'ASSIGNED',
        createdAt: Date.now(),
      });
      saveDeliveryJobs();
      render();
      toast('Sample delivery job assigned!', 'info');
    });

    rootEl.querySelectorAll('[data-select-rider-job]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedRiderJobId = btn.getAttribute('data-select-rider-job');
        render();
      });
    });

    rootEl.querySelectorAll('[data-rider-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const job = state.deliveryJobs.find((j) => j.id === btn.getAttribute('data-rider-step'));
        if (!job) return;
        const targetLat = job.status === 'ASSIGNED' ? job.shopLat : job.patientLat;
        const targetLng = job.status === 'ASSIGNED' ? job.shopLng : job.patientLng;
        job.riderLat = Number((job.riderLat + (targetLat - job.riderLat) * 0.45).toFixed(5));
        job.riderLng = Number((job.riderLng + (targetLng - job.riderLng) * 0.45).toFixed(5));
        saveDeliveryJobs(job, true);
        render();
        toast('Rider GPS moved closer & broadcasted!', 'info');
      });
    });

    rootEl.querySelectorAll('[data-rider-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [id, nextStatus] = btn.getAttribute('data-rider-status').split('|');
        const job = state.deliveryJobs.find((j) => j.id === id);
        if (!job) return;
        job.status = nextStatus;
        if (nextStatus === 'PICKED_UP') {
          job.riderLat = job.shopLat;
          job.riderLng = job.shopLng;
        } else if (nextStatus === 'DELIVERED') {
          job.riderLat = job.patientLat;
          job.riderLng = job.patientLng;
        }
        saveDeliveryJobs(job, true);
        render();
        toast(`Order #${id} marked ${nextStatus}`, 'success');
      });
    });
  }

  // === ADMIN VIEW ===
  if (state.view === 'admin') {
    rootEl.querySelectorAll('[data-admin-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.view = btn.getAttribute('data-admin-jump');
        render();
      });
    });
  }
}

window.addEventListener('storage', (e) => {
  if (e.key === 'dawasetu_deliveries_v1') {
    try {
      state.deliveryJobs = JSON.parse(e.newValue || '[]');
      render();
    } catch {
      // ignore
    }
  }
});

function tickTimers() {
  const now = Date.now();
  document.querySelectorAll('[data-expires]').forEach((el) => {
    const exp = new Date(el.getAttribute('data-expires')).getTime();
    const diff = Math.max(0, Math.floor((exp - now) / 1000));
    const mm = String(Math.floor(diff / 60)).padStart(2, '0');
    const ss = String(diff % 60).padStart(2, '0');
    el.textContent = diff > 0 ? `${mm}:${ss}` : 'EXPIRED';
    el.classList.toggle('urgent', diff < 300);
  });
}
setInterval(tickTimers, 1000);

// Topbar navigation
document.querySelectorAll('.nav-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.view = btn.getAttribute('data-view');
    render();
  });
});

document.querySelectorAll('[data-global-lang]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nextLang = btn.getAttribute('data-global-lang');
    state.lang = nextLang;
    state.delivery.lang = nextLang;
    setLang(nextLang);
    applyModeChrome();
    render();
  });
});

document.querySelectorAll('[data-mode-btn]').forEach((btn) => {
  btn.addEventListener('click', () => switchContextMode(btn.getAttribute('data-mode-btn')));
});

document.getElementById('btn-reset-demo')?.addEventListener('click', async () => {
  try {
    await api('/api/admin/reset', { method: 'POST' });
    await loadBootstrap(false);
    toast('Demo reset to clean seed dataset.', 'info');
  } catch (err) {
    toast(err.message, 'error');
  }
});

document.getElementById('btn-sign-out')?.addEventListener('click', () => {
  state.authUser = null;
  sessionStorage.removeItem('dawasetu_auth_user');
  render();
  toast('Signed out to landing page.', 'info');
});

// Live SSE sync so pharmacy inventory edits immediately update Patient Search!
function connectSSE() {
  try {
    const es = new EventSource('/api/events');
    const pill = document.getElementById('live-label');
    let sseTimer = null;
    const scheduleRefresh = () => {
      if (!state.authUser) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      clearTimeout(sseTimer);
      sseTimer = setTimeout(() => loadBootstrap(true), 300);
    };
    es.addEventListener('connected', () => {
      if (pill) pill.textContent = 'Live';
    });
    es.addEventListener('pings_updated', scheduleRefresh);
    es.addEventListener('holds_expired', (e) => {
      const info = JSON.parse(e.data || '{}');
      if (state.authUser) {
        toast(`Auto-released ${info.count || 1} expired hold(s) back to stock.`, 'warning');
      }
      scheduleRefresh();
    });
    es.addEventListener('state_changed', scheduleRefresh);
    es.onerror = () => {
      if (pill) pill.textContent = 'Reconnecting…';
    };
  } catch {
    // non-fatal
  }
}

hydrateIcons(document);
loadBootstrap(false).then(connectSSE);
