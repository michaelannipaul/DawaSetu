export const GLOBAL_I18N = {
  en: {
    subtitle: 'Hyperlocal · Last-Mile Medicine Grid',
    tab_patient: 'Patient & Rx',
    tab_delivery: 'Delivery & Map',
    tab_chemist: 'Chemist Zero-App',
    tab_hub: 'Holds & Waitlists',
    tab_audit: 'Reliability & Audit',
    mode_day: 'Day',
    mode_night: 'Night',
    mode_urgent: 'Urgent',
    live: 'Live',
    banner_overnight:
      'Overnight Mode Active (23:00–06:30): Filtering to verified 24×7 pharmacies · statutory MRP ceiling strictly enforced.',
    banner_emergency:
      'Emergency Mode Active: Prioritizing 24×7 regional hubs & immediate cold-chain availability · MRP watchdog active.',
    banner_back: 'Back to Day',
  },
  hi: {
    subtitle: 'लोकल · नज़दीकी दवा उपलब्धता ग्रिड',
    tab_patient: 'मरीज़ और पर्चा',
    tab_delivery: 'डिलीवरी और नक्शा',
    tab_chemist: 'केमिस्ट पोर्टल',
    tab_hub: 'होल्ड और प्रतीक्षा',
    tab_audit: 'भरोसा और ऑडिट',
    mode_day: 'दिन',
    mode_night: 'रात',
    mode_urgent: 'आपातकाल',
    live: 'लाइव',
    banner_overnight:
      'नाइट मोड चालू (23:00–06:30): केवल 24×7 खुली दुकानें · प्रिंटेड MRP से ज़्यादा कीमत पर सख्त रोक।',
    banner_emergency:
      'आपातकालीन मोड चालू: 24×7 हब और कोल्ड-चेन दवाएं प्राथमिकता पर · MRP सुरक्षा सक्रिय।',
    banner_back: 'दिन मोड पर जाएं',
  },
  bn: {
    subtitle: 'লোকাল · ওষুধ প্রাপ্যতা গ্রিড',
    tab_patient: 'রোগী ও প্রেসক্রিপশন',
    tab_delivery: 'ডেলিভারি ও ম্যাপ',
    tab_chemist: 'কেমিস্ট পোর্টাল',
    tab_hub: 'হোল্ড ও ওয়েটলিস্ট',
    tab_audit: 'বিশ্বস্ততা ও অডিট',
    mode_day: 'দিন',
    mode_night: 'রাত',
    mode_urgent: 'জরুরি',
    live: 'লাইভ',
    banner_overnight:
      'নাইট মোড চালু (২৩:০০–০৬:৩০): শুধুমাত্র ২৪×৭ খোলা ফার্মেসি · প্রিন্টেড MRP-র বেশি দাম নেওয়া নিষিদ্ধ।',
    banner_emergency:
      'জরুরি মোড চালু: ২৪×৭ হাব ও কোল্ড-চেইন ওষুধ অগ্রাধিকার · MRP সুরক্ষা সক্রিয়।',
    banner_back: 'দিন মোডে ফিরুন',
  },
};

/**
 * UI phrase dictionary across all views (preserves medicine names, salts & shop names).
 */
