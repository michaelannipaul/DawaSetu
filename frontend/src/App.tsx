import { useMemo, useState } from 'react';
import { CheckCircle2, HeartHandshake, ListFilter, Map as MapIcon } from 'lucide-react';
import { TRANSLATIONS } from './i18n/translations';
import type { LangCode } from './i18n/translations';
import { Header } from './components/Header';
import { MedicineSearchCart } from './components/MedicineSearchCart';
import { PharmacistPortal } from './components/PharmacistPortal';
import { PharmacyMap } from './components/PharmacyMap';
import { QRLockModal } from './components/QRLockModal';
import { ShopResultsPanel } from './components/ShopResultsPanel';
import { ColdEmailCrowdHero } from '@/components/ui/cold-email-crowd-hero';
import { HeroFinancial } from '@/components/ui/hero-financial';
import { Component as ProSignInPage } from '@/components/ui/pro-sign-in-animation';
import { WaitlistDrawer } from './components/WaitlistDrawer';
import type { MockUserAccount } from './data/mockAuth';
import {
  DEFAULT_RIDER_LOCATION,
  DEFAULT_USER_LOCATION,
  MOCK_MEDICINES,
  MOCK_PHARMACIES,
  TEST_CART_MEDICINE_IDS,
} from './data/mockPharmacies';
import type {
  CartItem,
  Coordinates,
  FulfillmentMode,
  MedicineItem,
  Pharmacy,
  QRReservation,
  SelectedRoute,
  ShopMatchResult,
  TimeMode,
  WaitlistEntry,
} from './types/dawaSetu';
import {
  evaluatePharmacies,
  findBestSplitOrderPlans,
} from './utils/matchingEngine';

function buildInitialTestCart(): CartItem[] {
  return TEST_CART_MEDICINE_IDS.map((id) => {
    const medicine = MOCK_MEDICINES.find((m) => m.id === id);
    return medicine ? { medicine, quantity: 1 } : null;
  }).filter((item): item is CartItem => item !== null);
}

