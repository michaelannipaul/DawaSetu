import React from 'react';
import { ArrowRight, FlaskConical, ShieldAlert, Sparkles } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../i18n/translations';
import type { MedicineItem } from '../types/dawaSetu';

interface CompoundAlternativeCardProps {
  lang: LangCode;
  originalMedicine: MedicineItem;
  alternatives: MedicineItem[];
  onSelectAlternative: (alt: MedicineItem) => void;
  onRequestWaitlist: (med: MedicineItem) => void;
}

export const CompoundAlternativeCard: React.FC<CompoundAlternativeCardProps> = ({
  lang,
  originalMedicine,
  alternatives,
  onSelectAlternative,
  onRequestWaitlist,
}) => {
  const t = TRANSLATIONS[lang];
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <FlaskConical className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-amber-950">
              {alternatives.length > 0 ? t.sameSaltFound : t.noLocalStock}
            </p>
            <p className="text-[11px] text-amber-800">
              {originalMedicine.brandName} ({originalMedicine.saltComposition} |{' '}
              {originalMedicine.dosageForm})
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-300">
          <ShieldAlert className="h-3 w-3 text-amber-600" />
          {t.pharmacistVerify}
        </span>
      </div>

      {alternatives.length > 0 ? (
        <div className="mt-2.5 space-y-2">
          {alternatives.map((alt) => {
            const savings = Math.max(0, originalMedicine.mrp - alt.mrp);
            const savingsPct =
              originalMedicine.mrp > 0 ? Math.round((savings / originalMedicine.mrp) * 100) : 0;

            return (
              <div
                key={alt.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/80 bg-white px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-slate-900">
                      {alt.brandName}
                    </span>
                    {alt.isJanAushadhi && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-[#0F766E] ring-1 ring-emerald-200">
                        <Sparkles className="h-2.5 w-2.5" /> Jan Aushadhi
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-slate-500">
                    {alt.saltComposition} · {alt.dosageForm}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-900">₹{alt.mrp}</p>
                    {savings > 0 && (
                      <p className="text-[10px] font-semibold text-emerald-700">
                        Save ₹{savings} ({savingsPct}%)
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectAlternative(alt)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-teal-800"
                  >
                    <span>Add</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2">
          <p className="text-[11px] text-slate-600">
            Out of stock across nearby pharmacies right now.
          </p>
          <button
            type="button"
            onClick={() => onRequestWaitlist(originalMedicine)}
            className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-amber-700"
          >
            Notify When Available
          </button>
        </div>
      )}
    </div>
  );
};
