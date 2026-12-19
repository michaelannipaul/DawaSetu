import 'dotenv/config';
import { createSeedState } from '../seed.mjs';
import { supabaseAdmin, supabaseAdminConfigured } from '../supabase.mjs';

if (!supabaseAdminConfigured || !supabaseAdmin) {
  throw new Error(
    'Set SUPABASE_SERVICE_ROLE_KEY in .env before running this server-only seed script.'
  );
}

const state = createSeedState();

const catalog = state.catalog.map((item) => ({
  sku: item.sku,
  brand_name: item.brandName,
  manufacturer: item.manufacturer || null,
  tier: item.tier,
  salt_key: item.saltKey,
  composition: item.composition || null,
  strength: item.strength || null,
  dosage_form: item.dosageForm || null,
  release_profile: item.releaseProfile || null,
  schedule: item.schedule || null,
  cold_chain: Boolean(item.coldChain),
  pack_size: item.packSize || null,
  unit_label: item.unitLabel || 'unit',
  mrp: item.mrp,
  therapeutic_class: item.therapeuticClass || null,
  clinical_note: item.clinicalNote || null,
  active: true,
}));

const pharmacies = state.pharmacies.map((pharmacy) => ({
  id: pharmacy.id,
  name: pharmacy.name,
  address: pharmacy.address,
  locality: pharmacy.ward || null,
  phone: pharmacy.phone || null,
  latitude: pharmacy.lat,
  longitude: pharmacy.lng,
  is_24x7: Boolean(pharmacy.is24x7),
  verified: Boolean(pharmacy.verified),
  active: true,
  cold_chain: Boolean(pharmacy.hasColdChain),
}));

const inventory = state.pharmacies.flatMap((pharmacy) =>
  Object.entries(pharmacy.inventory || {}).map(([sku, stock]) => ({
    pharmacy_id: pharmacy.id,
    sku,
    quantity: stock.qty,
    held_quantity: stock.held || 0,
    batch_number: stock.batch || null,
    expiry_date: stock.expiry ? `${stock.expiry}-01` : null,
    mrp: stock.mrp,
    last_verified_at: stock.lastVerified || null,
  }))
);

async function upsert(label, table, rows, conflictColumn = 'id') {
  const { error } = await supabaseAdmin
    .from(table)
    .upsert(rows, { onConflict: conflictColumn });
  if (error) throw new Error(`${label}: ${error.message}`);
  console.log(`${label}: ${rows.length} rows`);
}

await upsert('Catalog', 'catalog', catalog, 'sku');
await upsert('Pharmacies', 'pharmacies', pharmacies, 'id');
await upsert('Inventory', 'inventory', inventory, 'pharmacy_id,sku');
