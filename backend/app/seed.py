from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from .models import Medicine, Pharmacy, PharmacyInventory


SEED_PHARMACIES = [
    {
        "id": "ph-chinsurah-med",
        "name": "Chinsurah Medical Hall",
        "locality": "Khadina More, Chinsurah",
        "address": "142 GT Road, Near Khadina More, Chinsurah, Hooghly 712101",
        "lat": 22.8984,
        "lng": 88.3872,
        "rating": 4.8,
        "review_count": 318,
        "discount_pct": 12.0,
        "is_open_day": True,
        "is_overnight_partner": False,
        "is_jan_aushadhi": False,
        "cold_chain_ready": True,
        "phone": "+91 98301 44210",
    },
    {
        "id": "ph-hooghly-janaushadhi",
        "name": "Hooghly Jan Aushadhi & Care",
        "locality": "Bandel Station Road",
        "address": "Shop 4, Bandel Station Approach Rd, Hooghly 712123",
        "lat": 22.9182,
        "lng": 88.3794,
        "rating": 4.7,
        "review_count": 245,
        "discount_pct": 10.0,
        "is_open_day": True,
        "is_overnight_partner": False,
        "is_jan_aushadhi": True,
        "cold_chain_ready": False,
        "phone": "+91 98302 11904",
    },
    {
        "id": "ph-imambara-24x7",
        "name": "Imambara 24x7 Night Pharmacy",
        "locality": "Hospital Gate, Chinsurah",
        "address": "Opp. Hooghly District Hospital Gate 2, Chinsurah 712101",
        "lat": 22.8915,
        "lng": 88.4018,
        "rating": 4.9,
        "review_count": 512,
        "discount_pct": 8.0,
        "is_open_day": True,
        "is_overnight_partner": True,
        "is_jan_aushadhi": False,
        "cold_chain_ready": True,
        "phone": "+91 98310 77889",
    },
    {
        "id": "ph-chandannagar-24x7",
        "name": "Strand Road 24x7 Medico",
        "locality": "Chandannagar Strand",
        "address": "28 Strand Road, Near Clock Tower, Chandannagar 712136",
        "lat": 22.8665,
        "lng": 88.3662,  # ~4.6 km from 22.9012, 88.3915 (outside 4km Day, inside 14km Night)
        "rating": 4.6,
        "review_count": 189,
        "discount_pct": 10.0,
        "is_open_day": True,
        "is_overnight_partner": True,
        "is_jan_aushadhi": False,
        "cold_chain_ready": True,
        "phone": "+91 98314 55320",
    },
    {
        "id": "ph-pipulpati-chemist",
        "name": "Pipulpati New Life Chemist",
        "locality": "Pipulpati More, Chinsurah",
        "address": "77 Station Road, Pipulpati, Chinsurah 712103",
        "lat": 22.9058,
        "lng": 88.3976,
        "rating": 4.4,
        "review_count": 98,
        "discount_pct": 15.0,
        "is_open_day": True,
        "is_overnight_partner": False,
        "is_jan_aushadhi": False,
        "cold_chain_ready": False,
        "phone": "+91 94331 20884",
    },
    {
        "id": "ph-baidyabati-hub",
        "name": "Ganges Trauma & Meds",
        "locality": "Baidyabati Crossing",
        "address": "19 GT Road, Baidyabati Crossing, Hooghly 712222",
        "lat": 22.8352,
        "lng": 88.3524,  # ~8.4 km away
        "rating": 4.5,
        "review_count": 142,
        "discount_pct": 5.0,
        "is_open_day": True,
        "is_overnight_partner": False,
        "is_jan_aushadhi": False,
        "cold_chain_ready": True,
        "phone": "+91 98318 90211",
    },
]

