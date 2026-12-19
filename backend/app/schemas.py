from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class CartItemInput(BaseModel):
    medicine_id: str
    qty: int = Field(default=1, ge=1, le=50)


class MedicineOut(BaseModel):
    id: str
    brand_name: str
    salt_composition: str
    strength: str
    dosage_form: str
    release_profile: str | None = None
    mrp: float
    schedule_tag: str
    cold_chain: bool
    is_jan_aushadhi: bool
    is_available: bool = True

    model_config = {"from_attributes": True}


class AlternativeMedicineOut(BaseModel):
    medicine: MedicineOut
    price_difference: float
    savings_pct: float
    requires_pharmacist_verification: bool = True


class CompoundAlternativesResponse(BaseModel):
    original_medicine: MedicineOut
    alternatives: list[AlternativeMedicineOut]


class PriceBreakdownOut(BaseModel):
    mrp_total: float
    discount_amount: float
    late_night_fee: float
    delivery_fee: float
    final_payable: float


class DiscoverRequest(BaseModel):
    user_lat: float = Field(default=22.9012)
    user_lng: float = Field(default=88.3915)
    items: list[CartItemInput] = Field(default_factory=list)
    mode: Literal["day", "night"] = "day"
    fulfillment: Literal["pickup", "delivery"] = "pickup"
    is_urgent: bool = False


class PharmacySummaryOut(BaseModel):
    id: str
    name: str
    locality: str
    address: str
    lat: float
    lng: float
    rating: float
    discount_pct: float
    is_overnight_partner: bool
    is_jan_aushadhi: bool
    cold_chain_ready: bool


class ShopCandidateOut(BaseModel):
    pharmacy: PharmacySummaryOut
    haversine_km: float
    road_distance_km: float
    coverage_count: int
    total_cart_count: int
    coverage_ratio: float
    matched_medicine_ids: list[str]
    missing_medicine_ids: list[str]
    stock_risk_penalty: float
    composite_score: float
    pricing: PriceBreakdownOut
    route_polyline: list[list[float]]


class RiderOptionOut(BaseModel):
    rider_mode: Literal["single_rider", "two_riders"]
    recommended: bool
    label: str
    total_road_km: float
    pricing: PriceBreakdownOut
    polylines: list[list[list[float]]]


class SplitOrderOptionOut(BaseModel):
    shop_a: PharmacySummaryOut
    shop_b: PharmacySummaryOut
    shop_a_medicine_ids: list[str]
    shop_b_medicine_ids: list[str]
    single_rider: RiderOptionOut
    two_riders: RiderOptionOut


class DiscoverResponse(BaseModel):
    mode: Literal["day", "night"]
    fulfillment: Literal["pickup", "delivery"]
    radius_km: float
    big_city_fallback: bool
    single_shop_options: list[ShopCandidateOut]
    split_order_options: list[SplitOrderOptionOut]
    all_nearby_shops: list[ShopCandidateOut]


class QRLockRequest(BaseModel):
    pharmacy_id: str
    items: list[CartItemInput] = Field(min_length=1)
    mode: Literal["day", "night"] = "day"


class QRLockResponse(BaseModel):
    booking_code: str
    pharmacy_id: str
    pharmacy_name: str
    status: str
    qr_payload: str
    expires_at: datetime
    remaining_seconds: int
    pricing: PriceBreakdownOut


class BookingStatusResponse(BaseModel):
    booking_code: str
    pharmacy_id: str
    status: str
    expires_at: datetime
    remaining_seconds: int
    pricing: PriceBreakdownOut
    items: list[dict]


class WaitlistCreateRequest(BaseModel):
    medicine_id: str
    patient_phone: str = Field(min_length=6, max_length=24)
    notify_channel: Literal["sms", "whatsapp"] = "whatsapp"
    is_night_request: bool = False


class WaitlistCreateResponse(BaseModel):
    id: str
    medicine_id: str
    notify_channel: str
    status: str
    is_night_request: bool
