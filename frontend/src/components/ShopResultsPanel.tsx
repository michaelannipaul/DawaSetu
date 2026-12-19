import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bike,
  CheckCircle2,
  Clock,
  GitFork,
  Leaf,
  MapPin,
  Moon,
  QrCode,
  Star,
  Store,
  Zap,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../i18n/translations';
import type {
  CartItem,
  FulfillmentMode,
  PriceBreakdown,
  SelectedRoute,
  ShopMatchResult,
  SplitOrderPlan,
  SplitRiderMode,
  TimeMode,
} from '../types/dawaSetu';

interface ShopResultsPanelProps {
  lang: LangCode;
  cart: CartItem[];
  rankedShops: ShopMatchResult[];
  splitPlans: SplitOrderPlan[];
  timeMode: TimeMode;
  fulfillmentMode: FulfillmentMode;
  selectedRoute: SelectedRoute;
  onSelectRoute: (route: SelectedRoute) => void;
  onLockQR: (shop: ShopMatchResult) => void;
  onDispatchDelivery: (label: string, total: number) => void;
  onRequestWaitlistForMissing: (items: CartItem[]) => void;
}

const ScoreBar: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div>
    <div className="flex justify-between text-[10px] text-slate-500">
      <span>{label}</span>
      <span className="font-semibold text-slate-700">{value}</span>
    </div>
    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div
        className={`h-full rounded-full transition-all ${
          value >= 80 ? 'bg-[#0F766E]' : value >= 55 ? 'bg-amber-500' : 'bg-rose-400'
        }`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  </div>
);

const PriceBreakdownBox: React.FC<{
  lang: LangCode;
  pricing: PriceBreakdown;
  timeMode: TimeMode;
  fulfillmentMode: FulfillmentMode;
}> = ({ lang, pricing, timeMode, fulfillmentMode }) => {
  const t = TRANSLATIONS[lang];
  return (
    <div className="mt-3 space-y-1 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-xs">
      <div className="flex justify-between text-slate-600">
        <span>{t.mrpTotal}</span>
        <span className="font-medium text-slate-900">₹{pricing.mrpTotal}</span>
      </div>
      {timeMode === 'day' && pricing.discountAmount > 0 && (
        <div className="flex justify-between text-emerald-700">
          <span>{t.dayDiscount}</span>
          <span>-₹{pricing.discountAmount}</span>
        </div>
      )}
      {timeMode === 'night' && (
        <div className="flex justify-between text-indigo-700">
          <span>{t.nightFee}</span>
          <span>+₹{pricing.lateNightOpeningFee}</span>
        </div>
      )}
      {fulfillmentMode === 'delivery' && (
        <div className="flex justify-between text-slate-600">
          <span>{t.deliveryFee}</span>
          <span>+₹{pricing.deliveryFee}</span>
        </div>
      )}
      <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
        <span>{t.finalPayable}</span>
        <span className="text-[#0F766E]">₹{pricing.finalPayable}</span>
      </div>
    </div>
  );
};

