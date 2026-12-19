import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../i18n/translations';
import type { QRReservation } from '../types/dawaSetu';

interface QRLockModalProps {
  lang: LangCode;
  reservation: QRReservation | null;
  onClose: () => void;
  onSimulateScan: (bookingId: string) => void;
}

/** Deterministic crisp SVG QR matrix generated from bookingId */
const SimulatedQRCode: React.FC<{ value: string; collected: boolean }> = ({ value, collected }) => {
  const size = 21;
  const cells: boolean[] = [];
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      // Finder patterns in 3 corners
      const inTopLeft = r < 7 && c < 7;
      const inTopRight = r < 7 && c >= size - 7;
      const inBottomLeft = r >= size - 7 && c < 7;

      if (inTopLeft || inTopRight || inBottomLeft) {
        const lr = inBottomLeft ? r - (size - 7) : r;
        const lc = inTopRight ? c - (size - 7) : c;
        const isBorder = lr === 0 || lr === 6 || lc === 0 || lc === 6;
        const isCenter = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
        cells.push(isBorder || isCenter);
      } else {
        const seed = (hash ^ (r * 31 + c * 17)) >>> 0;
        cells.push(seed % 3 !== 0);
      }
    }
  }

  return (
    <div className="relative inline-flex rounded-2xl border-2 border-slate-200 bg-white p-3 shadow-inner">
      <svg
        width={154}
        height={154}
        viewBox={`0 0 ${size} ${size}`}
        className={collected ? 'opacity-25 transition-opacity' : ''}
        aria-label={`QR code for ${value}`}
      >
        {cells.map((filled, idx) => {
          if (!filled) return null;
          const x = idx % size;
          const y = Math.floor(idx / size);
          return <rect key={idx} x={x} y={y} width={1} height={1} fill="#0F172A" rx={0.12} />;
        })}
      </svg>
      {collected && (
        <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-emerald-50/90 text-emerald-700">
          <CheckCircle2 className="h-12 w-12" />
          <span className="mt-1 text-xs font-bold tracking-wide uppercase">Collected</span>
        </div>
      )}
    </div>
  );
};

export const QRLockModal: React.FC<QRLockModalProps> = ({
  lang,
  reservation,
  onClose,
  onSimulateScan,
}) => {
  const t = TRANSLATIONS[lang];
  const [secondsLeft, setSecondsLeft] = useState(30 * 60);

  useEffect(() => {
    if (!reservation) return;
    const update = () => {
      const diff = Math.max(0, Math.floor((reservation.expiresAt - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [reservation]);

  if (!reservation) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const isCollected = reservation.status === 'COLLECTED';

  const osmDirectionsUrl = `https://www.openstreetmap.org/directions?to=${reservation.pharmacy.lat}%2C${reservation.pharmacy.lng}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="30-Minute Stock Lock QR"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#0F766E] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5" />
            <div>
              <h3 className="text-sm font-bold">{t.qrModalTitle}</h3>
              <p className="text-[11px] text-teal-100">
                Stock moved to <code className="rounded bg-teal-800 px-1">reserved_qty</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-teal-100 hover:bg-teal-800 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {/* Status + Countdown */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
            <div>
              <p className="text-[11px] font-medium text-slate-500">{t.qrBookingId}</p>
              <p className="font-mono text-sm font-bold text-slate-900">{reservation.bookingId}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium text-slate-500">
                {isCollected ? 'Status' : t.qrHoldExpires}
              </p>
              {isCollected ? (
                <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> {t.qrCollected}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono text-base font-bold text-amber-600">
                  <Clock className="h-4 w-4" /> {mins}:{secs}
                </span>
              )}
            </div>
          </div>

          {/* QR Block */}
          <div className="mt-4 flex flex-col items-center text-center">
            <SimulatedQRCode value={reservation.bookingId} collected={isCollected} />
            <p className="mt-2 text-xs text-slate-500">
              Show this QR at the pharmacy counter to unlock your held medicines.
            </p>
          </div>

          {/* Pharmacy & Price Summary */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">{reservation.pharmacy.name}</p>
                <p className="mt-0.5 flex items-start gap-1 text-[11px] text-slate-600">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-[#0F766E]" />
                  <span>{reservation.pharmacy.address}</span>
                </p>
              </div>
              <a
                href={osmDirectionsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-teal-50"
              >
                <span>Directions</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="mt-3 space-y-1 border-t border-slate-200 pt-2.5 text-[11px]">
              <div className="flex justify-between text-slate-600">
                <span>Items Locked ({reservation.items.length})</span>
                <span>Printed MRP: ₹{reservation.pricing.mrpTotal}</span>
              </div>
              {reservation.pricing.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Daytime Discount</span>
                  <span>-₹{reservation.pricing.discountAmount}</span>
                </div>
              )}
              {reservation.pricing.lateNightOpeningFee > 0 && (
                <div className="flex justify-between text-indigo-700">
                  <span>Late-Night Opening Fee (Separate)</span>
                  <span>+₹{reservation.pricing.lateNightOpeningFee}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1 text-xs font-bold text-slate-900">
                <span>Counter Payable Total</span>
                <span>₹{reservation.pricing.finalPayable}</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            {!isCollected ? (
              <button
                type="button"
                onClick={() => onSimulateScan(reservation.bookingId)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{t.qrSimulateScan}</span>
              </button>
            ) : (
              <div className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
                <span>Handed Over &amp; Verified at Counter</span>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
