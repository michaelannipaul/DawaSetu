/**
 * DawaSetu Animated Crowd Hero + Sign-In Gate for localhost:4173
 * Includes 5 mock patients + 3 mock pharmacists (shared password: dawasetu123).
 */
import { setLang, applyGlobalChromeI18n } from './i18n.js';

const ASSET = (id) =>
  `https://wbarljqnwyapytycfglm.supabase.co/storage/v1/object/public/canvas_assets/c5b084d7-d978-4942-8775-19c92226e9c1/${id}.svg`;

const PEEPS = [
  '381d6479-f5b5-49ca-82f3-474c87c62996',
  '9df39fca-20db-4273-bf7e-488d04a13321',
  '3c8ee64a-67b3-4a2c-84d5-c665c725e7c5',
  '3ccafa92-f479-4885-a6fb-0af92993b7f6',
  '735686b6-9bd5-4ab1-9fe6-59c5b5e2eb0',
  '3f775475-8920-4f55-b7c1-16bf192a0b1f',
  'b56ceaf5-7fb3-40a2-bb1a-d41c547c71ca',
  '4bd0452d-b321-4488-b57a-0c52dc73ceb1',
  '5d3553c5-a46f-4238-bcb5-02ff60b0f907',
  '6669baf9-e6d8-476b-abd4-e3d52517aee8',
  '2a2fffcb-9e4e-4610-a2ec-c2c334e29001',
  '742a5c0b-c77f-4ab3-96eb-dbca387f5ff8',
  'da0b3073-d6fd-46d2-a1f6-747fbfedf2b1',
  'd9738cd5-9685-47c4-9eab-e004c4d83776',
  '706557e0-8408-4b07-bcab-2968cf4c493e',
  '45a054f3-181d-4746-983d-12be5078e2f0',
  '38ab3806-883c-4868-9198-a1db96941d06',
  '6a165ed6-e6e5-4695-9aff-bd2cd51c4b1e',
  'c5d7e55b-3899-4297-8632-a5f6a186ac05',
  '25b3470e-e046-42f5-9b36-591d37e72d28',
].map(ASSET);

const SIGNALS = [
  {
    tag: 'Rx Need',
    tc: 'caution',
    signal: 'Taxim-O + Pan-D DSR needed in Benachity',
    lab: 'Grid · Ping',
    line: 'Checking 3 km belt for live batch & MRP —',
    rtag: '30m QR Lock',
    rc: 'route',
    reply: 'Chandan Medical Hall: Both in stock (0.7 km)',
  },
  {
    tag: '24×7 Night',
    tc: 'route',
    signal: 'Late-night Insulin Glargine (2–8°C) request',
    lab: '8.5 km · Cold',
    line: 'Routing to verified 24×7 cold-chain shop —',
    rtag: 'MRP Only',
    rc: 'route',
    reply: 'A-Zone 24×7 Pharmacy: Cold-chain ready · MRP',
  },
  {
    tag: 'Salt Match',
    tc: 'caution',
    signal: 'Branded strip out of stock locally',
    lab: 'Salt · Match',
    line: 'Exact Jan Aushadhi equivalent found —',
    rtag: 'Save 68%',
    rc: 'route',
    reply: 'Jan Aushadhi Kendra: Pharmacist verified',
  },
  {
    tag: 'Split Order',
    tc: 'plain',
    signal: '5-medicine cart split across Shop A + Shop B',
    lab: '1 Rider',
    line: 'Optimizing multi-stop Shop A → Shop B → You —',
    rtag: 'Dispatched',
    rc: 'route',
    reply: '1 Rider assigned · 100% cart arriving in 24 mins',
  },
];

export const SHARED_DEMO_PASSWORD = 'dawasetu123';

export const MOCK_PATIENTS = [
  { id: 'pat-1', role: 'patient', name: 'Soham Chatterjee', phone: '9830011111', locality: 'Benachity' },
  { id: 'pat-2', role: 'patient', name: 'Ananya Sen', phone: '9830022222', locality: 'City Centre' },
  { id: 'pat-3', role: 'patient', name: 'Raju Mondal', phone: '9830033333', locality: 'Bidhannagar' },
  { id: 'pat-4', role: 'patient', name: 'Priya Das', phone: '9830044444', locality: 'Muchipara' },
  { id: 'pat-5', role: 'patient', name: 'Amitava Roy', phone: '9830055555', locality: 'Station Belt' },
];

export const MOCK_PHARMACISTS = [
  { id: 'pharma-1', role: 'pharmacist', name: 'P1 — Royal Pharmacy (Topsia 1st Ln)', phone: '9830144210', pharmacyId: 'PH-JA-01', nodeId: 'P1' },
  { id: 'pharma-2', role: 'pharmacist', name: 'P2 — Neezam Medical Hall (G.J. Khan Rd)', phone: '9830211904', pharmacyId: 'PH-BEN-01', nodeId: 'P2' },
  { id: 'pharma-3', role: 'pharmacist', name: 'P3 — SPCURE Pharmacy (Topsia Rd)', phone: '9831077889', pharmacyId: 'PH-BID-01', nodeId: 'P3' },
  { id: 'pharma-4', role: 'pharmacist', name: 'P4 — Al-Shifa Blueprint (Topsia Rd)', phone: '9830322450', pharmacyId: 'PH-CC-01', nodeId: 'P4' },
  { id: 'pharma-5', role: 'pharmacist', name: 'P5 — Aman Blue Print (Uttar Panchanna Gram)', phone: '9830433560', pharmacyId: 'PH-BEN-02', nodeId: 'P5' },
];

export const MOCK_RIDERS = [
  { id: 'rider-1', role: 'delivery', name: 'Bikram Das', phone: '9830511111', vehicle: 'WB-39-A-4412 (Scooter)' },
  { id: 'rider-2', role: 'delivery', name: 'Subhojit Roy', phone: '9830522222', vehicle: 'WB-39-B-8821 (Bike)' },
  { id: 'rider-3', role: 'delivery', name: 'Tapan Ghosh', phone: '9830533333', vehicle: 'WB-39-E-1094 (E-Bike)' },
];

export const MOCK_ADMINS = [
  { id: 'admin-1', role: 'admin', name: 'DawaSetu Supervisor', phone: '9830999999' },
];

