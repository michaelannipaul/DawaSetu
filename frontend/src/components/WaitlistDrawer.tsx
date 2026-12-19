import React, { useState } from 'react';
import { BellRing, CheckCircle2, MessageSquare, Smartphone, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../i18n/translations';
import type { MedicineItem, TimeMode, WaitlistEntry } from '../types/dawaSetu';

interface WaitlistDrawerProps {
  lang: LangCode;
  isOpen: boolean;
  onClose: () => void;
  pendingMedicines: MedicineItem[];
  waitlist: WaitlistEntry[];
  timeMode: TimeMode;
  onSubmitRequest: (
    medicines: MedicineItem[],
    channel: 'sms' | 'whatsapp',
    phone: string
  ) => void;
}

export const WaitlistDrawer: React.FC<WaitlistDrawerProps> = ({
  lang,
  isOpen,
  onClose,
  pendingMedicines,
  waitlist,
  timeMode,
  onSubmitRequest,
}) => {
  const t = TRANSLATIONS[lang];
  const [channel, setChannel] = useState<'sms' | 'whatsapp'>('whatsapp');
  const [phone, setPhone] = useState('+91 98300 12345');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Out-of-Stock and Morning-Open Waitlist"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-amber-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">{t.waitlistTitle}</h3>
              <p className="text-[11px] text-slate-500">{t.waitlistSub}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {pendingMedicines.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <p className="text-xs font-bold text-amber-950">
                {timeMode === 'night'
                  ? 'Drop 7 AM Morning-Open Request'
                  : 'Notify When Stock Is Back'}
              </p>
              <ul className="mt-2 space-y-1 text-xs text-amber-900">
                {pendingMedicines.map((m) => (
                  <li key={m.id} className="font-medium">
                    • {m.brandName} ({m.saltComposition})
                  </li>
                ))}
              </ul>

              {/* SMS / WhatsApp Toggle */}
              <div className="mt-3">
                <label className="text-[11px] font-semibold text-slate-700">
                  {t.alertChannel}
                </label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setChannel('whatsapp')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                      channel === 'whatsapp'
                        ? 'border-[#0F766E] bg-teal-50 text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('sms')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                      channel === 'sms'
                        ? 'border-[#0F766E] bg-teal-50 text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>SMS</span>
                  </button>
                </div>
              </div>

              <div className="mt-3">
                <label className="text-[11px] font-semibold text-slate-700">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F766E] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => onSubmitRequest(pendingMedicines, channel, phone)}
                className="mt-3 w-full rounded-xl bg-[#0F766E] py-2.5 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                {t.confirmAlert} ({channel.toUpperCase()})
              </button>
            </div>
          )}

          {/* Active Waitlist Entries */}
          <div>
            <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
              Active Waitlist Requests ({waitlist.length})
            </h4>
            {waitlist.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                No active waitlist requests yet.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2.5">
                {waitlist.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {entry.medicine.brandName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {entry.medicine.saltComposition}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" /> Queued
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-600">
                      Alert via{' '}
                      <strong className="uppercase">{entry.notifyChannel}</strong> to{' '}
                      {entry.phone}
                      {entry.isNightRequest ? ' · 7 AM Morning-Open Priority' : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
