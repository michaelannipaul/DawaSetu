from contextlib import asynccontextmanager
import uuid
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from .config import CORS_ORIGINS, DAY_RADIUS_KM, NIGHT_RADIUS_KM
from .database import AsyncSessionLocal, Base, engine, get_db
from .models import Medicine, Pharmacy, PharmacyInventory, WaitlistRequest
from .schemas import (
    BookingStatusResponse,
    CompoundAlternativesResponse,
    DiscoverRequest,
    DiscoverResponse,
    MedicineOut,
    QRLockRequest,
    QRLockResponse,
    WaitlistCreateRequest,
    WaitlistCreateResponse,
)
from .seed import seed_database_if_empty
from .services.compound_matcher import find_exact_compound_alternatives
from .services.geo import get_osrm_route, haversine_km
from .services.qr_lock import (
    create_qr_lock,
    get_booking_status,
    scan_booking_qr,
    sweep_expired_bookings,
)
from .services.ranking import score_pharmacy_candidate
from .services.split_solver import solve_split_orders


@asynccontextmanager
async def lifespan(_app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        await seed_database_if_empty(db)
    yield
    await engine.dispose()


app = FastAPI(
    title="DawaSetu Hyperlocal Pharmacy & Delivery API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "dawasetu-backend"}


@app.get("/api/medicines/search", response_model=list[MedicineOut])
async def search_medicines(
    q: str = Query(default="", max_length=100),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Medicine)
    term = q.strip()
    if term:
        like = f"%{term}%"
        stmt = stmt.where(
            or_(
                Medicine.brand_name.ilike(like),
                Medicine.salt_composition.ilike(like),
                Medicine.dosage_form.ilike(like),
            )
        )
    meds = (await db.execute(stmt.limit(20))).scalars().all()

    results: list[MedicineOut] = []
    for med in meds:
        inv_stmt = select(PharmacyInventory).where(
            PharmacyInventory.medicine_id == med.id,
            (PharmacyInventory.total_qty - PharmacyInventory.reserved_qty) > 0,
        )
        in_stock = (await db.execute(inv_stmt)).scalars().first() is not None
        out = MedicineOut.model_validate(med)
        out.is_available = in_stock
        results.append(out)
    return results


@app.get("/api/medicines/{medicine_id}/alternatives", response_model=CompoundAlternativesResponse)
async def get_medicine_alternatives(
    medicine_id: str,
    db: AsyncSession = Depends(get_db),
):
    res = await find_exact_compound_alternatives(db, medicine_id)
    if res is None:
        raise HTTPException(status_code=404, detail="Medicine not found")
    return res


@app.post("/api/discover", response_model=DiscoverResponse)
async def discover_pharmacies(
    req: DiscoverRequest,
    db: AsyncSession = Depends(get_db),
):
    await sweep_expired_bookings(db)

    max_radius = NIGHT_RADIUS_KM if req.mode == "night" else DAY_RADIUS_KM

    ph_stmt = select(Pharmacy).options(selectinload(Pharmacy.inventory_items))
    all_pharmacies = (await db.execute(ph_stmt)).scalars().all()

    med_ids = [i.medicine_id for i in req.items]
    meds_stmt = select(Medicine).where(Medicine.id.in_(med_ids)) if med_ids else select(Medicine).limit(0)
    meds = (await db.execute(meds_stmt)).scalars().all()
    medicines_by_id = {m.id: m for m in meds}

    nearby_candidates = []
    for ph in all_pharmacies:
        if req.mode == "night" and not ph.is_overnight_partner:
            continue
        if req.mode == "day" and not ph.is_open_day:
            continue

        dist_km = haversine_km(req.user_lat, req.user_lng, ph.lat, ph.lng)
        if dist_km > max_radius:
            continue

        road_km, poly = await get_osrm_route([(ph.lat, ph.lng), (req.user_lat, req.user_lng)])
        scored = score_pharmacy_candidate(
            pharmacy=ph,
            cart_items=req.items,
            medicines_by_id=medicines_by_id,
            haversine_km_val=dist_km,
            road_distance_km=road_km,
            max_radius_km=max_radius,
            mode=req.mode,
            fulfillment=req.fulfillment,
            route_polyline=poly,
        )
        nearby_candidates.append(scored)

    nearby_candidates.sort(key=lambda c: (-c.composite_score, c.haversine_km))

    single_shop_options = [
        c for c in nearby_candidates if len(req.items) > 0 and c.coverage_count == len(req.items)
    ]

    split_order_options = await solve_split_orders(
        candidates=nearby_candidates,
        cart_items=req.items,
        medicines_by_id=medicines_by_id,
        user_lat=req.user_lat,
        user_lng=req.user_lng,
        mode=req.mode,
        fulfillment=req.fulfillment,
        is_urgent=req.is_urgent,
    )

    # big_city_fallback is True in Night Mode if any requested item has 0 local night stock
    big_city_fallback = False
    if req.mode == "night" and len(req.items) > 0:
        covered_anywhere = set()
        for c in nearby_candidates:
            covered_anywhere.update(c.matched_medicine_ids)
        big_city_fallback = any(i.medicine_id not in covered_anywhere for i in req.items)

    return DiscoverResponse(
        mode=req.mode,
        fulfillment=req.fulfillment,
        radius_km=max_radius,
        big_city_fallback=big_city_fallback,
        single_shop_options=single_shop_options,
        split_order_options=split_order_options,
        all_nearby_shops=nearby_candidates,
    )


@app.post("/api/bookings/qr-lock", response_model=QRLockResponse)
async def lock_stock_qr(
    req: QRLockRequest,
    db: AsyncSession = Depends(get_db),
):
    return await create_qr_lock(db, req)


@app.get("/api/bookings/{booking_code}", response_model=BookingStatusResponse)
async def get_booking(
    booking_code: str,
    db: AsyncSession = Depends(get_db),
):
    return await get_booking_status(db, booking_code)


@app.post("/api/bookings/{booking_code}/scan", response_model=BookingStatusResponse)
async def scan_booking(
    booking_code: str,
    db: AsyncSession = Depends(get_db),
):
    return await scan_booking_qr(db, booking_code)


@app.post("/api/waitlist", response_model=WaitlistCreateResponse)
async def create_waitlist(
    req: WaitlistCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    med = await db.get(Medicine, req.medicine_id)
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")

    wl = WaitlistRequest(
        id=f"wl-{uuid.uuid4().hex[:10]}",
        medicine_id=req.medicine_id,
        patient_phone=req.patient_phone,
        notify_channel=req.notify_channel,
        is_night_request=req.is_night_request,
        status="QUEUED",
    )
    db.add(wl)
    await db.commit()

    return WaitlistCreateResponse(
        id=wl.id,
        medicine_id=wl.medicine_id,
        notify_channel=wl.notify_channel,
        status=wl.status,
        is_night_request=wl.is_night_request,
    )