const HERO_COPY = {
  en: {
    kick: 'Hyperlocal Medicine Grid · Tier 2/3 & Villages',
    h1a: 'Genuine',
    h1b: 'medicines',
    h1c: 'near',
    h1d: 'you.',
    lead: 'DawaSetu connects towns & villages to real local pharmacies—compare live stock, save with Jan Aushadhi salt matches, lock stock for 30 minutes via QR, or dispatch a DawaSetu rider at printed MRP.',
    cta1: 'Sign in to Find Medicines',
    cta2: 'User Login',
    loginBtn: 'Sign in / Login',
    modalTitle: 'Welcome back.',
    modalSub: 'Sign in to access DawaSetu medicines & 30-Min QR Lock.',
    patTab: 'Patient',
    phTab: 'Pharmacist',
    delivTab: 'Delivery',
    adminTab: 'Admin',
    backHero: '← Back to Hero',
    phonePlaceholder: '10-digit phone number',
    passPlaceholder: 'Password',
    submitBtn: 'Sign in',
    errInvalid: 'Invalid phone number or password for selected role.',
  },
  hi: {
    kick: 'नज़दीकी दवा नेटवर्क · कस्बे और गाँव के लिए',
    h1a: 'असली',
    h1b: 'दवाएं',
    h1c: 'आपके',
    h1d: 'पास।',
    lead: 'दवासेतु छोटे शहरों और गाँवों को नज़दीकी मेडिकल स्टोर से जोड़ता है — लाइव स्टॉक देखें, जन औषधि से बचत करें, 30 मिनट QR लॉक करें या प्रिंटेड MRP पर डिलीवरी पाएं।',
    cta1: 'दवा खोजने के लिए लॉगिन करें',
    cta2: 'यूज़र लॉगिन',
    loginBtn: 'लॉगिन करें',
    modalTitle: 'दवासेतु में आपका स्वागत है।',
    modalSub: 'दवाएं खोजने और 30-मिनट QR लॉक के लिए लॉगिन करें।',
    patTab: 'मरीज़',
    phTab: 'केमिस्ट',
    delivTab: 'डिलीवरी',
    adminTab: 'एडमिन',
    backHero: '← होम पेज पर जाएं',
    phonePlaceholder: '10 अंकों का मोबाइल नंबर',
    passPlaceholder: 'पासवर्ड',
    submitBtn: 'लॉगिन करें',
    errInvalid: 'चुनी गई भूमिका के लिए फोन नंबर या पासवर्ड गलत है।',
  },
  bn: {
    kick: 'লোকাল ওষুধ নেটওয়ার্ক · মফঃস্বল ও গ্রামের জন্য',
    h1a: 'আসল',
    h1b: 'ওষুধ',
    h1c: 'আপনার',
    h1d: 'কাছে।',
    lead: 'দাওয়াসেতু মফঃস্বল ও গ্রামের মানুষকে কাছের ফার্মেসির সাথে যুক্ত করে — লাইভ স্টক দেখুন, জন ঔষধিতে সাশ্রয় করুন, ৩০ মিনিট QR লক করুন বা প্রিন্টেড MRP-তে ডেলিভারি নিন।',
    cta1: 'ওষুধ খুঁজতে লগইন করুন',
    cta2: 'ইউজার লগইন',
    loginBtn: 'লগইন করুন',
    modalTitle: 'দাওয়াসেতু-তে স্বাগতম।',
    modalSub: 'ওষুধ খুঁজতে ও ৩০-মি QR লকের জন্য লগইন করুন।',
    patTab: 'রোগী',
    phTab: 'ফার্মাসিস্ট',
    delivTab: 'ডেলিভারি',
    adminTab: 'অ্যাডমিন',
    backHero: '← হোম পেজে ফিরুন',
    phonePlaceholder: '১০ সংখ্যার মোবাইল নম্বর',
    passPlaceholder: 'পাসওয়ার্ড',
    submitBtn: 'লগইন করুন',
    errInvalid: 'নির্বাচিত ভূমিকার জন্য ফোন নম্বর বা পাসওয়ার্ড সঠিক নয়।',
  },
};

