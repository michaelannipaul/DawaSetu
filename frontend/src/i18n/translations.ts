export type LangCode = 'en' | 'hi' | 'bn';

export const LANG_LABELS: Record<LangCode, string> = {
  en: 'EN',
  hi: 'हिं',
  bn: 'বাং',
};

export interface TranslationDict {
  brandSub: string;
  dayMode: string;
  nightMode: string;
  pickupMode: string;
  deliveryMode: string;
  requestsBtn: string;
  nightBanner: string;
  bigCityFallback: string;
  heroTitle: string;
  heroSubtitle: string;
  step1: string;
  step2: string;
  step3: string;
  searchTitle: string;
  searchSubtitle: string;
  loadTestCart: string;
  searchPlaceholder: string;
  quickNeedsLabel: string;
  needFever: string;
  needAcidity: string;
  needSugarBp: string;
  needInfection: string;
  yourCart: string;
  emptyCart: string;
  clear: string;
  bestSingleShop: string;
  lowestFuel: string;
  splitOrderTitle: string;
  splitOrderSub: string;
  oneRider: string;
  twoRiders: string;
  recommended: string;
  urgent: string;
  lockQrBtn: string;
  orderRiderBtn: string;
  mrpTotal: string;
  dayDiscount: string;
  nightFee: string;
  deliveryFee: string;
  finalPayable: string;
  useLiveGps: string;
  locatingGps: string;
  resetGps: string;
  nearbyTitle: string;
  villagePromise: string;
  sameSaltFound: string;
  noLocalStock: string;
  pharmacistVerify: string;
  qrModalTitle: string;
  qrBookingId: string;
  qrHoldExpires: string;
  qrSimulateScan: string;
  qrCollected: string;
  waitlistTitle: string;
  waitlistSub: string;
  alertChannel: string;
  confirmAlert: string;
}