const PHRASE_I18N = {
  hi: {
    'Find medicines near you': 'अपने नज़दीक दवाएं खोजें',
    'Upload a prescription or enter medicines manually to get 5–6 simple nearby pharmacy recommendations with live stock, pricing, and 30-minute QR booking.':
      'पर्चा अपलोड करें या दवाएं चुनें — लाइव स्टॉक, सही MRP कीमत और 30-मिनट QR बुकिंग के साथ नज़दीकी दुकानों के सुझाव पाएं।',
    'Upload Prescription': 'पर्चा अपलोड करें',
    'Gemini Vision Live': 'Gemini विज़न लाइव',
    'Local OCR': 'लोकल OCR',
    'Handwritten slips, faded thermal prints, phone photos, or PDFs.':
      'हाथ से लिखे पर्चे, धुंधली रसीद, फोन फोटो या PDF अपलोड करें।',
    'Extract Medicines': 'दवाएं निकालें',
    'Maximum 10 MB · Review every extracted medicine before use':
      'अधिकतम 10 MB · उपयोग से पहले हर दवा की जांच करें',
    'Enter Medicines Manually': 'दवाएं खुद चुनें',
    'Live Ticket Search': 'लाइव टिकट खोज',
    'Add medicines & quantities, pick your search radius, and raise a live request.':
      'दवा और मात्रा चुनें, खोज दूरी तय करें और लाइव अनुरोध भेजें।',
    'Medicines & Quantity': 'दवाएं और मात्रा',
    '+ Add Medicine': '+ दवा जोड़ें',
    'Search Radius': 'खोज दूरी (रेडियस)',
    'Your Name': 'आपका नाम',
    'e.g. Soham': 'जैसे: सोहम',
    Preference: 'पसंद',
    'Pickup + QR Lock (₹0)': 'खुद लें + QR लॉक (₹0)',
    'Local Delivery': 'लोकल डिलीवरी',
    'Include exact salt / Jan Aushadhi cheaper equivalents':
      'समान सॉल्ट और सस्ते जन औषधि विकल्प शामिल करें',
    'Search & Raise Ticket': 'खोजें और टिकट बनाएं',
    'Prescription Review Required': 'पर्चा जांच आवश्यक है',
    'Recent Active Tickets': 'हाल के सक्रिय टिकट',
    'Back to Start': 'शुरू पर वापस जाएं',
    'Nearby Pharmacy Recommendations': 'नज़दीकी मेडिकल स्टोर सुझाव',
    'Chemist Zero-App': 'केमिस्ट ज़ीरो-ऐप',
    'Live Tickets': 'लाइव टिकट',
    'Inventory & Pricing': 'स्टॉक और कीमत',
    'Counter Redemption': 'काउंटर QR जांच',
    'Active Holds': 'सक्रिय 30-मिनट होल्ड',
    'Waitlists & Morning-Open Queue': 'प्रतीक्षा सूची और सुबह की कतार',
    'Shop Reliability Leaderboard': 'दुकान विश्वसनीयता रैंकिंग',
    'Audit Ledger': 'ऑडिट रिकॉर्ड',
    'All Events': 'सभी घटनाएं',
  },
  bn: {
    'Find medicines near you': 'আপনার কাছাকাছি ওষুধ খুঁজুন',
    'Upload a prescription or enter medicines manually to get 5–6 simple nearby pharmacy recommendations with live stock, pricing, and 30-minute QR booking.':
      'প্রেসক্রিপশন আপলোড করুন বা ওষুধ বাছুন — লাইভ স্টক, সঠিক MRP দাম এবং ৩০ মিনিটের QR বুকিং সহ কাছের ফার্মেসির তালিকা পান।',
    'Upload Prescription': 'প্রেসক্রিপশন আপলোড করুন',
    'Gemini Vision Live': 'Gemini ভিশন লাইভ',
    'Local OCR': 'লোকাল OCR',
    'Handwritten slips, faded thermal prints, phone photos, or PDFs.':
      'হাতে লেখা প্রেসক্রিপশন, ঝাপসা রসিদ, ফোনের ছবি বা PDF আপলোড করুন।',
    'Extract Medicines': 'ওষুধ বের করুন',
    'Maximum 10 MB · Review every extracted medicine before use':
      'সর্বোচ্চ ১০ MB · ব্যবহারের আগে প্রতিটি ওষুধ যাচাই করুন',
    'Enter Medicines Manually': 'নিজে ওষুধ নির্বাচন করুন',
    'Live Ticket Search': 'লাইভ টিকিট সার্চ',
    'Add medicines & quantities, pick your search radius, and raise a live request.':
      'ওষুধ ও পরিমাণ যোগ করুন, দূরত্ব বেছে নিন এবং লাইভ অনুরোধ পাঠান।',
    'Medicines & Quantity': 'ওষুধ ও পরিমাণ',
    '+ Add Medicine': '+ ওষুধ যোগ করুন',
    'Search Radius': 'খোঁজার দূরত্ব',
    'Your Name': 'আপনার নাম',
    'e.g. Soham': 'যেমন: সোহম',
    Preference: 'পছন্দ',
    'Pickup + QR Lock (₹0)': 'নিজে নেবেন + QR লক (₹0)',
    'Local Delivery': 'লোকাল ডেলিভারি',
    'Include exact salt / Jan Aushadhi cheaper equivalents':
      'একই সল্ট ও সাশ্রয়ী জন ঔষধি বিকল্প অন্তর্ভুক্ত করুন',
    'Search & Raise Ticket': 'খুঁজুন ও টিকিট তৈরি করুন',
    'Prescription Review Required': 'প্রেসক্রিপশন যাচাই প্রয়োজন',
    'Recent Active Tickets': 'সাম্প্রতিক সক্রিয় টিকিট',
    'Back to Start': 'শুরুতে ফিরুন',
    'Nearby Pharmacy Recommendations': 'কাছাকাছি ফার্মেসি সুপারিশ',
    'Chemist Zero-App': 'কেমিস্ট জিরো-অ্যাপ',
    'Live Tickets': 'লাইভ টিকিট',
    'Inventory & Pricing': 'স্টক ও দাম',
    'Counter Redemption': 'কাউন্টার QR যাচাই',
    'Active Holds': 'সক্রিয় ৩০-মি হোল্ড',
    'Waitlists & Morning-Open Queue': 'ওয়েটলিস্ট ও সকালের কিউ',
    'Shop Reliability Leaderboard': 'ফার্মেসি বিশ্বস্ততা র‍্যাঙ্কিং',
    'Audit Ledger': 'অডিট লেজার',
    'All Events': 'সব ইভেন্ট',
  },
};

export function getLang() {
  const saved = localStorage.getItem('dawasetu_lang');
  return saved === 'hi' || saved === 'bn' ? saved : 'en';
}

export function setLang(lang) {
  localStorage.setItem('dawasetu_lang', lang);
}

export function gt(lang, key) {
  const dict = GLOBAL_I18N[lang] || GLOBAL_I18N.en;
  return dict[key] || GLOBAL_I18N.en[key] || key;
}

export function applyGlobalChromeI18n(lang) {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = gt(lang, key);
  });
  document.querySelectorAll('[data-global-lang]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-global-lang') === lang);
  });
}

export function translateViewDom(rootEl, lang) {
  if (!rootEl || lang === 'en') return;
  const dict = PHRASE_I18N[lang];
  if (!dict) return;

  // Translate placeholders
  rootEl.querySelectorAll('input[placeholder]').forEach((input) => {
    const ph = input.getAttribute('placeholder');
    if (ph && dict[ph]) {
      input.setAttribute('placeholder', dict[ph]);
    }
  });

  // Walk text nodes (skip medicine dropdown options, code, mono values)
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let node;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent) continue;
    const tag = parent.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE') continue;
    if (tag === 'OPTION' && parent.closest('[data-med-select]')) continue;
    nodes.push(node);
  }

  for (const textNode of nodes) {
    const raw = textNode.nodeValue;
    if (!raw) continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (dict[trimmed]) {
      textNode.nodeValue = raw.replace(trimmed, dict[trimmed]);
    }
  }
}