const HERO_CSS = `
.rch{--base:#f5f9f4;--c1:#b5d98c;--c2:#8cc5a6;--c3:#c6e4f1;--c4:#eef5e2;--ac:15,118,110;--route2:#115e59;--tint:#e6f1eb;--rline:#cfe4d8;--route:rgb(var(--ac));--panel:#fff;--ink:#0f172a;--ink2:#334155;--muted:#475569}
.rch,.rch *{box-sizing:border-box}
.rch{position:relative;width:100%;min-height:100vh;height:100vh;overflow:hidden;background:var(--base);color:var(--ink);font-family:Inter,ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.rch .bg{position:absolute;inset:0;overflow:hidden;background:var(--base)}
.rch .bg i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.18;will-change:transform}
.rch .b1{left:-14%;top:48%;width:58%;height:84%;background:var(--c1);animation:rch-d1 24s ease-in-out infinite alternate}
.rch .b2{left:24%;top:58%;width:54%;height:76%;background:var(--c2);animation:rch-d2 28s ease-in-out infinite alternate}
.rch .b3{right:-16%;top:42%;width:56%;height:88%;background:var(--c3);animation:rch-d3 26s ease-in-out infinite alternate}
.rch .b4{left:52%;top:52%;width:26%;height:36%;background:var(--c4);animation:rch-d2 20s ease-in-out infinite alternate-reverse}
.rch .dome{position:absolute;left:-28%;right:-28%;top:-52%;height:112%;border-radius:50%;background:radial-gradient(closest-side,#fff 64%,rgba(255,255,255,.86) 78%,rgba(255,255,255,0) 100%)}
@keyframes rch-d1{to{transform:translate(9%,-7%) scale(1.08)}}
@keyframes rch-d2{to{transform:translate(-8%,-5%) scale(1.1)}}
@keyframes rch-d3{to{transform:translate(-7%,6%) scale(1.06)}}
.rch .fx{position:absolute;z-index:3;left:0;top:0;width:100%;height:100%;pointer-events:none}
.rch .nav{position:absolute;z-index:10;top:0;left:0;right:0;height:72px}
.rch .nav .in{max-width:1280px;height:100%;margin:0 auto;padding:0 24px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.rch .brand{display:inline-flex;align-items:center;gap:9px;font-size:20px;font-weight:800;letter-spacing:-.02em;color:var(--ink)}
.rch .acts{display:flex;align-items:center;gap:8px}
.rch .hbtn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 15px;border-radius:10px;border:1px solid rgba(15,23,42,.12);background:rgba(255,255,255,.82);backdrop-filter:blur(10px);color:var(--ink);font-size:13.5px;font-weight:600;cursor:pointer;transition:all .2s}
.rch .hbtn:hover{background:#fff}
.rch .hbtn.pri{border-color:transparent;background:var(--route);color:#fff;box-shadow:0 10px 24px -10px rgba(var(--ac),.75)}
.rch .hbtn.pri:hover{background:var(--route2);transform:translateY(-1px)}
.rch .hero{position:absolute;z-index:6;left:0;right:0;top:86px;text-align:center;padding:0 16px}
.rch .kick{display:inline-flex;align-items:center;gap:10px;font-size:11.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ink2)}
.rch .kick i{width:6px;height:6px;border-radius:50%;background:var(--route);box-shadow:0 0 0 4px rgba(var(--ac),.16)}
.rch h1{margin:14px 0 0;font-family:"Plus Jakarta Sans",Georgia,serif;font-size:clamp(40px,6vw,76px);line-height:1.06;letter-spacing:-0.03em;font-weight:700;color:var(--ink)}
.rch h1 em{font-style:italic;color:var(--route)}
.rch .ph{position:relative;white-space:nowrap}
.rch .ph::after{content:"";position:absolute;z-index:-1;left:-.04em;right:-.04em;bottom:.09em;height:.3em;border-radius:.08em;background:var(--rline);transform:scaleX(0);transform-origin:0 50%;opacity:0}
.rch .ph.hit::after{animation:rch-mark 1.8s cubic-bezier(.5,0,.2,1)}
@keyframes rch-mark{0%{transform:scaleX(0);opacity:1}28%{transform:scaleX(1);opacity:1}76%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1);opacity:0}}
.rch .lead{max-width:760px;margin:16px auto 0;font-size:clamp(14.5px,1.3vw,17px);line-height:1.58;color:var(--muted)}
.rch .ctas{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:20px}
.rch .ctas .hbtn{height:44px;padding:0 20px;border-radius:12px;font-size:14.5px}
.rch .beacon{position:absolute;z-index:5;left:50%;top:395px;width:58px;height:58px;margin-left:-29px}
.rch .btile{width:100%;height:100%;border-radius:18px;background:rgba(255,255,255,.94);border:1px solid rgba(15,118,110,.2);display:grid;place-items:center;box-shadow:0 0 0 6px rgba(255,255,255,.65),0 18px 34px -12px rgba(var(--ac),.45)}
.rch .compose{position:absolute;z-index:5;left:50%;top:468px;pointer-events:none}
.rch .cen{position:absolute;left:0;top:0;transform:translateX(-50%);width:max-content}
.rch .cbox{display:flex;align-items:center;gap:8px;height:30px;padding:0 13px 0 5px;border-radius:999px;background:rgba(255,255,255,.94);border:1px solid rgba(55,53,47,.08);box-shadow:0 14px 30px -14px rgba(30,40,35,.4);font-size:13px;white-space:nowrap;transform:scale(0);transform-origin:50% 0}
.rch .cbox .lab{height:20px;padding:0 8px;border-radius:999px;background:var(--tint);color:var(--route2);font:500 11px/20px "JetBrains Mono",monospace}
.rch .caret{width:1.5px;height:14px;margin-left:-6px;background:var(--route);animation:rch-blink 1s steps(1) infinite}
@keyframes rch-blink{50%{opacity:0}}
.rch .crowd{position:absolute;z-index:2;left:0;right:0;top:520px;height:350px;pointer-events:none}
.rch .pw{position:absolute;left:0}
.rch .pe{width:100%;height:100%;will-change:transform;transform-origin:50% 88%}
.rch .hp{position:relative;width:100%;height:100%}
.rch .pw img{display:block;width:100%;height:100%;transition:filter .45s,transform .5s}
.rch .ok{position:absolute;left:64%;top:8%;width:24px;height:24px;border-radius:50%;background:var(--route);box-shadow:0 0 0 2.5px #fff;display:grid;place-items:center;transform:scale(0);transition:transform .45s}
.rch .ok svg{width:13px;height:13px}
.rch .pw.done .ok{transform:scale(1)}
.rch .tip{position:absolute;z-index:4;left:0;top:0;pointer-events:none;will-change:transform}
.rch .tip .cen{top:auto;bottom:0}
.rch .tbox{position:relative;display:flex;align-items:center;gap:8px;height:36px;padding:0 13px 0 7px;border-radius:12px;background:var(--panel);border:1px solid rgba(55,53,47,.08);box-shadow:0 18px 40px -16px rgba(30,40,35,.42);font-size:13px;font-weight:600;white-space:nowrap;transform:scale(0);transform-origin:50% 100%}
.rch .tbox::after{content:"";position:absolute;left:50%;bottom:-5px;width:9px;height:9px;margin-left:-5px;background:var(--panel);border-right:1px solid rgba(55,53,47,.08);border-bottom:1px solid rgba(55,53,47,.08);transform:rotate(45deg)}
.rch .tbox.reply{font-weight:500}
.rch .tg{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:6px;font-size:12px;font-weight:500}
.rch .tg.caution{color:#7a5a12;background:#fbf3db}
.rch .tg.route{color:rgb(28,107,58);background:rgb(219,237,219)}
.rch .tg.plain{color:rgb(75,74,71);background:rgb(239,239,237)}

/* === Pro Sign-In Orbital Portal === */
@keyframes floo-rise{from{opacity:0;transform:translateY(12px)}}
@keyframes floo-orbit{to{transform:rotate(360deg)}}
@keyframes floo-wave{0%{transform:scale(1);opacity:0}10%{opacity:.9}100%{transform:scale(3.3);opacity:0}}
@keyframes floo-sweep{0%,60%{left:-50%}100%{left:130%}}
.floo-signin{--tx:0px;--ty:0px;position:fixed;inset:0;z-index:950;overflow:hidden;background:#07090f;color:#f8fafc;display:none;flex-direction:column;justify-content:space-between;font-family:Inter,ui-sans-serif,system-ui,sans-serif;transition:background .3s,color .3s}
.floo-signin.is-light{background:#f4f8f5;color:#0f172a}
.floo-signin .glow{position:absolute;inset:-20%;background:radial-gradient(circle at 50% 48%,rgba(2,238,255,.14),rgba(15,118,110,.18) 28%,rgba(7,9,15,0) 64%);transform:translate3d(var(--tx),var(--ty),0);pointer-events:none}
.floo-signin.is-light .glow{background:radial-gradient(circle at 50% 48%,rgba(20,184,166,.16),rgba(15,118,110,.1) 32%,rgba(244,248,245,0) 68%)}
.floo-signin .rings{position:absolute;left:50%;top:50%;width:1800px;height:1800px;margin:-900px 0 0 -900px;transform:translate3d(calc(var(--tx) * 1.4),calc(var(--ty) * 1.4),0);pointer-events:none}
.floo-signin .rings .base{fill:none;stroke:rgba(148,163,184,.08);stroke-width:1}
.floo-signin.is-light .rings .base{stroke:rgba(15,23,42,.08)}
.floo-signin .rings .arc{fill:none;stroke:url(#floo-arc-gradient);stroke-width:1.6;stroke-linecap:round;transform-origin:1000px 1000px;animation:floo-orbit var(--duration,45s) linear infinite}
.floo-signin.is-light .rings .arc{opacity:.75}
.floo-signin .rings .arc.reverse{animation-direction:reverse}
.floo-signin .rings .wave{fill:none;stroke:rgba(2,238,255,.16);stroke-width:1.2;transform-origin:1000px 1000px;animation:floo-wave 7s cubic-bezier(.16,1,.3,1) infinite}
.floo-signin.is-light .rings .wave{stroke:rgba(15,118,110,.22)}
.floo-signin .rings .wave-b{animation-delay:-3.5s}
.floo-signin .top,.floo-signin .foot{position:relative;z-index:5;display:flex;align-items:center;justify-content:space-between;padding:20px 28px;font-size:13px;color:#94a3b8}
.floo-signin.is-light .top,.floo-signin.is-light .foot{color:#475569}
.floo-signin .col{position:relative;z-index:5;width:100%;max-width:390px;margin:auto;padding:24px 20px;display:flex;flex-direction:column}
.floo-signin .rise{animation:floo-rise .55s cubic-bezier(.16,1,.3,1) both}
.floo-signin .mark{width:58px;height:44px;margin:0 auto 18px;border-radius:12px;background:rgba(15,23,42,.88);border:1px solid rgba(148,163,184,.25);display:grid;place-items:center;box-shadow:0 0 0 6px rgba(45,212,191,.14)}
.floo-signin.is-light .mark{background:rgba(255,255,255,.95);border-color:#cbd5e1;box-shadow:0 6px 18px -4px rgba(15,23,42,.12)}
.floo-signin h1{margin:0;text-align:center;font-size:26px;font-weight:700;color:#f8fafc}
.floo-signin.is-light h1{color:#0f172a}
.floo-signin .sub{margin:6px 0 20px;text-align:center;font-size:13.5px;color:#94a3b8}
.floo-signin.is-light .sub{color:#475569}
.floo-signin .field{display:flex;align-items:center;gap:10px;height:46px;padding:0 14px;margin-bottom:11px;border-radius:12px;border:1px solid rgba(148,163,184,.18);background:rgba(15,23,42,.72);backdrop-filter:blur(12px);color:#cbd5e1}
.floo-signin.is-light .field{border-color:#cbd5e1;background:rgba(255,255,255,.9);color:#0f172a;box-shadow:0 4px 14px -4px rgba(15,23,42,.06)}
.floo-signin .field:focus-within{border-color:#2dd4bf;box-shadow:0 0 0 3px rgba(45,212,191,.15)}
.floo-signin.is-light .field:focus-within{border-color:#0f766e;box-shadow:0 0 0 3px rgba(15,118,110,.14)}
.floo-signin .field input{flex:1;background:transparent;border:none;outline:none;color:#f8fafc;font-size:14px}
.floo-signin.is-light .field input{color:#0f172a}
.floo-signin .field input::placeholder{color:#64748b}
.floo-signin.is-light .field input::placeholder{color:#94a3b8}
.floo-signin .primary{position:relative;overflow:hidden;height:46px;margin-top:6px;border-radius:12px;border:none;background:linear-gradient(135deg,#0f766e,#0d9488);color:#fff;font-size:14.5px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;box-shadow:0 12px 28px -8px rgba(15,118,110,.7)}
.floo-signin .primary::after{content:"";position:absolute;top:0;left:-50%;width:40%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.22),transparent);transform:skewX(-20deg);animation:floo-sweep 3.8s ease-in-out infinite}
.rch .hero-highlights{display:none}
@media (max-width: 768px){
  .rch{min-height:100dvh;height:auto;overflow-x:hidden;overflow-y:auto;display:flex;flex-direction:column;padding-bottom:24px}
  .rch .bg i{filter:none;opacity:.22;animation:none}
  .rch .hbtn,.floo-signin .field{backdrop-filter:none}
  .rch .nav{position:relative;height:auto;padding:12px 0}
  .rch .nav .in{padding:0 14px;gap:8px}
  .rch .brand{font-size:17px}
  .rch .acts{gap:6px}
  .rch .mode-switch .mode-btn{padding:5px 8px;font-size:12px}
  .rch .hbtn{height:40px;padding:0 12px;font-size:13px}
  .rch .hero{position:relative;top:auto;left:auto;right:auto;padding:16px 16px 12px;z-index:6}
  .rch .kick{font-size:10.5px;letter-spacing:.1em}
  .rch h1{font-size:clamp(30px,8.6vw,42px);margin-top:10px;line-height:1.1}
  .rch .lead{font-size:14px;margin-top:12px;line-height:1.55}
  .rch .ctas{flex-direction:column;align-items:stretch;margin-top:18px;gap:10px;max-width:340px;margin-left:auto;margin-right:auto}
  .rch .ctas .hbtn{height:48px;font-size:15px;border-radius:14px;width:100%}
  .rch .hero-highlights{display:grid;grid-template-columns:1fr;gap:10px;margin:18px auto 0;max-width:360px;text-align:left}
  .rch .hh-card{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.94);border:1px solid rgba(15,118,110,.16);box-shadow:0 8px 20px -10px rgba(15,23,42,.12)}
  .rch .hh-ico{width:38px;height:38px;border-radius:10px;background:#e6f4f1;color:#0f766e;display:grid;place-items:center;font-size:18px;flex-shrink:0}
  .rch .hh-title{font-size:13.5px;font-weight:700;color:#0f172a;line-height:1.25}
  .rch .hh-sub{font-size:12px;color:#475569;margin-top:2px;line-height:1.35}
  .rch .beacon,.rch .compose{display:none}
  .rch .crowd{position:relative;top:auto;left:auto;right:auto;height:190px;margin-top:8px;overflow:hidden}
  .rch .fx{display:none}
  .floo-signin{overflow-y:auto;-webkit-overflow-scrolling:touch}
  .floo-signin .rings .arc,.floo-signin .rings .wave{animation:none}
  .floo-signin .rings{width:900px;height:900px;margin:-450px 0 0 -450px;opacity:.55}
  .floo-signin .top,.floo-signin .foot{padding:14px 16px;font-size:12px}
  .floo-signin .col{padding:12px 16px 24px}
  .floo-signin .role-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}
  .floo-signin .role-grid .btn{min-height:42px;font-size:13px}
  .floo-signin .field{height:48px}
  .floo-signin .primary{height:48px;font-size:15px}
}
`;

