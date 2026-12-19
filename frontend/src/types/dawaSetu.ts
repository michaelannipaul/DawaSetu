export type TimeMode = 'day' | 'night';

export type FulfillmentMode = 'pickup' | 'delivery';

export type SplitRiderMode = 'single_rider' | 'two_riders';

export type PinStatus = 'full' | 'partial' | 'overnight' | 'closed';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface MedicineItem {
  id: string;
  brandName: string;
  saltComposition: string;
  strength: string;
  dosageForm: 'Tablet' | 'Capsule' | 'Syrup' | 'Injection' | 'Inhaler' | 'Drops';
  releaseProfile?: 'IR' | 'SR' | 'DR' | 'DSR';
  mrp: number;
  isAvailable: boolean;
  scheduleTag: 'OTC' | 'H' | 'H1';
  coldChain?: boolean;
  isJanAushadhi?: boolean;
  /** IDs of medicines sharing the exact same chemical salt tuple */
  alternativeIds?: string[];
}

export interface CartItem {
  medicine: MedicineItem;
  quantity: number;
  /** Set when user accepts a "Same Chemical Composition Found" substitute */
  substitutedFrom?: MedicineItem;
}

export interface PharmacyStockEntry {
  medicineId: string;
  qty: number;
  reservedQty: number;
  expiryMonthsLeft: number;
}

export interface Pharmacy {
  id: string;
  name: string;
  locality: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  reviewCount: number;
  /** Daytime discount % off printed MRP (0 in Night Mode — billed strictly at MRP) */
  discountPct: number;
  isOpenDay: boolean;
  isOpen24x7: boolean;
  isJanAushadhi?: boolean;
  coldChainReady?: boolean;
  phone: string;
  reliabilityScore: number; // 0 - 100
  stock: Record<string, PharmacyStockEntry>;
}

export interface PriceBreakdown {
  mrpTotal: number;
  discountAmount: number;
  lateNightOpeningFee: number;
  deliveryFee: number;
  finalPayable: number;
}

export interface ScoreBreakdown {
  coverage: number; // 0 - 100
  distance: number; // 0 - 100
  discount: number; // 0 - 100
  rating: number; // 0 - 100
  stockRisk: number; // 0 - 100 (higher = safer)
}

export interface ShopMatchResult {
  pharmacy: Pharmacy;
  distanceKm: number;
  matchedItems: CartItem[];
  missingItems: CartItem[];
  coverageCount: number;
  totalCartCount: number;
  coveragePct: number;
  isClosedForMode: boolean;
  stockRiskLabel: 'Low Risk' | 'Low Stock' | 'Near Expiry' | 'Unavailable';
  overallScore: number;
  scoreBreakdown: ScoreBreakdown;
  pricing: PriceBreakdown;
  pinStatus: PinStatus;
}

export interface SplitOrderPlan {
  id: string;
  shopA: ShopMatchResult;
  shopB: ShopMatchResult;
  shopAItems: CartItem[];
  shopBItems: CartItem[];
  singleRiderDistanceKm: number;
  twoRiderDistanceKm: number;
  singleRiderPricing: PriceBreakdown;
  twoRiderPricing: PriceBreakdown;
  combinedScore: number;
}

export type SelectedRoute =
  | { type: 'single'; shopId: string }
  | { type: 'split'; shopAId: string; shopBId: string; riderMode: SplitRiderMode }
  | null;

export interface QRReservation {
  bookingId: string;
  pharmacy: Pharmacy;
  items: CartItem[];
  pricing: PriceBreakdown;
  timeMode: TimeMode;
  createdAt: number;
  expiresAt: number;
  status: 'RESERVED' | 'COLLECTED' | 'EXPIRED';
}

export interface WaitlistEntry {
  id: string;
  medicine: MedicineItem;
  requestedAt: number;
  notifyChannel: 'sms' | 'whatsapp';
  phone: string;
  isNightRequest: boolean;
}
