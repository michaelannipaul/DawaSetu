import math
from ..config import DEFAULT_RIDER_LAT, DEFAULT_RIDER_LNG
from ..models import Medicine
from ..schemas import (
    CartItemInput,
    RiderOptionOut,
    ShopCandidateOut,
    SplitOrderOptionOut,
)
from .geo import get_osrm_route, haversine_km
from .ranking import compute_mrp_compliant_pricing


def _are_opposite_directions(
    user_lat: float,
    user_lng: float,
    a_lat: float,
    a_lng: float,
    b_lat: float,
    b_lng: float,
) -> bool:
    v1_lat, v1_lng = a_lat - user_lat, a_lng - user_lng
    v2_lat, v2_lng = b_lat - user_lat, b_lng - user_lng
    mag1 = math.hypot(v1_lat, v1_lng)
    mag2 = math.hypot(v2_lat, v2_lng)
    if mag1 == 0 or mag2 == 0:
        return False
    cos_angle = (v1_lat * v2_lat + v1_lng * v2_lng) / (mag1 * mag2)
    return cos_angle < -0.25  # > ~105 degrees apart


async def solve_split_orders(
    candidates: list[ShopCandidateOut],
    cart_items: list[CartItemInput],
    medicines_by_id: dict[str, Medicine],
    user_lat: float,
    user_lng: float,
    mode: str,
    fulfillment: str,
    is_urgent: bool,
    max_pairs: int = 4,
) -> list[SplitOrderOptionOut]:
    if len(cart_items) < 2:
        return []

    required_ids = {item.medicine_id for item in cart_items}
    qty_by_id = {item.medicine_id: item.qty for item in cart_items}
    partial_shops = [c for c in candidates if 0 < c.coverage_count < len(cart_items)]

    # Build candidate pairs covering 100% of required_ids
    raw_pairs: list[tuple[ShopCandidateOut, ShopCandidateOut, list[str], list[str]]] = []
    for i in range(len(partial_shops)):
        for j in range(i + 1, len(partial_shops)):
            a = partial_shops[i]
            b = partial_shops[j]
            set_a = set(a.matched_medicine_ids)
            set_b = set(b.matched_medicine_ids)
            if not required_ids.issubset(set_a | set_b):
                continue

            shop_a_ids = [mid for mid in required_ids if mid in set_a]
            shop_b_ids = [mid for mid in required_ids if mid not in set_a and mid in set_b]
            if not shop_a_ids or not shop_b_ids:
                continue

            raw_pairs.append((a, b, shop_a_ids, shop_b_ids))

    # Pre-sort by combined composite score and take top max_pairs
    raw_pairs.sort(
        key=lambda p: (p[0].composite_score + p[1].composite_score),
        reverse=True,
    )
    top_pairs = raw_pairs[:max_pairs]

    results: list[SplitOrderOptionOut] = []
    rider_pt = (DEFAULT_RIDER_LAT, DEFAULT_RIDER_LNG)
    user_pt = (user_lat, user_lng)

    for shop_a, shop_b, a_ids, b_ids in top_pairs:
        pt_a = (shop_a.pharmacy.lat, shop_a.pharmacy.lng)
        pt_b = (shop_b.pharmacy.lat, shop_b.pharmacy.lng)

        # 1 Rider (Multi-stop): min(Rider->A->B->User, Rider->B->A->User)
        dist_ab, poly_ab = await get_osrm_route([rider_pt, pt_a, pt_b, user_pt])
        dist_ba, poly_ba = await get_osrm_route([rider_pt, pt_b, pt_a, user_pt])
        if dist_ab <= dist_ba:
            single_km, single_poly = dist_ab, poly_ab
        else:
            single_km, single_poly = dist_ba, poly_ba

        # 2 Riders (Parallel): (Rider1->A->User) + (Rider2->B->User)
        dist_r1, poly_r1 = await get_osrm_route([rider_pt, pt_a, user_pt])
        dist_r2, poly_r2 = await get_osrm_route([rider_pt, pt_b, user_pt])
        two_km = round(dist_r1 + dist_r2, 2)

        all_tuples = [
            (medicines_by_id[mid], qty_by_id[mid])
            for mid in (a_ids + b_ids)
            if mid in medicines_by_id
        ]

        weighted_discount = (
            0.0
            if mode == "night"
            else round(
                (
                    shop_a.pharmacy.discount_pct * len(a_ids)
                    + shop_b.pharmacy.discount_pct * len(b_ids)
                )
                / len(cart_items),
                2,
            )
        )

        single_pricing = compute_mrp_compliant_pricing(
            matched_items=all_tuples,
            discount_pct=weighted_discount,
            mode=mode,
            fulfillment=fulfillment,
            road_distance_km=single_km,
            rider_count=1,
        )
        two_pricing = compute_mrp_compliant_pricing(
            matched_items=all_tuples,
            discount_pct=weighted_discount,
            mode=mode,
            fulfillment=fulfillment,
            road_distance_km=two_km,
            rider_count=2,
        )

        shop_gap_km = haversine_km(pt_a[0], pt_a[1], pt_b[0], pt_b[1])
        opposite = _are_opposite_directions(user_lat, user_lng, pt_a[0], pt_a[1], pt_b[0], pt_b[1])
        recommend_two = bool(is_urgent and (shop_gap_km > 3.5 or opposite))

        results.append(
            SplitOrderOptionOut(
                shop_a=shop_a.pharmacy,
                shop_b=shop_b.pharmacy,
                shop_a_medicine_ids=a_ids,
                shop_b_medicine_ids=b_ids,
                single_rider=RiderOptionOut(
                    rider_mode="single_rider",
                    recommended=not recommend_two,
                    label="1 Rider (Multi-stop: Shop A → Shop B → You) · Lower Fuel Burn",
                    total_road_km=single_km,
                    pricing=single_pricing,
                    polylines=[single_poly],
                ),
                two_riders=RiderOptionOut(
                    rider_mode="two_riders",
                    recommended=recommend_two,
                    label="2 Riders (Parallel Pickup) · Urgent / Opposite Directions",
                    total_road_km=two_km,
                    pricing=two_pricing,
                    polylines=[poly_r1, poly_r2],
                ),
            )
        )

    results.sort(key=lambda r: r.single_rider.total_road_km)
    return results
