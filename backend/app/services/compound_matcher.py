from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from ..models import Medicine, PharmacyInventory
from ..schemas import AlternativeMedicineOut, CompoundAlternativesResponse, MedicineOut


async def find_exact_compound_alternatives(
    db: AsyncSession,
    medicine_id: str,
) -> CompoundAlternativesResponse | None:
    orig = await db.get(Medicine, medicine_id)
    if orig is None:
        return None

    # Find all medicines sharing the exact (salt_composition, strength, dosage_form) tuple
    stmt = select(Medicine).where(
        Medicine.id != orig.id,
        Medicine.salt_composition == orig.salt_composition,
        Medicine.strength == orig.strength,
        Medicine.dosage_form == orig.dosage_form,
    )
    candidates = (await db.execute(stmt)).scalars().all()

    alternatives: list[AlternativeMedicineOut] = []
    for cand in candidates:
        # Check if any pharmacy has available stock > 0
        inv_stmt = select(PharmacyInventory).where(
            PharmacyInventory.medicine_id == cand.id,
            (PharmacyInventory.total_qty - PharmacyInventory.reserved_qty) > 0,
        )
        in_stock = (await db.execute(inv_stmt)).scalars().first() is not None
        if not in_stock:
            continue

        price_diff = round(orig.mrp - cand.mrp, 2)
        savings_pct = round((price_diff / orig.mrp) * 100.0, 1) if orig.mrp > 0 else 0.0
        med_out = MedicineOut.model_validate(cand)
        med_out.is_available = True
        alternatives.append(
            AlternativeMedicineOut(
                medicine=med_out,
                price_difference=price_diff,
                savings_pct=savings_pct,
                requires_pharmacist_verification=True,
            )
        )

    orig_inv_stmt = select(PharmacyInventory).where(
        PharmacyInventory.medicine_id == orig.id,
        (PharmacyInventory.total_qty - PharmacyInventory.reserved_qty) > 0,
    )
    orig_in_stock = (await db.execute(orig_inv_stmt)).scalars().first() is not None
    orig_out = MedicineOut.model_validate(orig)
    orig_out.is_available = orig_in_stock

    return CompoundAlternativesResponse(
        original_medicine=orig_out,
        alternatives=alternatives,
    )
