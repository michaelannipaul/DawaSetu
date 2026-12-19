from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Pharmacy(Base):
    __tablename__ = "pharmacies"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    locality: Mapped[str] = mapped_column(String(160), nullable=False)
    address: Mapped[str] = mapped_column(String(300), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    rating: Mapped[float] = mapped_column(Float, default=4.5)
    review_count: Mapped[int] = mapped_column(Integer, default=50)
    discount_pct: Mapped[float] = mapped_column(Float, default=10.0)
    is_open_day: Mapped[bool] = mapped_column(Boolean, default=True)
    is_overnight_partner: Mapped[bool] = mapped_column(Boolean, default=False)
    is_jan_aushadhi: Mapped[bool] = mapped_column(Boolean, default=False)
    cold_chain_ready: Mapped[bool] = mapped_column(Boolean, default=False)
    phone: Mapped[str] = mapped_column(String(40), default="")

    inventory_items: Mapped[list["PharmacyInventory"]] = relationship(
        back_populates="pharmacy", cascade="all, delete-orphan"
    )


class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    brand_name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    salt_composition: Mapped[str] = mapped_column(String(250), nullable=False, index=True)
    strength: Mapped[str] = mapped_column(String(80), nullable=False)
    dosage_form: Mapped[str] = mapped_column(String(64), nullable=False)
    release_profile: Mapped[str | None] = mapped_column(String(16), nullable=True)
    mrp: Mapped[float] = mapped_column(Float, nullable=False)
    schedule_tag: Mapped[str] = mapped_column(String(16), default="OTC")
    cold_chain: Mapped[bool] = mapped_column(Boolean, default=False)
    is_jan_aushadhi: Mapped[bool] = mapped_column(Boolean, default=False)


class PharmacyInventory(Base):
    __tablename__ = "pharmacy_inventory"
    __table_args__ = (UniqueConstraint("pharmacy_id", "medicine_id", name="uq_pharmacy_med"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    pharmacy_id: Mapped[str] = mapped_column(ForeignKey("pharmacies.id"), nullable=False, index=True)
    medicine_id: Mapped[str] = mapped_column(ForeignKey("medicines.id"), nullable=False, index=True)
    total_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reserved_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    expiry_months_left: Mapped[int] = mapped_column(Integer, nullable=False, default=12)

    pharmacy: Mapped["Pharmacy"] = relationship(back_populates="inventory_items")
    medicine: Mapped["Medicine"] = relationship()

    @property
    def available_qty(self) -> int:
        return max(0, self.total_qty - self.reserved_qty)


class QRBooking(Base):
    __tablename__ = "qr_bookings"

    booking_code: Mapped[str] = mapped_column(String(32), primary_key=True)
    pharmacy_id: Mapped[str] = mapped_column(ForeignKey("pharmacies.id"), nullable=False)
    items_json: Mapped[list[dict]] = mapped_column(JSON, nullable=False)
    mode: Mapped[str] = mapped_column(String(16), default="day")
    mrp_total: Mapped[float] = mapped_column(Float, nullable=False)
    discount_amount: Mapped[float] = mapped_column(Float, default=0.0)
    late_night_fee: Mapped[float] = mapped_column(Float, default=0.0)
    final_payable: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="LOCKED", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    collected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class WaitlistRequest(Base):
    __tablename__ = "waitlist_requests"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    medicine_id: Mapped[str] = mapped_column(ForeignKey("medicines.id"), nullable=False)
    patient_phone: Mapped[str] = mapped_column(String(32), nullable=False)
    notify_channel: Mapped[str] = mapped_column(String(16), default="whatsapp")
    is_night_request: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(24), default="QUEUED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