SEED_MEDICINES = [
    {
        "id": "med-saridon",
        "brand_name": "Saridon Advance",
        "salt_composition": "Paracetamol + Caffeine",
        "strength": "500mg + 65mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 48.0,
        "schedule_tag": "OTC",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-crocin-plus",
        "brand_name": "Crocin Pain Relief",
        "salt_composition": "Paracetamol + Caffeine",
        "strength": "500mg + 65mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 42.0,
        "schedule_tag": "OTC",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-jan-para-caf",
        "brand_name": "PMBJP Paracetamol + Caffeine",
        "salt_composition": "Paracetamol + Caffeine",
        "strength": "500mg + 65mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 18.0,
        "schedule_tag": "OTC",
        "cold_chain": False,
        "is_jan_aushadhi": True,
    },
    {
        "id": "med-pan-d",
        "brand_name": "Pan-D Capsule",
        "salt_composition": "Pantoprazole + Domperidone",
        "strength": "40mg + 30mg",
        "dosage_form": "Capsule",
        "release_profile": "DSR",
        "mrp": 215.0,
        "schedule_tag": "H",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-pantocid-dsr",
        "brand_name": "Pantocid DSR",
        "salt_composition": "Pantoprazole + Domperidone",
        "strength": "40mg + 30mg",
        "dosage_form": "Capsule",
        "release_profile": "DSR",
        "mrp": 196.0,
        "schedule_tag": "H",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-augmentin-625",
        "brand_name": "Augmentin 625 Duo",
        "salt_composition": "Amoxycillin + Clavulanic Acid",
        "strength": "500mg + 125mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 223.0,
        "schedule_tag": "H1",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-moxikind-cv",
        "brand_name": "Moxikind-CV 625",
        "salt_composition": "Amoxycillin + Clavulanic Acid",
        "strength": "500mg + 125mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 168.0,
        "schedule_tag": "H1",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-telma-am",
        "brand_name": "Telma-AM",
        "salt_composition": "Telmisartan + Amlodipine",
        "strength": "40mg + 5mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 285.0,
        "schedule_tag": "H",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-jan-telma-am",
        "brand_name": "PMBJP Telmisartan + Amlodipine",
        "salt_composition": "Telmisartan + Amlodipine",
        "strength": "40mg + 5mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 49.0,
        "schedule_tag": "H",
        "cold_chain": False,
        "is_jan_aushadhi": True,
    },
    {
        "id": "med-glycomet-sr",
        "brand_name": "Glycomet-GP 1 SR",
        "salt_composition": "Glimepiride + Metformin",
        "strength": "1mg + 500mg",
        "dosage_form": "Tablet",
        "release_profile": "SR",
        "mrp": 142.0,
        "schedule_tag": "H",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-azithral-500",
        "brand_name": "Azithral 500",
        "salt_composition": "Azithromycin",
        "strength": "500mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 132.0,
        "schedule_tag": "H1",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-insulin-glargine",
        "brand_name": "Lantus SoloStar Pen",
        "salt_composition": "Insulin Glargine",
        "strength": "100 IU/mL",
        "dosage_form": "Injection",
        "release_profile": None,
        "mrp": 710.0,
        "schedule_tag": "H",
        "cold_chain": True,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-dolo-650",
        "brand_name": "Dolo 650",
        "salt_composition": "Paracetamol",
        "strength": "650mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 33.0,
        "schedule_tag": "OTC",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-montair-lc",
        "brand_name": "Montair LC",
        "salt_composition": "Montelukast + Levocetirizine",
        "strength": "10mg + 5mg",
        "dosage_form": "Tablet",
        "release_profile": "IR",
        "mrp": 212.0,
        "schedule_tag": "H",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-ecosprin-75",
        "brand_name": "Ecosprin 75",
        "salt_composition": "Aspirin",
        "strength": "75mg",
        "dosage_form": "Tablet",
        "release_profile": "DR",
        "mrp": 15.0,
        "schedule_tag": "OTC",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
    {
        "id": "med-budecort-resp",
        "brand_name": "Budecort 0.5mg Respules",
        "salt_composition": "Budesonide",
        "strength": "0.5mg/2mL",
        "dosage_form": "Inhaler",
        "release_profile": None,
        "mrp": 158.0,
        "schedule_tag": "H",
        "cold_chain": False,
        "is_jan_aushadhi": False,
    },
]

# Stock layout:
# 5-med demo cart: ['med-pan-d', 'med-augmentin-625', 'med-azithral-500', 'med-telma-am', 'med-glycomet-sr']
# - Shop A (ph-chinsurah-med): holds 3 items (pan-d, augmentin-625, azithral-500)
# - Shop B (ph-hooghly-janaushadhi): holds 2 items (telma-am, glycomet-sr)
# - Night 24x7 Shop (ph-chandannagar-24x7 at ~4.6 km): holds all 5 items (outside 4km Day, inside 14km Night)
# - Imambara 24x7 (ph-imambara-24x7): holds 4 items + 1 strip of insulin for 409 lock test
SEED_INVENTORY = [
    # Chinsurah Medical Hall (3 of 5 demo items)
    ("ph-chinsurah-med", "med-pan-d", 18, 0, 14),
    ("ph-chinsurah-med", "med-augmentin-625", 12, 0, 11),
    ("ph-chinsurah-med", "med-azithral-500", 9, 0, 9),
    ("ph-chinsurah-med", "med-crocin-plus", 24, 0, 18),
    ("ph-chinsurah-med", "med-pantocid-dsr", 14, 0, 15),
    ("ph-chinsurah-med", "med-dolo-650", 30, 0, 20),
    ("ph-chinsurah-med", "med-insulin-glargine", 4, 0, 8),

    # Hooghly Jan Aushadhi & Care (remaining 2 of 5 demo items)
    ("ph-hooghly-janaushadhi", "med-telma-am", 15, 0, 16),
    ("ph-hooghly-janaushadhi", "med-glycomet-sr", 20, 0, 12),
    ("ph-hooghly-janaushadhi", "med-jan-para-caf", 40, 0, 20),
    ("ph-hooghly-janaushadhi", "med-jan-telma-am", 32, 0, 17),
    ("ph-hooghly-janaushadhi", "med-moxikind-cv", 16, 0, 10),
    ("ph-hooghly-janaushadhi", "med-ecosprin-75", 25, 0, 18),

    # Imambara 24x7 Night Pharmacy (4 of 5 demo items; low-stock insulin=1 for concurrency test)
    ("ph-imambara-24x7", "med-pan-d", 22, 0, 13),
    ("ph-imambara-24x7", "med-augmentin-625", 8, 0, 7),
    ("ph-imambara-24x7", "med-azithral-500", 2, 0, 4),
    ("ph-imambara-24x7", "med-telma-am", 10, 0, 15),
    ("ph-imambara-24x7", "med-crocin-plus", 30, 0, 19),
    ("ph-imambara-24x7", "med-dolo-650", 40, 0, 22),
    ("ph-imambara-24x7", "med-insulin-glargine", 1, 0, 11),

    # Strand Road 24x7 Medico (~4.6 km: outside 4km Day, inside 14km Night -> covers all 5!)
    ("ph-chandannagar-24x7", "med-pan-d", 16, 0, 14),
    ("ph-chandannagar-24x7", "med-augmentin-625", 14, 0, 12),
    ("ph-chandannagar-24x7", "med-azithral-500", 11, 0, 11),
    ("ph-chandannagar-24x7", "med-telma-am", 14, 0, 16),
    ("ph-chandannagar-24x7", "med-glycomet-sr", 12, 0, 10),
    ("ph-chandannagar-24x7", "med-montair-lc", 9, 0, 12),

    # Pipulpati New Life Chemist (partial)
    ("ph-pipulpati-chemist", "med-pan-d", 2, 0, 3),
    ("ph-pipulpati-chemist", "med-crocin-plus", 18, 0, 14),
    ("ph-pipulpati-chemist", "med-moxikind-cv", 8, 0, 12),
    ("ph-pipulpati-chemist", "med-dolo-650", 15, 0, 18),

    # Baidyabati Hub (~8.4 km, daytime only)
    ("ph-baidyabati-hub", "med-glycomet-sr", 9, 0, 9),
    ("ph-baidyabati-hub", "med-insulin-glargine", 5, 0, 10),
    ("ph-baidyabati-hub", "med-montair-lc", 12, 0, 14),
]


async def seed_database_if_empty(db: AsyncSession) -> None:
    existing = await db.scalar(select(Pharmacy.id).limit(1))
    if existing is not None:
        return

    for ph_data in SEED_PHARMACIES:
        db.add(Pharmacy(**ph_data))

    for med_data in SEED_MEDICINES:
        db.add(Medicine(**med_data))

    await db.flush()

    for ph_id, med_id, total_qty, reserved_qty, exp_months in SEED_INVENTORY:
        db.add(
            PharmacyInventory(
                pharmacy_id=ph_id,
                medicine_id=med_id,
                total_qty=total_qty,
                reserved_qty=reserved_qty,
                expiry_months_left=exp_months,
            )
        )

    await db.commit()