export const TRANSLATIONS: Record<LangCode, TranslationDict> = {
  en: {
    brandSub: 'Hyperlocal Medicine Discovery & 30-Min QR Lock',
    dayMode: 'Day Mode',
    nightMode: 'Night Mode',
    pickupMode: 'Self-Pickup (30-Min QR)',
    deliveryMode: 'DawaSetu Rider',
    requestsBtn: 'Requests',
    nightBanner:
      'Night Mode Active: Showing 24/7 partner shops within 14 km. Medicines billed strictly at printed MRP + ₹35 Late-Night Opening Fee (no MRP markup).',
    bigCityFallback: 'Nearest Big-City Fallback',
    heroTitle: 'Find Genuine Medicines Nearby — Zero MRP Overcharge',
    heroSubtitle:
      'Built for small towns & villages: compare local chemists, save with Jan Aushadhi generics, or lock stock for 30 mins.',
    step1: '1. Tap Need or Search',
    step2: '2. Compare Local Shops',
    step3: '3. 30m QR or Rider',
    searchTitle: 'Medicine Search & Cart',
    searchSubtitle: 'Salt-level matching across local pharmacies',
    loadTestCart: 'Load 5-Medicine Test Cart',
    searchPlaceholder: 'Search medicine or salt (Pan-D, Dolo, Paracetamol)...',
    quickNeedsLabel: 'Quick Tap Needs:',
    needFever: 'Fever / Pain',
    needAcidity: 'Gas / Acidity',
    needSugarBp: 'Sugar & BP',
    needInfection: 'Antibiotic',
    yourCart: 'Your Prescription Cart',
    emptyCart: 'Tap a quick need above or load the 5-Medicine Test Cart to compare shops.',
    clear: 'Clear',
    bestSingleShop: 'Option A · Single Shop',
    lowestFuel: 'Lowest Fuel & Fastest',
    splitOrderTitle: 'Option B · 2-Shop Split Order',
    splitOrderSub: '100% Cart Completion via 2 Nearby Pharmacies',
    oneRider: '1 Rider (Multi-stop)',
    twoRiders: '2 Riders (Parallel)',
    recommended: 'Recommended',
    urgent: 'Urgent',
    lockQrBtn: 'Lock Stock (30 Min QR)',
    orderRiderBtn: 'Order via DawaSetu Rider',
    mrpTotal: 'Printed MRP Total',
    dayDiscount: 'Shop Discount (Daytime)',
    nightFee: 'Late-Night Opening Fee (Separate)',
    deliveryFee: 'Delivery / Rider Fee',
    finalPayable: 'Final Payable Total',
    useLiveGps: 'Use My Live GPS',
    locatingGps: 'Locating GPS…',
    resetGps: 'Reset',
    nearbyTitle: 'All Evaluated Pharmacies',
    villagePromise: 'Jan Aushadhi savings + Printed MRP Guarantee',
    sameSaltFound: 'Same Chemical Composition Found',
    noLocalStock: 'No Local Stock Available',
    pharmacistVerify: 'Subject to Pharmacist Verification',
    qrModalTitle: '30-Minute QR Stock Soft-Lock',
    qrBookingId: 'Booking ID',
    qrHoldExpires: 'Hold Expires In',
    qrSimulateScan: 'Simulate Pharmacist QR Scan',
    qrCollected: 'Collected',
    waitlistTitle: 'Out-of-Stock & Night-Request Waitlist',
    waitlistSub: 'Get instant alerts when shutters open at 7 AM or stock arrives',
    alertChannel: 'Alert Channel',
    confirmAlert: 'Confirm Alert Request',
  },
  hi: {
    brandSub: 'नज़दीकी मेडिकल स्टोर खोजें और 30-मिनट QR से दवा बुक करें',
    dayMode: 'दिन (4 km)',
    nightMode: 'रात 24×7 (14 km)',
    pickupMode: 'खुद लें (30-मिनट QR)',
    deliveryMode: 'दवासेतु राइडर डिलीवरी',
    requestsBtn: 'सूचना / अनुरोध',
    nightBanner:
      'नाइट मोड चालू: 14 km में 24×7 खुली दुकानें दिख रही हैं। दवाएं केवल प्रिंटेड MRP पर मिलेंगी + ₹35 रात खुलने का शुल्क अलग से।',
    bigCityFallback: 'नज़दीकी बड़ा शहर हब',
    heroTitle: 'गाँव और कस्बे में सही दवा, सही दाम — बिना ज़्यादा MRP के',
    heroSubtitle:
      'नज़दीकी मेडिकल स्टोर की तुलना करें, जन औषधि से बचत करें, या 30 मिनट के लिए दवा लॉक करें।',
    step1: '1. दवा चुनें',
    step2: '2. दुकान देखें',
    step3: '3. QR लॉक / डिलीवरी',
    searchTitle: 'दवा खोजें और कार्ट बनाएं',
    searchSubtitle: 'असली सॉल्ट और सस्ते जन औषधि विकल्प के साथ',
    loadTestCart: '5-दवा टेस्ट कार्ट लोड करें',
    searchPlaceholder: 'दवा या सॉल्ट का नाम लिखें (Pan-D, Paracetamol)...',
    quickNeedsLabel: 'आसान चुनाव:',
    needFever: 'बुखार / दर्द',
    needAcidity: 'गैस / एसिडिटी',
    needSugarBp: 'शुगर और BP',
    needInfection: 'एंटीबायोटिक',
    yourCart: 'आपकी दवा सूची',
    emptyCart: 'ऊपर से समस्या चुनें या 5-दवा टेस्ट कार्ट लोड करें।',
    clear: 'हटाएं',
    bestSingleShop: 'विकल्प A · एक ही दुकान',
    lowestFuel: 'सबसे तेज़ और सस्ता',
    splitOrderTitle: 'विकल्प B · 2 दुकानों से पूरा ऑर्डर',
    splitOrderSub: '2 नज़दीकी दुकानों से 100% दवाएं उपलब्ध',
    oneRider: '1 राइडर (दोनों दुकान से)',
    twoRiders: '2 राइडर (तुरंत डिलीवरी)',
    recommended: 'सुझावित',
    urgent: 'अति आवश्यक',
    lockQrBtn: 'दवा लॉक करें (30 Min QR)',
    orderRiderBtn: 'राइडर से मंगाएं',
    mrpTotal: 'प्रिंटेड MRP कुल',
    dayDiscount: 'दुकान की छूट',
    nightFee: 'रात दुकान खुलने का शुल्क (अलग)',
    deliveryFee: 'डिलीवरी / राइडर शुल्क',
    finalPayable: 'कुल देय राशि',
    useLiveGps: 'मेरा लाइव GPS लें',
    locatingGps: 'GPS खोज रहे हैं…',
    resetGps: 'रीसेट',
    nearbyTitle: 'सभी नज़दीकी मेडिकल स्टोर',
    villagePromise: 'जन औषधि बचत + प्रिंटेड MRP की पक्की गारंटी',
    sameSaltFound: 'समान सॉल्ट (केमिकल) विकल्प मिला',
    noLocalStock: 'अभी नज़दीक में स्टॉक नहीं है',
    pharmacistVerify: 'फार्मासिस्ट की जांच के अधीन',
    qrModalTitle: '30-मिनट QR स्टॉक लॉक',
    qrBookingId: 'बुकिंग कोड',
    qrHoldExpires: 'समय शेष',
    qrSimulateScan: 'फार्मासिस्ट QR स्कैन टेस्ट करें',
    qrCollected: 'दवा मिल गई',
    waitlistTitle: 'स्टॉक और सुबह 7 बजे सूचना सूची',
    waitlistSub: 'दुकान खुलने या स्टॉक आने पर तुरंत अलर्ट पाएं',
    alertChannel: 'अलर्ट माध्यम',
    confirmAlert: 'अलर्ट अनुरोध पक्का करें',
  },
  bn: {
    brandSub: 'কাছের ওষুধের দোকান খুঁজুন ও ৩০ মিনিটের QR লক করুন',
    dayMode: 'দিন (4 km)',
    nightMode: 'রাত ২৪×৭ (14 km)',
    pickupMode: 'নিজে নেবেন (৩০-মি QR)',
    deliveryMode: 'দাওয়াসেতু রাইডার ডেলিভারি',
    requestsBtn: 'অনুরোধ',
    nightBanner:
      'নাইট মোড চালু: ১৪ কিমির মধ্যে ২৪×৭ খোলা দোকান দেখাচ্ছে। ওষুধের দাম কেবল প্রিন্টেড MRP + ₹৩৫ রাতের দোকান খোলার ফি।',
    bigCityFallback: 'কাছের বড় শহরের হাব',
    heroTitle: 'গ্রাম ও মফঃস্বলে আসল ওষুধ — প্রিন্টেড MRP-র বেশি দাম নয়',
    heroSubtitle:
      'কাছের ফার্মেসি তুলনা করুন, জন ঔষধিতে সাশ্রয় করুন, অথবা ৩০ মিনিটের জন্য ওষুধ বুক করুন।',
    step1: '১. ওষুধ বাছুন',
    step2: '২. দোকান দেখুন',
    step3: '৩. QR লক / ডেলিভারি',
    searchTitle: 'ওষুধ খুঁজুন ও কার্ট তৈরি করুন',
    searchSubtitle: 'সঠিক সল্ট ও সাশ্রয়ী জন ঔষধি বিকল্প সহ',
    loadTestCart: '৫-ওষুধের টেস্ট কার্ট',
    searchPlaceholder: 'ওষুধ বা সল্টের নাম লিখুন (Pan-D, Paracetamol)...',
    quickNeedsLabel: 'সহজ বাছাই:',
    needFever: 'জ্বর / ব্যথা',
    needAcidity: 'গ্যাস / অম্বল',
    needSugarBp: 'সুগার ও প্রেশার',
    needInfection: 'অ্যান্টিবায়োটিক',
    yourCart: 'আপনার ওষুধের তালিকা',
    emptyCart: 'উপরের সমস্যা বাছুন অথবা ৫-ওষুধের টেস্ট কার্ট লোড করুন।',
    clear: 'মুছুন',
    bestSingleShop: 'বিকল্প A · এক দোকান',
    lowestFuel: 'সবচেয়ে দ্রুত ও সাশ্রয়ী',
    splitOrderTitle: 'বিকল্প B · ২ দোকান মিলিয়ে অর্ডার',
    splitOrderSub: 'কাছের ২টি ফার্মেসি থেকে ১০০% ওষুধ',
    oneRider: '১ রাইডার (দুটো দোকান ঘুরে)',
    twoRiders: '২ রাইডার (জরুরি ডেলিভারি)',
    recommended: 'সেরা পছন্দ',
    urgent: 'জরুরি',
    lockQrBtn: 'ওষুধ লক করুন (৩০ মি QR)',
    orderRiderBtn: 'রাইডার দিয়ে আনান',
    mrpTotal: 'প্রিন্টেড MRP মোট',
    dayDiscount: 'দোকানের ছাড়',
    nightFee: 'রাতের দোকান খোলার ফি (আলাদা)',
    deliveryFee: 'ডেলিভারি / রাইডার ফি',
    finalPayable: 'মোট দেয় টাকা',
    useLiveGps: 'আমার লাইভ GPS নিন',
    locatingGps: 'GPS খোঁজা হচ্ছে…',
    resetGps: 'রিসেট',
    nearbyTitle: 'কাছাকাছি সব ফার্মেসি',
    villagePromise: 'জন ঔষধি সাশ্রয় + প্রিন্টেড MRP গ্যারান্টি',
    sameSaltFound: 'একই সল্ট (কেমিক্যাল) বিকল্প পাওয়া গেছে',
    noLocalStock: 'এই মুহূর্তে কাছাকাছি স্টক নেই',
    pharmacistVerify: 'ফার্মাসিস্ট যাচাই সাপেক্ষ',
    qrModalTitle: '৩০-মিনিট QR স্টক লক',
    qrBookingId: 'বুকিং কোড',
    qrHoldExpires: 'সময় বাকি',
    qrSimulateScan: 'ফার্মাসিস্ট QR স্ক্যান টেস্ট করুন',
    qrCollected: 'ওষুধ সংগৃহীত',
    waitlistTitle: 'স্টক ও সকাল ৭টা অ্যালার্ট তালিকা',
    waitlistSub: 'দোকান খুললে বা স্টক এলে সাথে সাথে খবর পান',
    alertChannel: 'অ্যালার্ট মাধ্যম',
    confirmAlert: 'অ্যালার্ট নিশ্চিত করুন',
  },
};