export const ShopResultsPanel: React.FC<ShopResultsPanelProps> = ({
  lang,
  cart,
  rankedShops,
  splitPlans,
  timeMode,
  fulfillmentMode,
  selectedRoute,
  onSelectRoute,
  onLockQR,
  onDispatchDelivery,
  onRequestWaitlistForMissing,
}) => {
  const [splitRiderMode, setSplitRiderMode] = useState<SplitRiderMode>('single_rider');
  const t = TRANSLATIONS[lang];

  if (cart.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
        <Store className="mx-auto h-8 w-8 text-slate-300" />
        <h3 className="mt-2 text-sm font-bold text-slate-800">
          Add Medicines to Compare Local Pharmacies
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          We rank nearby pharmacies by stock coverage, distance, rating, discount, and expiry risk,
          and automatically compute 2-shop split routes when needed.
        </p>
      </section>
    );
  }

  const fullMatchShops = rankedShops.filter(
    (s) => !s.isClosedForMode && s.coverageCount === cart.length
  );
  const bestSingleShop = fullMatchShops[0];
  const bestSplitPlan = splitPlans[0];
  const otherShops = rankedShops.filter((s) => s.pharmacy.id !== bestSingleShop?.pharmacy.id);

  const hasAnyFulfillment = Boolean(bestSingleShop || bestSplitPlan);

  return (
    <div className="space-y-4">
      {/* Option A: Single Shop 100% Match */}
      {bestSingleShop && (
        <section
          onClick={() => onSelectRoute({ type: 'single', shopId: bestSingleShop.pharmacy.id })}
          className={`cursor-pointer rounded-2xl border-2 bg-white p-4 shadow-sm transition ${
            selectedRoute?.type === 'single' &&
            selectedRoute.shopId === bestSingleShop.pharmacy.id
              ? 'border-[#0F766E] ring-4 ring-teal-500/10'
              : 'border-emerald-200 hover:border-[#0F766E]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0F766E] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                  <Award className="h-3 w-3" /> {t.bestSingleShop} ({bestSingleShop.coverageCount}/
                  {bestSingleShop.totalCartCount})
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  <Leaf className="h-3 w-3" /> {t.lowestFuel}
                </span>
              </div>
              <h3 className="mt-2 text-base font-bold text-slate-900">
                {bestSingleShop.pharmacy.name}
              </h3>
              <p className="flex items-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
                  {bestSingleShop.distanceKm} km · {bestSingleShop.pharmacy.locality}
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {bestSingleShop.pharmacy.rating}
                </span>
              </p>
            </div>

            <div className="text-right">
              <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-bold text-[#0F766E]">
                Match Score: {bestSingleShop.overallScore}/100
              </span>
              {bestSingleShop.pharmacy.isOpen24x7 && (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700">
                  <Moon className="h-3 w-3" /> 24×7 Open
                </p>
              )}
            </div>
          </div>

          {/* 5-Factor Score Bars */}
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5">
            <ScoreBar label="Coverage" value={bestSingleShop.scoreBreakdown.coverage} />
            <ScoreBar label="Distance" value={bestSingleShop.scoreBreakdown.distance} />
            <ScoreBar label="Discount" value={bestSingleShop.scoreBreakdown.discount} />
            <ScoreBar label="Rating" value={bestSingleShop.scoreBreakdown.rating} />
            <ScoreBar label="Stock Safety" value={bestSingleShop.scoreBreakdown.stockRisk} />
          </div>

          <PriceBreakdownBox
            lang={lang}
            pricing={bestSingleShop.pricing}
            timeMode={timeMode}
            fulfillmentMode={fulfillmentMode}
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {t.villagePromise}
            </span>
            {fulfillmentMode === 'pickup' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLockQR(bestSingleShop);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:scale-[1.02] hover:bg-teal-800 active:scale-[0.98]"
              >
                <QrCode className="h-4 w-4" />
                <span>{t.lockQrBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDispatchDelivery(
                    bestSingleShop.pharmacy.name,
                    bestSingleShop.pricing.finalPayable
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:scale-[1.02] hover:bg-teal-800 active:scale-[0.98]"
              >
                <Bike className="h-4 w-4" />
                <span>{t.orderRiderBtn}</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Option B: 2-Shop Split Order */}
      {bestSplitPlan && (
        <section
          onClick={() =>
            onSelectRoute({
              type: 'split',
              shopAId: bestSplitPlan.shopA.pharmacy.id,
              shopBId: bestSplitPlan.shopB.pharmacy.id,
              riderMode: splitRiderMode,
            })
          }
          className={`cursor-pointer rounded-2xl border-2 bg-white p-4 shadow-sm transition ${
            selectedRoute?.type === 'split' &&
            selectedRoute.shopAId === bestSplitPlan.shopA.pharmacy.id &&
            selectedRoute.shopBId === bestSplitPlan.shopB.pharmacy.id
              ? 'border-amber-500 ring-4 ring-amber-500/10'
              : 'border-amber-200 hover:border-amber-400'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-900 uppercase">
                <GitFork className="h-3 w-3" /> {t.splitOrderTitle} (
                {bestSplitPlan.shopAItems.length} + {bestSplitPlan.shopBItems.length})
              </span>
              <h3 className="mt-2 text-sm font-bold text-slate-900">{t.splitOrderSub}</h3>
            </div>
            <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
              Combined Route:{' '}
              {splitRiderMode === 'single_rider'
                ? bestSplitPlan.singleRiderDistanceKm
                : bestSplitPlan.twoRiderDistanceKm}{' '}
              km
            </span>
          </div>

          {/* Two Shop Chips */}
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="rounded bg-[#0F766E] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  Shop A · {bestSplitPlan.shopAItems.length} items
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {bestSplitPlan.shopA.distanceKm} km
                </span>
              </div>
              <p className="mt-1 text-xs font-bold text-slate-900">
                {bestSplitPlan.shopA.pharmacy.name}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {bestSplitPlan.shopAItems.map((i) => i.medicine.brandName).join(', ')}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  Shop B · {bestSplitPlan.shopBItems.length} items
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {bestSplitPlan.shopB.distanceKm} km
                </span>
              </div>
              <p className="mt-1 text-xs font-bold text-slate-900">
                {bestSplitPlan.shopB.pharmacy.name}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {bestSplitPlan.shopBItems.map((i) => i.medicine.brandName).join(', ')}
              </p>
            </div>
          </div>

          {/* 1 Rider vs 2 Riders Toggle */}
          <div
            className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setSplitRiderMode('single_rider');
                onSelectRoute({
                  type: 'split',
                  shopAId: bestSplitPlan.shopA.pharmacy.id,
                  shopBId: bestSplitPlan.shopB.pharmacy.id,
                  riderMode: 'single_rider',
                });
              }}
              className={`rounded-xl border p-2.5 text-left transition ${
                splitRiderMode === 'single_rider'
                  ? 'border-[#0F766E] bg-teal-50/60 ring-2 ring-teal-500/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-900">
                  <Bike className="h-3.5 w-3.5 text-[#0F766E]" />1 Rider (Multi-stop)
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                  Recommended
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Shop A → Shop B → You · Lower Fuel Burn
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSplitRiderMode('two_riders');
                onSelectRoute({
                  type: 'split',
                  shopAId: bestSplitPlan.shopA.pharmacy.id,
                  shopBId: bestSplitPlan.shopB.pharmacy.id,
                  riderMode: 'two_riders',
                });
              }}
              className={`rounded-xl border p-2.5 text-left transition ${
                splitRiderMode === 'two_riders'
                  ? 'border-amber-500 bg-amber-50/60 ring-2 ring-amber-500/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-900">
                  <Zap className="h-3.5 w-3.5 text-amber-600" />2 Riders (Parallel Pickup)
                </span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                  Urgent
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Faster arrival · Higher delivery fee
              </p>
            </button>
          </div>

          <PriceBreakdownBox
            lang={lang}
            pricing={
              splitRiderMode === 'single_rider'
                ? bestSplitPlan.singleRiderPricing
                : bestSplitPlan.twoRiderPricing
            }
            timeMode={timeMode}
            fulfillmentMode={fulfillmentMode}
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {splitRiderMode === 'single_rider'
                ? 'Poly-route: Rider → Shop A → Shop B → You'
                : 'Parallel routes: Shop A → You & Shop B → You'}
            </span>
            {fulfillmentMode === 'pickup' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLockQR(bestSplitPlan.shopA);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700"
              >
                <QrCode className="h-4 w-4" />
                <span>Lock Shop A (30 Min QR)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const activePricing =
                    splitRiderMode === 'single_rider'
                      ? bestSplitPlan.singleRiderPricing
                      : bestSplitPlan.twoRiderPricing;
                  onDispatchDelivery(
                    `${bestSplitPlan.shopA.pharmacy.name} + ${bestSplitPlan.shopB.pharmacy.name}`,
                    activePricing.finalPayable
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700"
              >
                <Bike className="h-4 w-4" />
                <span>
                  Dispatch {splitRiderMode === 'single_rider' ? '1 Rider' : '2 Riders'}
                </span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Unfulfilled / Night-Request Waitlist Prompt */}
      {!hasAnyFulfillment && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="flex-1">
              <h3 className="text-sm font-bold text-rose-950">
                No Single or 2-Shop Combination Covers All {cart.length} Items Right Now
              </h3>
              <p className="mt-1 text-xs text-rose-800">
                {timeMode === 'night'
                  ? 'Some medicines are unavailable in 24/7 night shops. Drop a Morning-Open Request or check the Kolkata Regional Hub fallback.'
                  : 'Try expanding to Night Mode (14 km) or drop a restock waitlist request.'}
              </p>
              <button
                type="button"
                onClick={() => onRequestWaitlistForMissing(cart)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Notify When Available / Drop Morning Request</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* All Nearby Pharmacies List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
          {t.nearbyTitle} ({otherShops.length})
        </h3>
        <div className="mt-2.5 space-y-2">
          {otherShops.map((shop) => (
            <div
              key={shop.pharmacy.id}
              onClick={() => {
                if (!shop.isClosedForMode) {
                  onSelectRoute({ type: 'single', shopId: shop.pharmacy.id });
                }
              }}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 transition ${
                shop.isClosedForMode
                  ? 'border-slate-200 bg-slate-50 opacity-65'
                  : selectedRoute?.type === 'single' &&
                      selectedRoute.shopId === shop.pharmacy.id
                    ? 'cursor-pointer border-[#0F766E] bg-teal-50/40'
                    : 'cursor-pointer border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-900">{shop.pharmacy.name}</span>
                  {shop.pharmacy.isOpen24x7 && (
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                      24×7
                    </span>
                  )}
                  {shop.pharmacy.isJanAushadhi && (
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F766E]">
                      Jan Aushadhi
                    </span>
                  )}
                  {shop.isClosedForMode && (
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      Closed / Out of Radius
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {shop.distanceKm} km · {shop.pharmacy.locality} · Rating {shop.pharmacy.rating}★
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    shop.coverageCount === shop.totalCartCount && !shop.isClosedForMode
                      ? 'bg-emerald-100 text-emerald-800'
                      : shop.coverageCount > 0 && !shop.isClosedForMode
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {shop.coverageCount === shop.totalCartCount && !shop.isClosedForMode && (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                  {shop.coverageCount}/{shop.totalCartCount} items
                </span>

                {!shop.isClosedForMode && shop.coverageCount > 0 && fulfillmentMode === 'pickup' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onLockQR(shop);
                    }}
                    className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-teal-100"
                  >
                    Lock QR
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
