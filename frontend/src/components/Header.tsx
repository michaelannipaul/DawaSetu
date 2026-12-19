import React from 'react';
import {
  Bike,
  Building2,
  MapPin,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
  BellRing,
  Languages,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { BIG_CITY_HUB_FALLBACK, DAY_RADIUS_KM, NIGHT_RADIUS_KM } from '../data/mockPharmacies';
import { LANG_LABELS, TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../i18n/translations';
import type { FulfillmentMode, TimeMode } from '../types/dawaSetu';

interface HeaderProps {
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  timeMode: TimeMode;
  onToggleTimeMode: (mode: TimeMode) => void;
  fulfillmentMode: FulfillmentMode;
  onToggleFulfillmentMode: (mode: FulfillmentMode) => void;
  hasZeroLocalNightStock: boolean;
  waitlistCount: number;
  onOpenWaitlist: () => void;
  userName?: string;
  onSignOut?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onChangeLang,
  timeMode,
  onToggleTimeMode,
  fulfillmentMode,
  onToggleFulfillmentMode,
  hasZeroLocalNightStock,
  waitlistCount,
  onOpenWaitlist,
  userName,
  onSignOut,
}) => {
  const isNight = timeMode === 'night';
  const t = TRANSLATIONS[lang];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">DawaSetu</h1>
              <span className="hidden rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-[#0F766E] ring-1 ring-teal-200 sm:inline-block">
                Chinsurah · Hooghly Grid
              </span>
            </div>
            <p className="text-xs text-slate-500">{t.brandSub}</p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Bilingual / Trilingual Switcher */}
          <div
            className="inline-flex items-center rounded-xl border border-teal-200 bg-teal-50/70 p-1"
            role="group"
            aria-label="Language Switcher"
          >
            <Languages className="mx-1.5 h-3.5 w-3.5 text-[#0F766E]" />
            {(['en', 'hi', 'bn'] as LangCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-all ${
                  lang === code
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {LANG_LABELS[code]}
              </button>
            ))}
          </div>

          {/* Day / Night Mode Switcher */}
          <div
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
            role="group"
            aria-label="Time Mode"
          >
            <button
              type="button"
              onClick={() => onToggleTimeMode('day')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                !isNight
                  ? 'bg-white text-[#0F766E] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              <span>{t.dayMode}</span>
              <span className="hidden text-[11px] font-normal text-slate-400 md:inline">
                ({DAY_RADIUS_KM} km)
              </span>
            </button>
            <button
              type="button"
              onClick={() => onToggleTimeMode('night')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isNight
                  ? 'bg-indigo-950 text-indigo-100 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Moon className="h-3.5 w-3.5 text-amber-300" />
              <span>{t.nightMode}</span>
              <span className="hidden text-[11px] font-normal opacity-75 md:inline">
                ({NIGHT_RADIUS_KM} km)
              </span>
            </button>
          </div>

          {/* Fulfillment Toggle */}
          <div
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
            role="group"
            aria-label="Fulfillment Mode"
          >
            <button
              type="button"
              onClick={() => onToggleFulfillmentMode('pickup')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                fulfillmentMode === 'pickup'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{t.pickupMode}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleFulfillmentMode('delivery')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                fulfillmentMode === 'delivery'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bike className="h-3.5 w-3.5" />
              <span>{t.deliveryMode}</span>
            </button>
          </div>

          {/* Waitlist Trigger */}
          <button
            type="button"
            onClick={onOpenWaitlist}
            className="relative flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          >
            <BellRing className="h-3.5 w-3.5 text-amber-600" />
            <span>{t.requestsBtn}</span>
            {waitlistCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                {waitlistCount}
              </span>
            )}
          </button>

          {userName && onSignOut && (
            <div className="flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
              <UserCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{userName.split(' ')[0]}</span>
              <button
                type="button"
                onClick={onSignOut}
                className="ml-1 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                title="Sign out to landing page"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Night Mode Alert Banner + Big-City Fallback Chip */}
      {isNight && (
        <div className="border-t border-indigo-900/20 bg-indigo-950 px-4 py-2 text-indigo-100 sm:px-6">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Moon className="h-4 w-4 shrink-0 text-amber-300" />
              <span>{t.nightBanner}</span>
            </div>

            {hasZeroLocalNightStock && (
              <div className="flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-300/40">
                <Building2 className="h-3.5 w-3.5 text-amber-300" />
                <span>{t.bigCityFallback}: {BIG_CITY_HUB_FALLBACK.city}</span>
                <span className="inline-flex items-center gap-0.5 text-amber-100">
                  <MapPin className="h-3 w-3" /> {BIG_CITY_HUB_FALLBACK.distanceKm} km
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
