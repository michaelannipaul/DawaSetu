/**
 * Builds the 5 pharmacy subset inventories (P1–P5) from Supabase `public.catalog`
 * and writes `data/pharmacy_subsets_p1_p5.json`.
 *
 * Usage:
 *   npm run db:build-subsets
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { supabaseAdmin, supabaseAdminConfigured } from '../supabase.mjs';
import { createSeedState } from '../seed.mjs';
import { computeGenericMrp, computeNodePricing, isChronicMedicine } from '../engine/subsetPricing.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '..', '..', 'data', 'pharmacy_subsets_p1_p5.json');

const NODE_META = [
  {
    id: 'P1',
    name: 'Royal Pharmacy',
    locality: 'Topsia First Lane, Kolkata 700039',
    address: '9C, Topsia First Lane, Kolkata 700039',
    lat: 22.5432,
    lng: 88.3818,
    is24x7: false,
    isJanAushadhi: true,
    fees_inr: 0,
  },
  {
    id: 'P2',
    name: 'Neezam Medical Hall',
    locality: 'G.J. Khan Road, Topsia',
    address: '15B, G.J. Khan Road, Topsia, Kolkata 700039',
    lat: 22.5408,
    lng: 88.3832,
    is24x7: false,
    isJanAushadhi: false,
    fees_inr: 0,
  },
  {
    id: 'P3',
    name: 'SPCURE Pharmacy',
    locality: 'Topsia Road · Jinn Masjid Auto Stand',
    address: '60/1, Topsia Road, opposite Jinn Masjid Auto Stand, Kolkata 700039',
    lat: 22.5424,
    lng: 88.3865,
    is24x7: false,
    isJanAushadhi: false,
    fees_inr: 0,
  },
  {
    id: 'P4',
    name: 'Al-Shifa Blueprint',
    locality: 'Topsia Road · Young Muslim Club',
    address: '61U, Topsia Road, near Young Muslim Club, Kolkata 700039',
    lat: 22.5396,
    lng: 88.3880,
    is24x7: true,
    isJanAushadhi: false,
    fees_inr: 40,
  },
  {
    id: 'P5',
    name: 'Aman Blue Print',
    locality: 'Uttar Panchanna Gram, Topsia Road',
    address: '36/1E/1D, Topsia Road, Uttar Panchanna Gram, Kolkata 700039',
    lat: 22.5378,
    lng: 88.3935,
    is24x7: false,
    isJanAushadhi: false,
    fees_inr: 0,
  },
];

async function fetchCatalogRows() {
  if (supabaseAdminConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('catalog')
      .select('sku,brand_name,manufacturer,tier,salt_key,composition,strength,dosage_form,release_profile,mrp,cold_chain')
      .gt('mrp', 0)
      .limit(120);
    if (!error && Array.isArray(data) && data.length >= 20) {
      return { source: 'supabase', rows: data };
    }
  }
  const seed = createSeedState();
  return {
    source: 'local_seed',
    rows: seed.catalog.map((c) => ({
      sku: c.sku,
      brand_name: c.brandName,
      manufacturer: c.manufacturer,
      tier: c.tier,
      salt_key: c.saltKey,
      composition: c.composition,
      strength: c.strength,
      dosage_form: c.dosageForm,
      release_profile: c.releaseProfile,
      mrp: c.mrp,
      cold_chain: c.coldChain,
    })),
  };
}

function makeStockRow({ nodeId, item, bucket, qty }) {
  const pricing = computeNodePricing({ nodeId, mrp: item.mrp, bucket, item });
  return {
    sku: item.sku,
    brand_name: item.brand_name,
    salt_key: item.salt_key,
    composition: item.composition || item.salt_key,
    bucket,
    is_chronic: isChronicMedicine(item),
    total_qty: qty,
    reserved_qty: 0,
    available_qty: qty,
    mrp_inr: pricing.mrp_inr,
    discount_pct: pricing.discount_pct,
    selling_price: pricing.selling_price,
    fees_inr: pricing.fees_inr,
    formula: pricing.formula,
  };
}

async function main() {
  const { source, rows } = await fetchCatalogRows();

  const branded = rows.filter((r) => r.tier !== 'jan_aushadhi');
  const commonCore = branded.slice(0, Math.min(40, branded.length));
  const remaining = branded.slice(commonCore.length);
  const p2Exclusive = remaining.slice(0, Math.min(30, remaining.length));
  const p3Exclusive = remaining.slice(p2Exclusive.length, p2Exclusive.length + 30);
  const urgentSubset = commonCore.slice(0, Math.min(15, commonCore.length));
  const p5LowStockCore = commonCore.slice(0, Math.min(20, commonCore.length));

  // Build Generic / PMBI pairs for P1 strictly (~40% of branded MRP, ₹5.00 floor)
  const genericPairs = commonCore.map((item) => ({
    ...item,
    sku: `PMBI-${item.sku}`,
    brand_name: `PMBI Generic ${item.composition || item.brand_name}`,
    manufacturer: 'PMBI (Jan Aushadhi)',
    tier: 'jan_aushadhi',
    branded_reference_sku: item.sku,
    branded_reference_mrp: item.mrp,
    mrp: computeGenericMrp(item.mrp),
  }));

  const pharmacies = NODE_META.map((meta) => {
    let inventory = [];
    if (meta.id === 'P1') {
      inventory = genericPairs.map((item) =>
        makeStockRow({ nodeId: 'P1', item, bucket: 'generic_pmbi', qty: 30 })
      );
    } else if (meta.id === 'P2') {
      inventory = [
        ...commonCore.map((item) => makeStockRow({ nodeId: 'P2', item, bucket: 'common_core', qty: 40 })),
        ...p2Exclusive.map((item) => makeStockRow({ nodeId: 'P2', item, bucket: 'p2_exclusive', qty: 25 })),
      ];
    } else if (meta.id === 'P3') {
      inventory = [
        ...commonCore.map((item) => makeStockRow({ nodeId: 'P3', item, bucket: 'common_core', qty: 28 })),
        ...p3Exclusive.map((item) => makeStockRow({ nodeId: 'P3', item, bucket: 'p3_exclusive', qty: 20 })),
      ];
    } else if (meta.id === 'P4') {
      inventory = urgentSubset.map((item) =>
        makeStockRow({ nodeId: 'P4', item, bucket: 'urgent_core', qty: 18 })
      );
    } else if (meta.id === 'P5') {
      inventory = p5LowStockCore.map((item, idx) =>
        makeStockRow({ nodeId: 'P5', item, bucket: 'common_core_low', qty: (idx % 2) + 1 })
      );
    }

    return {
      ...meta,
      sku_count: inventory.length,
      inventory,
    };
  });

  const payload = {
    generated_at: new Date().toISOString(),
    source,
    summary: {
      common_core_count: commonCore.length,
      p2_exclusive_count: p2Exclusive.length,
      p3_exclusive_count: p3Exclusive.length,
      urgent_subset_count: urgentSubset.length,
      p1_generic_pair_count: genericPairs.length,
      p5_low_stock_count: p5LowStockCore.length,
    },
    pharmacies,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`Built P1–P5 subsets from ${source} -> ${OUT_PATH}`);
  console.log(JSON.stringify(payload.summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
