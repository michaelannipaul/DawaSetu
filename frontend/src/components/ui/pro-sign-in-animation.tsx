import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Moon, Phone, ShieldCheck, Store, Sun, User } from "lucide-react";
import { authenticateMockUser } from "@/data/mockAuth";
import type { AuthRole, MockUserAccount } from "@/data/mockAuth";
import type { LangCode } from "@/i18n/translations";

const ringSizes = [300, 372, 452, 542, 644, 758, 884, 1000];

export interface ProSignInProps {
  lang?: LangCode;
  onLoginSuccess: (user: MockUserAccount) => void;
  onBack?: () => void;
}

const COPY: Record<
  LangCode,
  {
    back: string;
    title: string;
    sub: string;
    patient: string;
    pharmacist: string;
    phonePlaceholder: string;
    passPlaceholder: string;
    submit: string;
    invalid: string;
    foot: string;
  }
> = {
  en: {
    back: "Back to Hero",
    title: "Welcome back.",
    sub: "Sign in to access DawaSetu medicines & 30-Min QR Lock.",
    patient: "Patient / Family",
    pharmacist: "Partner Pharmacist",
    phonePlaceholder: "10-digit phone number",
    passPlaceholder: "Password",
    submit: "Sign in",
    invalid: "Invalid phone number or password for selected role.",
    foot: "DawaSetu · Hyperlocal Pharmacy & Delivery Grid",
  },
  hi: {
    back: "होम पेज पर जाएं",
    title: "दवासेतु में आपका स्वागत है।",
    sub: "दवाएं खोजने और 30-मिनट QR लॉक के लिए लॉगिन करें।",
    patient: "मरीज़ / परिवार",
    pharmacist: "पार्टनर फार्मासिस्ट",
    phonePlaceholder: "10 अंकों का मोबाइल नंबर",
    passPlaceholder: "पासवर्ड",
    submit: "लॉगिन करें",
    invalid: "चुनी गई भूमिका के लिए फोन नंबर या पासवर्ड गलत है।",
    foot: "दवासेतु · लोकल फार्मेसी और डिलीवरी ग्रिड",
  },
  bn: {
    back: "হোম পেজে ফিরুন",
    title: "দাওয়াসেতু-তে স্বাগতম।",
    sub: "ওষুধ খুঁজতে ও ৩০-মি QR লকের জন্য লগইন করুন।",
    patient: "রোগী / পরিবার",
    pharmacist: "পার্টনার ফার্মাসিস্ট",
    phonePlaceholder: "১০ সংখ্যার মোবাইল নম্বর",
    passPlaceholder: "পাসওয়ার্ড",
    submit: "লগইন করুন",
    invalid: "নির্বাচিত ভূমিকার জন্য ফোন নম্বর বা পাসওয়ার্ড সঠিক নয়।",
    foot: "দাওয়াসেতু · লোকাল ফার্মেসি ও ডেলিভারি গ্রिड",
  },
};

