import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  FlaskConical,
  Minus,
  Pill,
  Plus,
  Search,
  ShoppingBag,
  Snowflake,
  Trash2,
  Zap,
} from 'lucide-react';
import { MOCK_MEDICINES } from '../data/mockPharmacies';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../i18n/translations';
import type { CartItem, MedicineItem } from '../types/dawaSetu';
import { findChemicalAlternatives } from '../utils/matchingEngine';
import { CompoundAlternativeCard } from './CompoundAlternativeCard';

interface MedicineSearchCartProps {
  lang: LangCode;
  cart: CartItem[];
  onAddMedicine: (med: MedicineItem, substitutedFrom?: MedicineItem) => void;
  onUpdateQty: (medicineId: string, delta: number) => void;
  onRemoveMedicine: (medicineId: string) => void;
  onLoadTestCart: () => void;
  onClearCart: () => void;
  onRequestWaitlist: (med: MedicineItem) => void;
}

export const MedicineSearchCart: React.FC<MedicineSearchCartProps> = ({
  lang,
  cart,
  onAddMedicine,
  onUpdateQty,
  onRemoveMedicine,
  onLoadTestCart,
  onClearCart,
  onRequestWaitlist,
}) => {
  const t = TRANSLATIONS[lang];
  const [query, setQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [outOfStockInspect, setOutOfStockInspect] = useState<MedicineItem | null>(null);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MOCK_MEDICINES.slice(0, 7);
    return MOCK_MEDICINES.filter(
      (m) =>
        m.brandName.toLowerCase().includes(q) ||
        m.saltComposition.toLowerCase().includes(q) ||
        m.dosageForm.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSelectSuggestion = (med: MedicineItem) => {
    if (!med.isAvailable) {
      setOutOfStockInspect(med);
      setIsDropdownOpen(false);
      setQuery('');
      return;
    }
    onAddMedicine(med);
    setOutOfStockInspect(null);
    setQuery('');
    setIsDropdownOpen(false);
  };

  const cartMrpTotal = cart.reduce((sum, i) => sum + i.medicine.mrp * i.quantity, 0);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#0F766E]">
            <Pill className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t.searchTitle}</h2>
            <p className="text-[11px] text-slate-500">{t.searchSubtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLoadTestCart}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-[#0F766E] ring-1 ring-teal-200 transition hover:scale-[1.02] hover:bg-teal-100 active:scale-[0.98]"
        >
          <Zap className="h-3.5 w-3.5" />
          <span>{t.loadTestCart}</span>
        </button>
      </div>

      {/* Autocomplete Search */}
      <div className="relative mt-3">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onFocus={() => setIsDropdownOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsDropdownOpen(true);
            }}
            placeholder={t.searchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-20 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-teal-500/20 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 text-xs font-medium text-slate-400 hover:text-slate-600"
            >
              Clear
            </button>
          )}
        </div>

        {/* Autocomplete Dropdown */}
        {isDropdownOpen && (
          <div className="absolute z-20 mt-1.5 max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
            <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              <span>{query ? 'Matching Medicines' : 'Common Indian Medicines'}</span>
              <button
                type="button"
                onClick={() => setIsDropdownOpen(false)}
                className="text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            {suggestions.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-slate-500">
                No medicines found matching &ldquo;{query}&rdquo;.
              </p>
            ) : (
              suggestions.map((med) => (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => handleSelectSuggestion(med)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-900">{med.brandName}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {med.dosageForm}
                      </span>
                      {med.releaseProfile && (
                        <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F766E]">
                          {med.releaseProfile}
                        </span>
                      )}
                      {!med.isAvailable && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          <AlertCircle className="h-2.5 w-2.5" /> Out of Stock
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-slate-500">
                      {med.saltComposition} · {med.strength}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="text-xs font-bold text-slate-900">₹{med.mrp}</span>
                    <p className="text-[10px] font-medium text-[#0F766E]">
                      {med.isAvailable ? '+ Add' : 'Check Alt'}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Quick Tap Symptom / Need Chips for Tier-3 & Village Users */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="font-semibold text-slate-500">{t.quickNeedsLabel}</span>
        {[
          { label: t.needFever, id: 'med-crocin-plus' },
          { label: t.needAcidity, id: 'med-pan-d' },
          { label: t.needSugarBp, id: 'med-telma-am' },
          { label: t.needInfection, id: 'med-augmentin-625' },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => {
              const med = MOCK_MEDICINES.find((m) => m.id === chip.id);
              if (med) onAddMedicine(med);
            }}
            className="rounded-full border border-teal-200 bg-teal-50/70 px-2.5 py-0.5 font-semibold text-[#0F766E] transition hover:bg-teal-100 active:scale-95"
          >
            + {chip.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            const saridon = MOCK_MEDICINES.find((m) => m.id === 'med-saridon');
            if (saridon) setOutOfStockInspect(saridon);
          }}
          className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800 hover:bg-amber-100"
        >
          <FlaskConical className="h-3 w-3" /> Saridon (Salt Match)
        </button>
      </div>

      {/* Same Chemical Composition / Waitlist Card */}
      {outOfStockInspect && (
        <div className="mt-3">
          <CompoundAlternativeCard
            lang={lang}
            originalMedicine={outOfStockInspect}
            alternatives={findChemicalAlternatives(outOfStockInspect)}
            onSelectAlternative={(alt) => {
              onAddMedicine(alt, outOfStockInspect);
              setOutOfStockInspect(null);
            }}
            onRequestWaitlist={(med) => {
              onRequestWaitlist(med);
              setOutOfStockInspect(null);
            }}
          />
        </div>
      )}

      {/* Active Cart Items */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <ShoppingBag className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>{t.yourCart} ({cart.length})</span>
          </div>
          {cart.length > 0 && (
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-600">MRP: ₹{cartMrpTotal}</span>
              <button
                type="button"
                onClick={onClearCart}
                className="text-[11px] font-medium text-rose-600 hover:text-rose-700"
              >
                {t.clear}
              </button>
            </div>
          )}
        </div>

        {cart.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center">
            <p className="text-xs font-medium text-slate-600">{t.emptyCart}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/40">
            {cart.map((item) => (
              <li key={item.medicine.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-900">
                      {item.medicine.brandName}
                    </span>
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                      {item.medicine.dosageForm}
                    </span>
                    {item.medicine.scheduleTag !== 'OTC' && (
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200">
                        Sch {item.medicine.scheduleTag}
                      </span>
                    )}
                    {item.medicine.coldChain && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 ring-1 ring-sky-200">
                        <Snowflake className="h-2.5 w-2.5" /> 2–8°C
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-slate-500">
                    {item.medicine.saltComposition} · MRP ₹{item.medicine.mrp}
                  </p>
                  {item.substitutedFrom && (
                    <p className="text-[10px] font-medium text-amber-700">
                      Substituted for {item.substitutedFrom.brandName} (Pharmacist verification)
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.medicine.id, -1)}
                      className="p-1 text-slate-500 hover:text-slate-800"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-6 text-center text-xs font-bold text-slate-800">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.medicine.id, 1)}
                      className="p-1 text-slate-500 hover:text-slate-800"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveMedicine(item.medicine.id)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