let animRaf = 0;
let pointerMoveHandler = null;

export function stopHeroAnimation() {
  if (animRaf) {
    cancelAnimationFrame(animRaf);
    animRaf = 0;
  }
  if (pointerMoveHandler) {
    window.removeEventListener('pointermove', pointerMoveHandler);
    pointerMoveHandler = null;
  }
}

export function renderHeroGate(container, state, onAuthenticated) {
  stopHeroAnimation();
  const lang = state.lang || 'en';
  const copy = HERO_COPY[lang] || HERO_COPY.en;

  container.innerHTML = `
    <div class="rch" id="rch-root">
      <style>${HERO_CSS}</style>
      <div class="bg" aria-hidden="true">
        <i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i>
        <div class="dome"></div>
      </div>

      <header class="nav">
        <div class="in">
          <div class="brand">
            <span style="width:38px;height:32px;border-radius:9px;background:rgba(255,255,255,.92);border:1px solid rgba(15,23,42,.1);display:grid;place-items:center;padding:3px;">
              <img src="/images/dawasetu-icon.png" alt="DawaSetu" style="width:100%;height:100%;object-fit:contain;" />
            </span>
            <span>DawaSetu <span style="font-size:13px;font-weight:600;color:#0f766e;">दवासेतु</span></span>
          </div>
          <div class="acts">
            <div class="mode-switch" role="group" aria-label="Language">
              <button type="button" class="mode-btn ${lang === 'en' ? 'active' : ''}" data-hero-lang="en">EN</button>
              <button type="button" class="mode-btn ${lang === 'hi' ? 'active' : ''}" data-hero-lang="hi">हिं</button>
              <button type="button" class="mode-btn ${lang === 'bn' ? 'active' : ''}" data-hero-lang="bn">বাং</button>
            </div>
            <button type="button" class="hbtn pri" id="hero-open-login">${copy.loginBtn}</button>
          </div>
        </div>
      </header>

      <main class="hero">
        <span class="kick"><i></i>${copy.kick}</span>
        <h1>
          <span class="ph p1">${copy.h1a} ${copy.h1b}</span>
          <span class="ph p2"><em>${copy.h1c} ${copy.h1d}</em></span>
        </h1>
        <p class="lead">${copy.lead}</p>
        <div class="ctas">
          <button type="button" class="hbtn pri" id="hero-cta-patient">${copy.cta1}</button>
          <button type="button" class="hbtn" id="hero-cta-pharma">${copy.cta2}</button>
        </div>
        <div class="hero-highlights">
          <div class="hh-card">
            <div class="hh-ico">📍</div>
            <div>
              <div class="hh-title">${lang === 'bn' ? 'লাইভ ওষুধের স্টক ও দাম' : lang === 'hi' ? 'लाइव दवा स्टॉक और कीमत' : 'Live Local Stock & MRP'}</div>
              <div class="hh-sub">${lang === 'bn' ? 'কাছের দোকান ও জন ঔষধি বিকল্প দেখুন' : lang === 'hi' ? 'नज़दीकी केमिस्ट और जन औषधि विकल्प देखें' : 'Compare nearby chemists & Jan Aushadhi'}</div>
            </div>
          </div>
          <div class="hh-card">
            <div class="hh-ico">⏱️</div>
            <div>
              <div class="hh-title">${lang === 'bn' ? '৩০ মিনিটের QR বুকিং' : lang === 'hi' ? '30-मिनट QR स्टॉक लॉक' : '30-Minute QR Hold'}</div>
              <div class="hh-sub">${lang === 'bn' ? 'দোকানে যাওয়ার আগেই ওষুধ রিজার্ভ করুন' : lang === 'hi' ? 'जाने से पहले अपनी दवा रिज़र्व करें' : 'Lock stock before you travel to the shop'}</div>
            </div>
          </div>
          <div class="hh-card">
            <div class="hh-ico">🛵</div>
            <div>
              <div class="hh-title">${lang === 'bn' ? '২৪×৭ রাইডার ও লাইভ GPS' : lang === 'hi' ? '24×7 राइडर और लाइव GPS' : '24×7 Rider & Live GPS'}</div>
              <div class="hh-sub">${lang === 'bn' ? 'বাইক রাইডার কোথায় আছে লাইভ ট্র্যাক করুন' : lang === 'hi' ? 'अपने डिलीवरी राइडर को लाइव ट्रैक करें' : 'Track your medicine rider live on map'}</div>
            </div>
          </div>
        </div>
      </main>

      <div class="crowd" aria-hidden="true"></div>
      <canvas class="fx" aria-hidden="true"></canvas>
      <div class="beacon" aria-hidden="true">
        <div class="btile">
          <img src="/images/dawasetu-icon.png" alt="DawaSetu" style="width:42px;height:28px;object-fit:contain;" />
        </div>
      </div>
      <div class="compose" aria-hidden="true">
        <div class="cen"><div class="cbox"><span class="lab"></span><span class="txt"></span><i class="caret"></i></div></div>
      </div>
    </div>

    <!-- Full-Screen Pro Sign-In Orbital Portal (No Demo Credentials Shown) -->
    <div class="floo-signin" id="hero-login-modal">
      <div class="glow"></div>
      <svg class="rings" viewBox="0 0 2000 2000" aria-hidden="true">
        <defs>
          <linearGradient id="floo-arc-gradient" gradientUnits="userSpaceOnUse" x1="300" y1="300" x2="1700" y2="1700">
            <stop stop-color="#02EEFF" />
            <stop offset=".55" stop-color="#7FA0FF" />
            <stop offset="1" stop-color="#4B64BF" />
          </linearGradient>
        </defs>
        <circle class="wave" cx="1000" cy="1000" r="300" />
        <circle class="wave wave-b" cx="1000" cy="1000" r="300" />
        ${[300, 372, 452, 542, 644, 758, 884, 1000]
          .map((radius, index) => {
            const len = 9 + (index % 3) * 5;
            return `<circle class="base" cx="1000" cy="1000" r="${radius}" />
              <circle class="arc ${index % 2 ? 'reverse' : ''}" cx="1000" cy="1000" r="${radius}" pathLength="100" stroke-dasharray="${len} ${100 - len}" style="--duration:${38 + index * 12}s;animation-delay:${-index * 7.3}s" />`;
          })
          .join('')}
      </svg>

      <header class="top">
        <div class="floo-brand-txt" style="display:flex;align-items:center;gap:8px;font-weight:700;">
          <span style="width:34px;height:28px;border-radius:8px;background:rgba(255,255,255,.92);border:1px solid rgba(15,23,42,.12);display:grid;place-items:center;padding:2px;">
            <img src="/images/dawasetu-icon.png" alt="DawaSetu" style="width:100%;height:100%;object-fit:contain;" />
          </span>
          <span>DawaSetu</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <button type="button" id="hero-login-theme" class="btn btn-xs" style="border-radius:999px;padding:5px 11px;">☀️ Light</button>
          <button type="button" id="hero-login-close" style="background:none;border:none;color:#0f766e;font-weight:700;cursor:pointer;">${copy.backHero}</button>
        </div>
      </header>

      <main class="col">
        <form id="hero-login-form" style="display:flex;flex-direction:column;">
          <div class="mark rise">
            <img src="/images/dawasetu-icon.png" alt="DawaSetu" style="width:42px;height:26px;object-fit:contain;" />
          </div>
          <h1 class="rise">${copy.modalTitle}</h1>
          <p class="sub rise">${copy.modalSub}</p>

          <div class="rise role-grid" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:12px;">
            <button type="button" id="login-role-patient" class="btn btn-primary btn-sm">${copy.patTab}</button>
            <button type="button" id="login-role-pharma" class="btn btn-sm">${copy.phTab}</button>
            <button type="button" id="login-role-delivery" class="btn btn-sm">${copy.delivTab}</button>
            <button type="button" id="login-role-admin" class="btn btn-sm">${copy.adminTab}</button>
          </div>

          <label class="field rise">
            <input id="hero-login-phone" type="tel" placeholder="${copy.phonePlaceholder}" autocomplete="tel" required />
          </label>

          <label class="field rise">
            <input id="hero-login-pass" type="password" placeholder="${copy.passPlaceholder}" autocomplete="current-password" required />
          </label>

          <div id="hero-login-err" style="display:none;margin-bottom:10px;padding:8px 10px;border-radius:8px;background:rgba(127,29,29,.5);border:1px solid rgba(248,113,113,.4);color:#fecaca;font-size:12px;font-weight:600;"></div>

          <button type="submit" class="primary rise">${copy.submitBtn} →</button>
        </form>
      </main>

      <footer class="foot">
        <span>DawaSetu · Hyperlocal Pharmacy &amp; Delivery Grid</span>
        <span>Printed MRP Protected</span>
      </footer>
    </div>
  `;

  // Language switcher on Hero
  container.querySelectorAll('[data-hero-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-hero-lang');
      state.lang = next;
      if (state.delivery) state.delivery.lang = next;
      setLang(next);
      applyGlobalChromeI18n(next);
      renderHeroGate(container, state, onAuthenticated);
    });
  });

  // Login Portal logic (blank inputs; no demo credentials exposed on UI)
  const modal = document.getElementById('hero-login-modal');
  const phoneEl = document.getElementById('hero-login-phone');
  const passEl = document.getElementById('hero-login-pass');
  const errEl = document.getElementById('hero-login-err');
  const btnPat = document.getElementById('login-role-patient');
  const btnPh = document.getElementById('login-role-pharma');
  const btnDeliv = document.getElementById('login-role-delivery');
  const btnAdmin = document.getElementById('login-role-admin');
  const themeBtn = document.getElementById('hero-login-theme');
  let activeRole = 'patient';
  let loginTheme = localStorage.getItem('dawasetu_login_theme') || 'light';

  function applyLoginTheme() {
    const isLight = loginTheme === 'light';
    modal.classList.toggle('is-light', isLight);
    if (themeBtn) {
      themeBtn.textContent = isLight ? '🌙 Dark' : '☀️ Light';
      themeBtn.style.background = isLight ? '#ffffff' : 'rgba(15,23,42,.8)';
      themeBtn.style.color = isLight ? '#0f172a' : '#f8fafc';
      themeBtn.style.borderColor = isLight ? '#cbd5e1' : '#334155';
    }
    syncRoleButtons();
  }

  themeBtn?.addEventListener('click', () => {
    loginTheme = loginTheme === 'light' ? 'dark' : 'light';
    localStorage.setItem('dawasetu_login_theme', loginTheme);
    applyLoginTheme();
  });

  function syncRoleButtons() {
    const isLight = loginTheme === 'light';
    const inactiveStyle = isLight
      ? 'background:#ffffff;color:#475569;border-color:#cbd5e1;'
      : 'background:rgba(15,23,42,.7);color:#cbd5e1;border-color:#334155;';
    const roleBtns = [
      ['patient', btnPat],
      ['pharmacist', btnPh],
      ['delivery', btnDeliv],
      ['admin', btnAdmin],
    ];
    for (const [r, el] of roleBtns) {
      if (!el) continue;
      if (activeRole === r) {
        el.className = 'btn btn-primary btn-sm';
        el.style.cssText = '';
      } else {
        el.className = 'btn btn-sm';
        el.style.cssText = inactiveStyle;
      }
    }
  }

  function openModal(role = 'patient') {
    activeRole = role;
    phoneEl.value = '';
    passEl.value = '';
    errEl.style.display = 'none';
    applyLoginTheme();
    modal.style.display = 'flex';
  }

  // Subtle pointer parallax on the orbital portal (desktop only to prevent mobile flicker)
  if (window.innerWidth > 768) {
    let px = 0, py = 0, tx = 0, ty = 0;
    pointerMoveHandler = (e) => {
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      px += (tx - px) * 0.12;
      py += (ty - py) * 0.12;
      if (modal) {
        modal.style.setProperty('--tx', `${px * -14}px`);
        modal.style.setProperty('--ty', `${py * -10}px`);
      }
    };
    window.addEventListener('pointermove', pointerMoveHandler);
  }

  document.getElementById('hero-open-login')?.addEventListener('click', () => openModal('patient'));
  document.getElementById('hero-cta-patient')?.addEventListener('click', () => openModal('patient'));
  document.getElementById('hero-cta-pharma')?.addEventListener('click', () => openModal('patient'));
  document.getElementById('hero-login-close')?.addEventListener('click', () => {
    modal.style.display = 'none';
  });

  btnPat.addEventListener('click', () => openModal('patient'));
  btnPh.addEventListener('click', () => openModal('pharmacist'));
  btnDeliv?.addEventListener('click', () => openModal('delivery'));
  btnAdmin?.addEventListener('click', () => openModal('admin'));

  document.getElementById('hero-login-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const normalized = (phoneEl.value || '').replace(/\D/g, '').slice(-10);
    const pwd = passEl.value;
    const roleMap = {
      patient: MOCK_PATIENTS,
      pharmacist: MOCK_PHARMACISTS,
      delivery: MOCK_RIDERS,
      admin: MOCK_ADMINS,
    };
    const list = roleMap[activeRole] || [];
    const user = pwd === SHARED_DEMO_PASSWORD ? list.find((u) => u.phone === normalized) : null;
    if (!user) {
      errEl.textContent = copy.errInvalid;
      errEl.style.display = 'block';
      return;
    }
    stopHeroAnimation();
    onAuthenticated(user);
  });

  // Start Open Peeps Crowd + Canvas Arcs Animation
  startCrowdCanvas(document.getElementById('rch-root'));
}

