import React from 'react';
import { CheckCircle2, LogOut, PackageCheck, Plus, QrCode, ShieldCheck, Store } from 'lucide-react';
import { MOCK_MEDICINES } from '@/data/mockPharmacies';
import type { MockUserAccount } from '@/data/mockAuth';
import type { Pharmacy, QRReservation } from '@/types/dawaSetu';

interface PharmacistPortalProps {
  user: MockUserAccount;
  pharmacy: Pharmacy | undefined;
  reservations: QRReservation[];
  onIncrementStock: (pharmacyId: string, medicineId: string, delta: number) => void;
  onScanReservation: (bookingId: string) => void;
  onSignOut: () => void;
}

export const PharmacistPortal: React.FC<PharmacistPortalProps> = ({
  user,
  pharmacy,
  reservations,
  onIncrementStock,
  onScanReservation,
  onSignOut,
}) => {
  if (!pharmacy) {
    return (
      <div className="mx-auto max-w-3xl p-6 text-center">
        <p className="text-sm text-slate-600">Pharmacy profile not found.</p>
      </div>
    );
  }

  const stockEntries = Object.values(pharmacy.stock);
  const myReservations = reservations.filter((r) => r.pharmacy.id === pharmacy.id);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900">{pharmacy.name}</h1>
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E] ring-1 ring-teal-200">
                  Partner Pharmacist Portal
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {pharmacy.locality} · Signed in as {user.phone}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Live QR Locks Waiting for Counter Scan */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#0F766E]" />
            <h2 className="text-sm font-bold text-slate-900">
              Incoming 30-Min QR Stock Locks ({myReservations.length})
            </h2>
          </div>

          {myReservations.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
              No active QR locks for {pharmacy.name} yet. Sign in as a Patient to lock stock, or
              manage your live inventory below.
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {myReservations.map((res) => (
                <div
                  key={res.bookingId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-slate-900">{res.bookingId}</p>
                    <p className="text-xs text-slate-600">
                      {res.items.length} item(s) · Payable ₹{res.pricing.finalPayable}
                    </p>
                  </div>
                  {res.status === 'COLLECTED' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Collected
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onScanReservation(res.bookingId)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Verify &amp; Collect
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live Pharmacy Inventory */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PackageCheck className="h-5 w-5 text-[#0F766E]" />
              <h2 className="text-sm font-bold text-slate-900">
                Live Batch Inventory ({stockEntries.length} SKUs)
              </h2>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {pharmacy.isOpen24x7 ? '24×7 Overnight Partner' : `Daytime · ${pharmacy.discountPct}% Discount`}
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-semibold">Medicine</th>
                  <th className="pb-2 font-semibold">Salt Composition</th>
                  <th className="pb-2 font-semibold">MRP</th>
                  <th className="pb-2 font-semibold">Total Qty</th>
                  <th className="pb-2 font-semibold">Reserved</th>
                  <th className="pb-2 font-semibold">Available</th>
                  <th className="pb-2 font-semibold">Expiry</th>
                  <th className="pb-2 font-semibold text-right">Quick Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockEntries.map((entry) => {
                  const med = MOCK_MEDICINES.find((m) => m.id === entry.medicineId);
                  if (!med) return null;
                  const avail = Math.max(0, entry.qty - entry.reservedQty);
                  return (
                    <tr key={entry.medicineId} className="hover:bg-slate-50">
                      <td className="py-2.5 font-semibold text-slate-900">{med.brandName}</td>
                      <td className="py-2.5 text-slate-600">{med.saltComposition}</td>
                      <td className="py-2.5 font-medium">₹{med.mrp}</td>
                      <td className="py-2.5">{entry.qty}</td>
                      <td className="py-2.5 text-amber-700">{entry.reservedQty}</td>
                      <td className="py-2.5 font-bold text-[#0F766E]">{avail}</td>
                      <td className="py-2.5 text-slate-500">{entry.expiryMonthsLeft} mo</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onIncrementStock(pharmacy.id, entry.medicineId, 5)}
                          className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-teal-100"
                        >
                          <Plus className="h-3 w-3" /> +5 Strips
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};
