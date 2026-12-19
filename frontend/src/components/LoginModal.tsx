import React, { useState } from 'react';
import { AlertCircle, KeyRound, LogIn, ShieldCheck, Smartphone, Store, User, X } from 'lucide-react';
import {
  authenticateMockUser,
  MOCK_PATIENT_USERS,
  MOCK_PHARMACIST_USERS,
  SHARED_DEMO_PASSWORD,
} from '@/data/mockAuth';
import type { AuthRole, MockUserAccount } from '@/data/mockAuth';
import type { LangCode } from '@/i18n/translations';

interface LoginModalProps {
  lang: LangCode;
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: MockUserAccount) => void;
}

const LOGIN_COPY: Record<
  LangCode,
  {
    title: string;
    subtitle: string;
    patient: string;
    pharmacist: string;
    phoneLabel: string;
    passLabel: string;
    submit: string;
    invalidError: string;
    quickPick: string;
  }
> = {
  en: {
    title: 'Sign in to DawaSetu',
    subtitle: 'Access hyperlocal pharmacy discovery, 30-Min QR lock & delivery',
    patient: 'Patient / Family (5)',
    pharmacist: 'Pharmacist (3)',
    phoneLabel: 'Phone Number (10 digits)',
    passLabel: 'Password',
    submit: 'Sign in & Enter DawaSetu',
    invalidError: 'Invalid phone number or password for the selected role.',
    quickPick: '1-Click Demo Account (Shared Password: dawasetu123):',
  },
  hi: {
    title: 'दवासेतु में लॉगिन करें',
    subtitle: 'नज़दीकी मेडिकल स्टोर, 30-मिनट QR लॉक और डिलीवरी खोलें',
    patient: 'मरीज़ / परिवार (5)',
    pharmacist: 'केमिस्ट / फार्मासिस्ट (3)',
    phoneLabel: 'मोबाइल नंबर (10 अंक)',
    passLabel: 'पासवर्ड',
    submit: 'लॉगिन करें और आगे बढ़ें',
    invalidError: 'चुनी गई भूमिका के लिए फोन नंबर या पासवर्ड गलत है।',
    quickPick: '1-क्लिक डेमो खाता (पासवर्ड: dawasetu123):',
  },
  bn: {
    title: 'দাওয়াসেতু-তে লগইন করুন',
    subtitle: 'লোকাল ফার্মেসি খোঁজা, ৩০-মি QR লক ও ডেলিভারি ব্যবহার করুন',
    patient: 'রোগী / পরিবার (৫)',
    pharmacist: 'ফার্মাসিস্ট / কেমিস্ট (৩)',
    phoneLabel: 'মোবাইল নম্বর (১০ সংখ্যা)',
    passLabel: 'পাসওয়ার্ড',
    submit: 'লগইন করে প্রবেশ করুন',
    invalidError: 'নির্বাচিত ভূমিকার জন্য ফোন নম্বর বা পাসওয়ার্ড সঠিক নয়।',
    quickPick: '১-ক্লিক ডেমো অ্যাকাউন্ট (পাসওয়ার্ড: dawasetu123):',
  },
};

export const LoginModal: React.FC<LoginModalProps> = ({
  lang,
  isOpen,
  onClose,
  onLoginSuccess,
}) => {
  const [role, setRole] = useState<AuthRole>('patient');
  const [phone, setPhone] = useState(MOCK_PATIENT_USERS[0].phone);
  const [password, setPassword] = useState(SHARED_DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const copy = LOGIN_COPY[lang];

  if (!isOpen) return null;

  const demoList = role === 'patient' ? MOCK_PATIENT_USERS : MOCK_PHARMACIST_USERS;

  const handleRoleSwitch = (nextRole: AuthRole) => {
    setRole(nextRole);
    setError(null);
    const first = nextRole === 'patient' ? MOCK_PATIENT_USERS[0] : MOCK_PHARMACIST_USERS[0];
    setPhone(first.phone);
    setPassword(SHARED_DEMO_PASSWORD);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const user = authenticateMockUser(phone, password, role);
    if (!user) {
      setError(copy.invalidError);
      return;
    }
    setError(null);
    onLoginSuccess(user);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-fade-up">
        <div className="flex items-center justify-between bg-[#0F766E] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5" />
            <div>
              <h3 className="text-sm font-bold">{copy.title}</h3>
              <p className="text-[11px] text-teal-100">{copy.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-teal-100 hover:bg-teal-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Role Switcher */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleRoleSwitch('patient')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                role === 'patient'
                  ? 'border-[#0F766E] bg-teal-50 text-[#0F766E]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>{copy.patient}</span>
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch('pharmacist')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                role === 'pharmacist'
                  ? 'border-[#0F766E] bg-teal-50 text-[#0F766E]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Store className="h-3.5 w-3.5" />
              <span>{copy.pharmacist}</span>
            </button>
          </div>

          {/* 1-Click Demo Account Selector */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold text-slate-600">{copy.quickPick}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {demoList.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setPhone(acc.phone);
                    setPassword(SHARED_DEMO_PASSWORD);
                    setError(null);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    phone === acc.phone
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300'
                  }`}
                >
                  {acc.name.split(' ')[0]} · {acc.phone}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">{copy.phoneLabel}</label>
            <div className="relative mt-1 flex items-center">
              <Smartphone className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9830011111"
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 font-mono text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">{copy.passLabel}</label>
            <div className="relative mt-1 flex items-center">
              <KeyRound className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
          >
            <LogIn className="h-4 w-4" />
            <span>{copy.submit}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
