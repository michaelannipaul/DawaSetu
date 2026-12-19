from datetime import datetime, timedelta, timezone
import secrets
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from ..config import QR_LOCK_MINUTES
from ..database import IS_SQLITE
from ..models import Medicine, Pharmacy, PharmacyInventory, QRBooking
from ..schemas import BookingStatusResponse, PriceBreakdownOut, QRLockRequest, QRLockResponse
from .ranking import compute_mrp_compliant_pricing


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


async def sweep_expired_bookings(db: AsyncSession) -> int:
    """Releases reserved_qty for any expired LOCKED bookings."""
    now = datetime.now(timezone.utc)
    stmt = select(QRBooking).where(QRBooking.status == "LOCKED", QRBooking.expires_at <= now)
    expired = (await db.execute(stmt)).scalars().all()
    if not expired:
        return 0

    for booking in expired:
        for item in booking.items_json:
            inv_stmt = select(PharmacyInventory).where(
                PharmacyInventory.pharmacy_id == booking.pharmacy_id,
                PharmacyInventory.medicine_id == item["medicine_id"],
            )
            inv = (await db.execute(inv_stmt)).scalar_one_or_none()
            if inv:
                inv.reserved_qty = max(0, inv.reserved_qty - int(item["qty"]))
        booking.status = "EXPIRED"

    await db.commit()
    return len(expired)


async def create_qr_lock(db: AsyncSession, req: QRLockRequest) -> QRLockResponse:
    await sweep_expired_bookings(db)

    pharmacy = await db.get(Pharmacy, req.pharmacy_id)
    if not pharmacy:
        raise HTTPException(status_code=404, detail="Pharmacy not found")

    pharmacy_name = pharmacy.name
    pharmacy_discount = pharmacy.discount_pct

    if req.mode == "night" and not pharmacy.is_overnight_partner:
        raise HTTPException(status_code=400, detail="Pharmacy is closed in Night Mode")

    matched_tuples: list[tuple[Medicine, int]] = []
    items_payload: list[dict] = []

    # Lock inventory rows atomically
    for item in req.items:
        inv_stmt = select(PharmacyInventory).where(
            PharmacyInventory.pharmacy_id == req.pharmacy_id,
            PharmacyInventory.medicine_id == item.medicine_id,
        )
        if not IS_SQLITE:
            inv_stmt = inv_stmt.with_for_update()

        inv = (await db.execute(inv_stmt)).scalar_one_or_none()
        if not inv or inv.available_qty < item.qty:
            await db.rollback()
            raise HTTPException(
                status_code=409,
                detail=f"Insufficient available stock for medicine '{item.medicine_id}' at {pharmacy_name}",
            )

        med = await db.get(Medicine, item.medicine_id)
        if not med:
            await db.rollback()
            raise HTTPException(status_code=404, detail=f"Medicine '{item.medicine_id}' not found")

        inv.reserved_qty += item.qty
        matched_tuples.append((med, item.qty))
        items_payload.append({"medicine_id": med.id, "brand_name": med.brand_name, "qty": item.qty})

    pricing = compute_mrp_compliant_pricing(
        matched_items=matched_tuples,
        discount_pct=pharmacy_discount,
        mode=req.mode,
        fulfillment="pickup",
        road_distance_km=0.0,
        rider_count=1,
    )

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=QR_LOCK_MINUTES)
    booking_code = f"DS-QR-{secrets.randbelow(9000) + 1000}"

    booking = QRBooking(
        booking_code=booking_code,
        pharmacy_id=pharmacy.id,
        items_json=items_payload,
        mode=req.mode,
        mrp_total=pricing.mrp_total,
        discount_amount=pricing.discount_amount,
        late_night_fee=pricing.late_night_fee,
        final_payable=pricing.final_payable,
        status="LOCKED",
        created_at=now,
        expires_at=expires_at,
    )
    db.add(booking)
    await db.commit()

    return QRLockResponse(
        booking_code=booking_code,
        pharmacy_id=req.pharmacy_id,
        pharmacy_name=pharmacy_name,
        status="LOCKED",
        qr_payload=f"dawasetu://lock/{booking_code}/{pharmacy.id}",
        expires_at=expires_at,
        remaining_seconds=QR_LOCK_MINUTES * 60,
        pricing=pricing,
    )


async def get_booking_status(db: AsyncSession, booking_code: str) -> BookingStatusResponse:
    await sweep_expired_bookings(db)
    booking = await db.get(QRBooking, booking_code)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    now = datetime.now(timezone.utc)
    exp = _ensure_utc(booking.expires_at)
    remaining = max(0, int((exp - now).total_seconds())) if booking.status == "LOCKED" else 0

    return BookingStatusResponse(
        booking_code=booking.booking_code,
        pharmacy_id=booking.pharmacy_id,
        status=booking.status,
        expires_at=exp,
        remaining_seconds=remaining,
        pricing=PriceBreakdownOut(
            mrp_total=booking.mrp_total,
            discount_amount=booking.discount_amount,
            late_night_fee=booking.late_night_fee,
            delivery_fee=0.0,
            final_payable=booking.final_payable,
        ),
        items=booking.items_json,
    )


async def scan_booking_qr(db: AsyncSession, booking_code: str) -> BookingStatusResponse:
    await sweep_expired_bookings(db)
    booking = await db.get(QRBooking, booking_code)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if booking.status == "EXPIRED":
        raise HTTPException(status_code=410, detail="QR Hold has expired")
    if booking.status == "COLLECTED":
        raise HTTPException(status_code=409, detail="Booking already collected")

    for item in booking.items_json:
        inv_stmt = select(PharmacyInventory).where(
            PharmacyInventory.pharmacy_id == booking.pharmacy_id,
            PharmacyInventory.medicine_id == item["medicine_id"],
        )
        if not IS_SQLITE:
            inv_stmt = inv_stmt.with_for_update()
        inv = (await db.execute(inv_stmt)).scalar_one_or_none()
        if inv:
            qty = int(item["qty"])
            inv.total_qty = max(0, inv.total_qty - qty)
            inv.reserved_qty = max(0, inv.reserved_qty - qty)

    booking.status = "COLLECTED"
    booking.collected_at = datetime.now(timezone.utc)
    await db.commit()

    return await get_booking_status(db, booking_code)
