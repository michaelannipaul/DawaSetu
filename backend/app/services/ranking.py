from ..config import DAY_WEIGHTS, LATE_NIGHT_FEE_INR, NIGHT_WEIGHTS
from ..models import Medicine, Pharmacy
from ..schemas import (
    CartItemInput,
    PharmacySummaryOut,
    PriceBreakdownOut,
    ShopCandidateOut,
)


def compute_mrp_compliant_pricing(
    matched_items: list[tuple[Medicine, int]],
    discount_pct: float,
    mode: str,
    fulfillment: str,
    road_distance_km: float,
    rider_count: int = 1,
) -> PriceBreakdownOut:
    """
    Never alter or mark up printed MRP.
    Night Mode applies 0% discount and a separate flat ₹35 Late-Night Opening Fee.
    """
    mrp_total = round(sum(med.mrp * qty for med, qty in matched_items), 2)
    effective_discount_pct = 0.0 if mode == "night" else float(discount_pct or 0.0)
    discount_amount = round(mrp_total * (effective_discount_pct / 100.0), 2)
    late_night_fee = LATE_NIGHT_FEE_INR if (mode == "night" and len(matched_items) > 0) else 0.0

    delivery_fee = 0.0
    if fulfillment == "delivery" and len(matched_items) > 0:
        base_fee = 25.0 if road_distance_km <= 2.5 else (40.0 if road_distance_km <= 6.0 else 60.0)
        delivery_fee = base_fee + (30.0 if rider_count == 2 else 0.0)

    final_payable = round(max(0.0, mrp_total - discount_amount + late_night_fee + delivery_fee), 2)
    return PriceBreakdownOut(
        mrp_total=mrp_total,
        discount_amount=discount_amount,
        late_night_fee=late_night_fee,
        delivery_fee=delivery_fee,
        final_payable=final_payable,
    )


def score_pharmacy_candidate(
    pharmacy: Pharmacy,
    cart_items: list[CartItemInput],
    medicines_by_id: dict[str, Medicine],
    haversine_km_val: float,
    road_distance_km: float,
    max_radius_km: float,
    mode: str,
    fulfillment: str,
    route_polyline: list[list[float]],
) -> ShopCandidateOut:
    inv_map = {inv.medicine_id: inv for inv in pharmacy.inventory_items}

    matched_ids: list[str] = []
    missing_ids: list[str] = []
    matched_tuples: list[tuple[Medicine, int]] = []
    has_low_stock_risk = False

    for item in cart_items:
        inv = inv_map.get(item.medicine_id)
        avail = inv.available_qty if inv else 0
        med = medicines_by_id.get(item.medicine_id)
        if inv and med and avail >= item.qty:
            matched_ids.append(item.medicine_id)
            matched_tuples.append((med, item.qty))
            if avail <= 2:
                has_low_stock_risk = True
        else:
            missing_ids.append(item.medicine_id)

    total_count = len(cart_items)
    coverage_count = len(matched_ids)
    coverage_ratio = (coverage_count / total_count) if total_count > 0 else 0.0

    weights = NIGHT_WEIGHTS if mode == "night" else DAY_WEIGHTS

    norm_distance = min(1.0, max(0.0, haversine_km_val / max(0.1, max_radius_km)))
    norm_discount = 0.0 if mode == "night" else min(1.0, max(0.0, pharmacy.discount_pct / 20.0))
    norm_rating = min(1.0, max(0.0, pharmacy.rating / 5.0))
    stock_risk_penalty = 1.0 if (has_low_stock_risk and coverage_count > 0) else 0.0

    composite_score = round(
        (
            weights.w_coverage * coverage_ratio
            - weights.w_distance * norm_distance
            + weights.w_discount * norm_discount
            + weights.w_rating * norm_rating
            - weights.w_stock_risk * stock_risk_penalty
        )
        * 100,
        2,
    )

    pricing = compute_mrp_compliant_pricing(
        matched_items=matched_tuples,
        discount_pct=pharmacy.discount_pct,
        mode=mode,
        fulfillment=fulfillment,
        road_distance_km=road_distance_km,
        rider_count=1,
    )

    summary = PharmacySummaryOut(
        id=pharmacy.id,
        name=pharmacy.name,
        locality=pharmacy.locality,
        address=pharmacy.address,
        lat=pharmacy.lat,
        lng=pharmacy.lng,
        rating=pharmacy.rating,
        discount_pct=pharmacy.discount_pct,
        is_overnight_partner=pharmacy.is_overnight_partner,
        is_jan_aushadhi=pharmacy.is_jan_aushadhi,
        cold_chain_ready=pharmacy.cold_chain_ready,
    )

    return ShopCandidateOut(
        pharmacy=summary,
        haversine_km=round(haversine_km_val, 2),
        road_distance_km=round(road_distance_km, 2),
        coverage_count=coverage_count,
        total_cart_count=total_count,
        coverage_ratio=round(coverage_ratio, 3),
        matched_medicine_ids=matched_ids,
        missing_medicine_ids=missing_ids,
        stock_risk_penalty=stock_risk_penalty,
        composite_score=composite_score,
        pricing=pricing,
        route_polyline=route_polyline,
    )