function startCrowdCanvas(root) {
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  let seed = (Math.random() * 1e9) | 0;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  const isMobile = window.innerWidth <= 768;
  const fx = $('.fx');
  const g = fx.getContext('2d');
  const dpr = isMobile ? 1 : Math.min(devicePixelRatio || 1, 2);
  let W = root.clientWidth || window.innerWidth;
  let H = root.clientHeight || window.innerHeight;
  const size = () => {
    W = root.clientWidth || window.innerWidth;
    H = root.clientHeight || window.innerHeight;
    if (!isMobile) {
      fx.width = W * dpr;
      fx.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };
  size();

  const COL = 'rgb(15,118,110)';
  const al = (o) => `rgba(15,118,110,${o})`;
  const BY = 424;
  const TOP = isMobile ? 95 : 520;
  const BH = isMobile ? 130 : 350;

  const crowd = $('.crowd');
  const P = [];
  const fade = (p) =>
    isMobile
      ? `contrast(${(0.55 + 0.35 * p.depth).toFixed(2)})`
      : `blur(${Math.max(0, (74 - p.t) * 0.045).toFixed(2)}px) contrast(${(0.36 + 0.3 * p.depth).toFixed(2)}) brightness(${(1 / (0.68 + 0.15 * p.depth)).toFixed(2)})`;

  function place(p, anywhere) {
    p.t = 31 + rnd() * 54;
    p.depth = (p.t - 31) / 54;
    p.w = isMobile ? 86 + (p.t - 31.8) * 1.15 : 146 + (p.t - 31.8) * 2.62;
    p.h = p.w * 1.35;
    p.dir = rnd() < 0.5 ? 1 : -1;
    p.speed = 108 / (12 + rnd() * 26);
    p.x = anywhere ? -4 + rnd() * 108 : p.dir > 0 ? -10 : 110;
    p.v = 1;
    p.state = 'walk';
    p.reached = false;
    p.ph = rnd() * 6.283;
    p.f = 1.5 + p.speed * 0.22;
    p.bob = 0;
    p.px = (p.x / 100) * W;
    p.el.className = 'pw';
    p.el.style.cssText = `top:${p.t.toFixed(2)}%;width:${p.w.toFixed(1)}px;height:${p.h.toFixed(1)}px;z-index:${p.t | 0}`;
    p.img.src = PEEPS[(rnd() * PEEPS.length) | 0];
    p.img.style.filter = fade(p);
    p.img.style.transform = `scaleX(${p.dir})`;
  }

  const peepCount = isMobile ? 10 : 38;
  for (let i = 0; i < peepCount; i++) {
    const el = document.createElement('div');
    el.innerHTML =
      '<div class="pe"><div class="hp"><img alt="" draggable="false" decoding="async"><i class="ok"><svg viewBox="0 0 24 24"><path fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg></i></div></div>';
    crowd.appendChild(el);
    const p = { el, pe: el.firstChild, hp: el.firstChild.firstChild, img: el.querySelector('img') };
    place(p, true);
    P.push(p);
  }

  const head = (p) => [p.px, TOP + (BH * p.t) / 100 - p.h / 2 + p.h * 0.3 + p.bob];
  const S = [0, 1, 2].map(() => {
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.innerHTML = '<div class="cen"><div class="tbox"></div></div>';
    root.appendChild(tip);
    return { tip, box: tip.querySelector('.tbox'), p: null };
  });

  const cbox = $('.cbox');
  const clab = $('.cbox .lab');
  const ctxt = $('.cbox .txt');
  let comp = null;
  let side = 1;
  let di = 0;
  let nextAt = 0.6;

  function pop(el, on) {
    el.style.transition = 'transform 0.28s cubic-bezier(.3,1.5,.5,1), opacity 0.2s';
    el.style.transform = `scale(${on ? 1 : 0})`;
    el.style.opacity = on ? '1' : '0';
  }

  function pick() {
    const act = S.filter((s) => s.p).map((s) => s.p.px);
    const cx = W / 2;
    const ok = (p) => {
      if (p.state !== 'walk' || p.reached || p.t < 47) return false;
      const f = p.px + ((p.dir * p.speed) / 100) * W * 2.4;
      return (
        p.px > W * 0.13 &&
        p.px < W * 0.87 &&
        f > W * 0.1 &&
        f < W * 0.9 &&
        Math.abs(p.px - cx) > 120 &&
        act.every((a) => Math.abs(a - p.px) > 380)
      );
    };
    let c = P.filter(ok);
    const pref = c.filter((p) => (p.px - cx) * side > 0);
    if (pref.length) c = pref;
    if (!c.length) return null;
    side = -side;
    return c[(rnd() * c.length) | 0];
  }

  function start(now) {
    const s = S.find((x) => !x.p);
    if (!s) {
      nextAt = now + 0.2;
      return;
    }
    const p = pick();
    if (!p) {
      nextAt = now + 0.3;
      return;
    }
    s.p = p;
    s.d = SIGNALS[di++ % SIGNALS.length];
    s.t0 = now;
    s.st = 0;
    s.ly = 0;
    nextAt = now + 2.4;
    p.state = 'locked';
    p.el.style.zIndex = 200;
    p.img.style.filter = 'none';
    p.img.style.transform = `scaleX(${p.dir}) scale(1.07)`;
  }

  function drawReach(s, a, now, hx, hy) {
    const p = s.p;
    const P0 = [W / 2, BY];
    const P1 = [(P0[0] + hx) / 2, Math.min(BY, hy) - (26 + Math.abs(hx - P0[0]) * 0.07)];
    const B = (u) => {
      const v = 1 - u;
      return [
        v * v * P0[0] + 2 * v * u * P1[0] + u * u * hx,
        v * v * P0[1] + 2 * v * u * P1[1] + u * u * hy,
      ];
    };
    const seg = (u0, u1, n) => {
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const q = B(u0 + ((u1 - u0) * i) / n);
        i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
      }
      g.stroke();
    };
    g.strokeStyle = COL;
    g.lineCap = 'round';
    if (a < 3.75) {
      const R = p.w * 0.27;
      const k = Math.min(1, a / 0.5);
      const e = 1 - Math.pow(1 - k, 3);
      g.save();
      g.translate(hx, hy);
      g.rotate(now * 1.2);
      g.globalAlpha = 0.9 * k;
      g.lineWidth = 2;
      g.setLineDash([R * 0.5, R * 0.285]);
      g.beginPath();
      g.arc(0, 0, R * (2.2 - 1.2 * e), 0, 6.2832);
      g.stroke();
      g.restore();
    }
    if (a < 6.2) {
      g.save();
      g.lineWidth = 1.2;
      if (a < 3.75) {
        g.globalAlpha = 0.55;
        g.setLineDash([3, 6]);
        g.lineDashOffset = -now * 24;
        seg(0, Math.min(1, a / 0.6), 28);
      } else {
        g.globalAlpha = 0.35 * Math.min(1, (6.2 - a) / 0.4);
        seg(0, 1, 28);
      }
      g.restore();
    }
    if (a >= 2.9 && a < 3.75) {
      const u = ease((a - 2.9) / 0.85);
      const q = B(u);
      g.save();
      g.fillStyle = COL;
      g.shadowColor = al(0.8);
      g.shadowBlur = 14;
      g.beginPath();
      g.arc(q[0], q[1], 7, 0, 6.2832);
      g.fill();
      g.restore();
    }
  }

  let last = performance.now();
  let now = 0;
  const loop = (ms) => {
    const dt = Math.min(0.25, Math.max(0, (ms - last) / 1000));
    last = ms;
    now += dt;

    for (const p of P) {
      const tv = p.state === 'walk' ? 1 : p.state === 'locked' ? 0.45 : 0;
      p.v += (tv - p.v) * Math.min(1, dt * 5);
      p.x += p.dir * p.speed * p.v * dt;
      if ((p.x > 111 || p.x < -11) && p.state === 'walk') place(p, false);
      const s = Math.sin(now * Math.PI * p.f + p.ph);
      p.bob = -Math.abs(s) * (1.5 + 2.5 * p.depth) * p.v;
      p.px = (p.x / 100) * W;
      p.pe.style.transform = `translate3d(${(p.px - p.w / 2).toFixed(1)}px,${(-p.h / 2 + p.bob).toFixed(1)}px,0) rotate(${(s * 0.7 * p.v).toFixed(2)}deg)`;
    }

    if (!isMobile) {
      if (now >= nextAt) start(now);
      g.clearRect(0, 0, W, H);
    }

    for (const s of (isMobile ? [] : S)) {
      if (!s.p) continue;
      const a = now - s.t0;
      const p = s.p;
      const d = s.d;
      if (s.st < 1 && a >= 0.9) {
        s.st = 1;
        s.box.className = 'tbox';
        s.box.innerHTML = `<span class="tg ${d.tc}">${d.tag}</span>${d.signal}`;
        pop(s.box, true);
      }
      if (s.st < 2 && a >= 1.8) {
        s.st = 2;
        comp = { d, t0: now, n: -1 };
        clab.textContent = d.lab;
        ctxt.textContent = '';
        pop(cbox, true);
      }
      if (s.st < 3 && a >= 2.9) {
        s.st = 3;
        if (comp && comp.d === d) {
          pop(cbox, false);
          comp = null;
        }
        root.querySelector('.p1')?.classList.add('hit');
      }
      if (s.st < 4 && a >= 3.75) {
        s.st = 4;
        p.state = 'read';
        p.reached = true;
        p.img.style.filter = `drop-shadow(0 0 14px ${al(0.6)})`;
      }
      if (s.st < 5 && a >= 4.45) {
        s.st = 5;
        s.box.className = 'tbox reply';
        s.box.innerHTML = `<span class="tg ${d.rc}">${d.rtag}</span>“${d.reply}”`;
        root.querySelector('.p2')?.classList.add('hit');
      }
      if (s.st < 6 && a >= 6) {
        s.st = 6;
        p.el.classList.add('done');
      }
      if (s.st < 7 && a >= 6.7) {
        s.st = 7;
        pop(s.box, false);
        p.state = 'walk';
        p.el.style.zIndex = p.t | 0;
        p.img.style.transform = `scaleX(${p.dir})`;
        p.img.style.filter = `drop-shadow(0 0 8px ${al(0.45)})`;
      }
      if (a >= 7.1) {
        s.p = null;
        continue;
      }
      const [hx, hy] = head(p);
      s.hx = hx;
      s.ty = hy - p.h * 0.21 - 14;
      s.tip.style.transform = `translate(${hx.toFixed(1)}px,${s.ty.toFixed(1)}px)`;
      drawReach(s, a, now, hx, hy);
    }

    if (comp) {
      const L = comp.d.line;
      const n = Math.ceil(Math.min(1, (now - comp.t0) / 0.8) * L.length);
      if (n !== comp.n) {
        comp.n = n;
        ctxt.textContent = L.slice(0, n);
      }
    }

    animRaf = requestAnimationFrame(loop);
  };
  animRaf = requestAnimationFrame(loop);
}
