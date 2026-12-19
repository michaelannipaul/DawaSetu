-- Ensure public.catalog exists (matches 20261219000001_initial_production_schema.sql)
create table if not exists public.catalog (
  sku text primary key,
  brand_name text not null,
  manufacturer text,
  tier text not null default 'branded',
  salt_key text not null,
  composition text,
  strength text,
  dosage_form text,
  release_profile text,
  schedule text,
  cold_chain boolean not null default false,
  pack_size text,
  unit_label text not null default 'unit',
  mrp numeric(12,2) not null check (mrp >= 0),
  therapeutic_class text,
  clinical_note text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.catalog enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'catalog' and policyname = 'Catalog is readable by all'
  ) then
    create policy "Catalog is readable by all"
      on public.catalog for select using (true);
  end if;
end $$;

grant select on public.catalog to anon, authenticated;
grant all privileges on public.catalog to service_role;

-- Fast trigram search indexes for large Indian medicine catalogs (100k-250k+ rows)
create extension if not exists pg_trgm;

create index if not exists idx_catalog_brand_trgm
  on public.catalog using gin (brand_name gin_trgm_ops);

create index if not exists idx_catalog_salt_trgm
  on public.catalog using gin (salt_key gin_trgm_ops);

create index if not exists idx_catalog_composition_trgm
  on public.catalog using gin (composition gin_trgm_ops);