export function App() {
  const [lang, setLang] = useState<LangCode>(() => {
    const saved = localStorage.getItem('dawasetu_lang');
    return saved === 'hi' || saved === 'bn' ? saved : 'en';
  });
  const t = TRANSLATIONS[lang];
  const handleChangeLang = (next: LangCode) => {
    setLang(next);
    localStorage.setItem('dawasetu_lang', next);
  };
  const [timeMode, setTimeMode] = useState<TimeMode>('day');
  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode>('pickup');
  const [userLocation, setUserLocation] = useState<Coordinates>(DEFAULT_USER_LOCATION);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>(MOCK_PHARMACIES);
  const [cart, setCart] = useState<CartItem[]>(() => buildInitialTestCart());
  const [selectedRoute, setSelectedRoute] = useState<SelectedRoute>(null);

  // Mobile map collapsible toggle
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  // QR Reservation Modal & History state
  const [activeReservation, setActiveReservation] = useState<QRReservation | null>(null);
  const [reservations, setReservations] = useState<QRReservation[]>([]);

  // Waitlist Drawer state
  const [isWaitlistOpen, setIsWaitlistOpen] = useState(false);
  const [pendingWaitlistMeds, setPendingWaitlistMeds] = useState<MedicineItem[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);

  // Delivery confirmation toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Login modal & local user session (gates access to main website)
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<MockUserAccount | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const rankedShops = useMemo(
    () => evaluatePharmacies(pharmacies, cart, userLocation, timeMode, fulfillmentMode),
    [pharmacies, cart, userLocation, timeMode, fulfillmentMode]
  );

  const splitPlans = useMemo(
    () =>
      findBestSplitOrderPlans(
        rankedShops,
        cart,
        userLocation,
        DEFAULT_RIDER_LOCATION,
        timeMode,
        fulfillmentMode
      ),
    [rankedShops, cart, userLocation, timeMode, fulfillmentMode]
  );

  // Check if any cart item has zero local night stock across all open 24/7 shops
  const hasZeroLocalNightStock = useMemo(() => {
    if (timeMode !== 'night' || cart.length === 0) return false;
    const nightShops = rankedShops.filter((s) => !s.isClosedForMode);
    return cart.some(
      (item) =>
        !nightShops.some((s) =>
          s.matchedItems.some((m) => m.medicine.id === item.medicine.id)
        )
    );
  }, [timeMode, cart, rankedShops]);

  // Keep selectedRoute valid or auto-select best route when cart/mode changes
  const activeRoute: SelectedRoute = useMemo(() => {
    if (selectedRoute) return selectedRoute;
    const bestFull = rankedShops.find((s) => !s.isClosedForMode && s.coverageCount === cart.length);
    if (bestFull) {
      return { type: 'single', shopId: bestFull.pharmacy.id };
    }
    if (splitPlans.length > 0) {
      return {
        type: 'split',
        shopAId: splitPlans[0].shopA.pharmacy.id,
        shopBId: splitPlans[0].shopB.pharmacy.id,
        riderMode: 'single_rider',
      };
    }
    return null;
  }, [selectedRoute, rankedShops, splitPlans, cart.length]);

  const handleAddMedicine = (med: MedicineItem, substitutedFrom?: MedicineItem) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.medicine.id === med.id);
      if (existing) {
        return prev.map((i) =>
          i.medicine.id === med.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { medicine: med, quantity: 1, substitutedFrom }];
    });
    setSelectedRoute(null);
  };

  const handleUpdateQty = (medicineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.medicine.id === medicineId ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
    setSelectedRoute(null);
  };

  const handleRemoveMedicine = (medicineId: string) => {
    setCart((prev) => prev.filter((i) => i.medicine.id !== medicineId));
    setSelectedRoute(null);
  };

  const handleLoadTestCart = () => {
    setCart(buildInitialTestCart());
    setSelectedRoute(null);
    showToast('Loaded 5-Medicine Test Cart (Shop A: 3 items + Shop B: 2 items)');
  };

  const handleLockQR = (shop: ShopMatchResult) => {
    const bookingNum = Math.floor(1000 + Math.random() * 9000);
    const bookingId = `DS-QR-${bookingNum}`;
    const now = Date.now();

    // Move matched items into reservedQty in local pharmacy state
    setPharmacies((prev) =>
      prev.map((p) => {
        if (p.id !== shop.pharmacy.id) return p;
        const updatedStock = { ...p.stock };
        for (const item of shop.matchedItems) {
          const entry = updatedStock[item.medicine.id];
          if (entry) {
            updatedStock[item.medicine.id] = {
              ...entry,
              reservedQty: entry.reservedQty + item.quantity,
            };
          }
        }
        return { ...p, stock: updatedStock };
      })
    );

    const newRes: QRReservation = {
      bookingId,
      pharmacy: shop.pharmacy,
      items: shop.matchedItems,
      pricing: shop.pricing,
      timeMode,
      createdAt: now,
      expiresAt: now + 30 * 60 * 1000,
      status: 'RESERVED',
    };
    setActiveReservation(newRes);
    setReservations((prev) => [newRes, ...prev]);
  };

  const handleSimulateScan = (bookingId: string) => {
    setActiveReservation((prev) =>
      prev && prev.bookingId === bookingId ? { ...prev, status: 'COLLECTED' } : prev
    );
    setReservations((prev) =>
      prev.map((r) => (r.bookingId === bookingId ? { ...r, status: 'COLLECTED' } : r))
    );
    showToast(`QR ${bookingId} scanned by pharmacist — Stock marked as Collected.`);
  };

  const handleIncrementStock = (pharmacyId: string, medicineId: string, delta: number) => {
    setPharmacies((prev) =>
      prev.map((p) => {
        if (p.id !== pharmacyId) return p;
        const entry = p.stock[medicineId];
        if (!entry) return p;
        return {
          ...p,
          stock: {
            ...p.stock,
            [medicineId]: { ...entry, qty: entry.qty + delta },
          },
        };
      })
    );
    showToast(`Added +${delta} strips to inventory.`);
  };

  const handleOpenWaitlistWithMeds = (meds: MedicineItem[]) => {
    setPendingWaitlistMeds(meds);
    setIsWaitlistOpen(true);
  };

  const handleSubmitWaitlist = (
    medicines: MedicineItem[],
    channel: 'sms' | 'whatsapp',
    phone: string
  ) => {
    const newEntries: WaitlistEntry[] = medicines.map((med) => ({
      id: `wl-${Date.now()}-${med.id}`,
      medicine: med,
      requestedAt: Date.now(),
      notifyChannel: channel,
      phone,
      isNightRequest: timeMode === 'night',
    }));

    setWaitlist((prev) => [...newEntries, ...prev]);
    setPendingWaitlistMeds([]);
    showToast(
      `Waitlist alert queued via ${channel.toUpperCase()} for ${medicines.length} medicine(s).`
    );
  };

  // 1. Landing Hero / Pro Sign-In Credential Page Gate
  if (!currentUser) {
    if (isLoginOpen) {
      return (
        <ProSignInPage
          lang={lang}
          onBack={() => setIsLoginOpen(false)}
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            setIsLoginOpen(false);
            showToast(`Welcome, ${user.name}! Signed in as ${user.role}.`);
          }}
        />
      );
    }

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <ColdEmailCrowdHero
          brand="DawaSetu"
          lang={lang}
          onChangeLang={handleChangeLang}
          onLoginClick={() => setIsLoginOpen(true)}
          onStartClick={() => setIsLoginOpen(true)}
          loggedInUser={null}
        />

        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    );
  }

  // 2. Partner Pharmacist Portal
  if (currentUser.role === 'pharmacist') {
    const myPharmacy = pharmacies.find((p) => p.id === currentUser.pharmacyId);
    return (
      <>
        <PharmacistPortal
          user={currentUser}
          pharmacy={myPharmacy}
          reservations={reservations}
          onIncrementStock={handleIncrementStock}
          onScanReservation={handleSimulateScan}
          onSignOut={() => {
            setCurrentUser(null);
            showToast('Signed out to landing page.');
          }}
        />
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  // 3. Authenticated Patient Discovery & Delivery Website (HeroFinancial frosted backdrop)
  return (
    <HeroFinancial isNight={timeMode === 'night'}>
      <Header
        lang={lang}
        onChangeLang={handleChangeLang}
        timeMode={timeMode}
        onToggleTimeMode={(mode) => {
          setTimeMode(mode);
          setSelectedRoute(null);
        }}
        fulfillmentMode={fulfillmentMode}
        onToggleFulfillmentMode={setFulfillmentMode}
        hasZeroLocalNightStock={hasZeroLocalNightStock}
        waitlistCount={waitlist.length}
        onOpenWaitlist={() => {
          setPendingWaitlistMeds([]);
          setIsWaitlistOpen(true);
        }}
        userName={currentUser.name}
        onSignOut={() => {
          setCurrentUser(null);
          showToast('Signed out to landing page.');
        }}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Tier-3 / Village-Friendly Animated Welcome Strip */}
      <div className="border-b border-blue-100/80 bg-white/75 px-4 py-3.5 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 animate-fade-up">
          <div className="flex items-start gap-3">
            <div className="animate-float mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-xs">
              <HeartHandshake className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f172a] sm:text-lg">{t.heroTitle}</h2>
              <p className="text-xs leading-relaxed text-[#475569] sm:text-sm">{t.heroSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white/95 px-3 py-1.5 text-[#0F766E] shadow-2xs ring-1 ring-teal-200">
              {t.step1}
            </span>
            <span className="text-slate-400">→</span>
            <span className="rounded-full bg-white/95 px-3 py-1.5 text-slate-700 shadow-2xs ring-1 ring-slate-200">
              {t.step2}
            </span>
            <span className="text-slate-400">→</span>
            <span className="rounded-full bg-amber-50/95 px-3 py-1.5 text-amber-800 shadow-2xs ring-1 ring-amber-200">
              {t.step3}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile View Switcher (List vs Map) */}
      <div className="border-b border-slate-200/80 bg-white/85 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100/90 p-1">
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
              mobileView === 'list' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-slate-600'
            }`}
          >
            <ListFilter className="h-4 w-4" />
            <span>Cart &amp; Shops ({cart.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('map')}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
              mobileView === 'map' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-slate-600'
            }`}
          >
            <MapIcon className="h-4 w-4" />
            <span>Interactive Map</span>
          </button>
        </div>
      </div>

      {/* Main Split-Pane Workspace */}
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-5 px-4 py-5 sm:px-6 lg:grid lg:grid-cols-12">
        {/* Left Panel: Search, Cart & Smart Ranking Results */}
        <div
          className={`space-y-4 lg:col-span-6 xl:col-span-5 ${
            mobileView === 'map' ? 'hidden lg:block' : 'block'
          }`}
        >
          <MedicineSearchCart
            lang={lang}
            cart={cart}
            onAddMedicine={handleAddMedicine}
            onUpdateQty={handleUpdateQty}
            onRemoveMedicine={handleRemoveMedicine}
            onLoadTestCart={handleLoadTestCart}
            onClearCart={() => {
              setCart([]);
              setSelectedRoute(null);
            }}
            onRequestWaitlist={(med) => handleOpenWaitlistWithMeds([med])}
          />

          <ShopResultsPanel
            lang={lang}
            cart={cart}
            rankedShops={rankedShops}
            splitPlans={splitPlans}
            timeMode={timeMode}
            fulfillmentMode={fulfillmentMode}
            selectedRoute={activeRoute}
            onSelectRoute={setSelectedRoute}
            onLockQR={handleLockQR}
            onDispatchDelivery={(label, total) =>
              showToast(`Rider dispatched for ${label} · Total ₹${total}`)
            }
            onRequestWaitlistForMissing={(items) =>
              handleOpenWaitlistWithMeds(items.map((i) => i.medicine))
            }
          />
        </div>

        {/* Right Panel: Full-Height Sticky Interactive Leaflet Map */}
        <div
          className={`lg:col-span-6 xl:col-span-7 ${
            mobileView === 'list' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="h-[72vh] lg:sticky lg:top-[84px] lg:h-[calc(100vh-110px)]">
            <PharmacyMap
              lang={lang}
              userLocation={userLocation}
              gpsAccuracyMeters={gpsAccuracyMeters}
              riderLocation={DEFAULT_RIDER_LOCATION}
              onUserLocationChange={(coords, accuracy = null) => {
                setUserLocation(coords);
                setGpsAccuracyMeters(accuracy);
                setSelectedRoute(null);
              }}
              onResetLocation={() => {
                setUserLocation(DEFAULT_USER_LOCATION);
                setGpsAccuracyMeters(null);
                setSelectedRoute(null);
              }}
              rankedShops={rankedShops}
              timeMode={timeMode}
              fulfillmentMode={fulfillmentMode}
              selectedRoute={activeRoute}
              onSelectRoute={setSelectedRoute}
              onLockQR={handleLockQR}
            />
          </div>
        </div>
      </main>

      <QRLockModal
        lang={lang}
        reservation={activeReservation}
        onClose={() => setActiveReservation(null)}
        onSimulateScan={handleSimulateScan}
      />

      <WaitlistDrawer
        lang={lang}
        isOpen={isWaitlistOpen}
        onClose={() => setIsWaitlistOpen(false)}
        pendingMedicines={pendingWaitlistMeds}
        waitlist={waitlist}
        timeMode={timeMode}
        onSubmitRequest={handleSubmitWaitlist}
      />
    </HeroFinancial>
  );
}

export default App;