export const Component: React.FC<ProSignInProps> = ({
  lang = "en",
  onLoginSuccess,
  onBack,
}) => {
  const portalRef = useRef<HTMLDivElement>(null);
  const [hovering, setHovering] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    localStorage.getItem("dawasetu_login_theme") === "dark" ? "dark" : "light"
  );
  const [role, setRole] = useState<AuthRole>("patient");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = COPY[lang];

  useEffect(() => {
    const portal = portalRef.current;
    if (!portal) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    let frame = 0;
    let px = 0;
    let py = 0;
    let targetX = 0;
    let targetY = 0;

    const handlePointerMove = (event: PointerEvent) => {
      targetX = (event.clientX / window.innerWidth) * 2 - 1;
      targetY = (event.clientY / window.innerHeight) * 2 - 1;
    };

    const animate = () => {
      px += (targetX - px) * 0.05;
      py += (targetY - py) * 0.05;
      portal.style.setProperty("--tx", `${px * -14}px`);
      portal.style.setProperty("--ty", `${py * -10}px`);
      frame = requestAnimationFrame(animate);
    };

    window.addEventListener("pointermove", handlePointerMove);
    frame = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const user = authenticateMockUser(phone, password, role);
    if (!user) {
      setError(copy.invalid);
      return;
    }
    setError(null);
    onLoginSuccess(user);
  };

  return (
    <div
      ref={portalRef}
      className={`floo-signin ${theme === "light" ? "is-light" : ""} ${hovering ? "is-hovering" : ""}`}
    >
      {/* Background portal */}
      <div className="glow" />

      <svg className="rings" viewBox="0 0 2000 2000" aria-hidden="true">
        <defs>
          <linearGradient
            id="floo-arc-gradient"
            gradientUnits="userSpaceOnUse"
            x1="300"
            y1="300"
            x2="1700"
            y2="1700"
          >
            <stop stopColor="#02EEFF" />
            <stop offset=".55" stopColor="#7FA0FF" />
            <stop offset="1" stopColor="#4B64BF" />
          </linearGradient>
        </defs>

        <circle className="wave" cx="1000" cy="1000" r="300" />
        <circle className="wave wave-b" cx="1000" cy="1000" r="300" />

        {ringSizes.map((radius, index) => {
          const length = 9 + (index % 3) * 5;
          return (
            <React.Fragment key={radius}>
              <circle className="base" cx="1000" cy="1000" r={radius} />
              <circle
                className={`arc ${index % 2 ? "reverse" : ""}`}
                cx="1000"
                cy="1000"
                r={radius}
                pathLength="100"
                strokeDasharray={`${length} ${100 - length}`}
                style={
                  {
                    "--duration": `${38 + index * 12}s`,
                    animationDelay: `${-index * 7.3}s`,
                  } as React.CSSProperties
                }
              />
            </React.Fragment>
          );
        })}
      </svg>

      {/* Header */}
      <header className="top">
        <div className={`flex items-center gap-2 font-bold ${theme === "light" ? "text-slate-900" : "text-white"}`}>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F766E] text-white">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <span>DawaSetu</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const next = theme === "light" ? "dark" : "light";
              setTheme(next);
              localStorage.setItem("dawasetu_login_theme", next);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              theme === "light"
                ? "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            }`}
          >
            {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-amber-400" />}
            <span>{theme === "light" ? "Dark" : "Light"}</span>
          </button>

          {onBack && (
            <div className="join">
              <button type="button" onClick={onBack}>
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{copy.back}</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Sign-in form (no demo credentials shown on page) */}
      <main className="col">
        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="mark rise">
            <ShieldCheck className="h-5 w-5" />
          </div>

          <h1 className="rise">{copy.title}</h1>
          <p className="sub rise">{copy.sub}</p>

          {/* Role Toggle */}
          <div className="rise mb-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setRole("patient");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                role === "patient"
                  ? "border-[#0F766E] bg-[#0F766E] text-white"
                  : theme === "light"
                    ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    : "border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>{copy.patient}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRole("pharmacist");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                role === "pharmacist"
                  ? "border-[#0F766E] bg-[#0F766E] text-white"
                  : theme === "light"
                    ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    : "border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200"
              }`}
            >
              <Store className="h-3.5 w-3.5" />
              <span>{copy.pharmacist}</span>
            </button>
          </div>

          <label className="field rise">
            <Phone className="ic" />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={copy.phonePlaceholder}
              autoComplete="tel"
              required
            />
          </label>

          <label className="field rise">
            <Lock className="ic" />
            <input
              type={showPass ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={copy.passPlaceholder}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="eye"
              aria-label="Toggle password visibility"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </label>

          {error && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs font-medium text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            className="primary rise"
            type="submit"
            onPointerEnter={() => setHovering(true)}
            onPointerLeave={() => setHovering(false)}
          >
            <span>{copy.submit}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </main>

      {/* Footer */}
      <footer className="foot">
        <span>{copy.foot}</span>
        <nav>
          <span>Printed MRP Protected</span>
        </nav>
      </footer>
    </div>
  );
};

export default Component;
