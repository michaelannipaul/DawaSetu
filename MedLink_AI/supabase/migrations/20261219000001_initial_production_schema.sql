create extension if not exists pgcrypto;

create type public.app_role as enum ('patient', 'pharmacist', 'pharmacy_owner', 'admin');
create type public.hold_status as enum ('active', 'redeemed', 'expired', 'cancelled');

create table public.app_users (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'patient',
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pharmacies (
  id text primary key,
  name text not null,
  address text not null,
  locality text,
  phone text,
  latitude double precision,
  longitude double precision,
  is_24x7 boolean not null default false,
  verified boolean not null default false,
  active boolean not null default true,
  cold_chain boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pharmacy_staff (
  id uuid primary key default gen_random_uuid(),
  pharmacy_id text not null references public.pharmacies(id) on delete cascade,
  user_id uuid not null references public.app_users(id) on delete cascade,
  role public.app_role not null,
  license_number text,
  active boolean not null default true,
  unique (pharmacy_id, user_id)
);

create table public.catalog (
  sku text primary key,
  brand_name text not null,
  manufacturer text,
  tier text not null,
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

create table public.inventory (
  pharmacy_id text not null references public.pharmacies(id) on delete cascade,
  sku text not null references public.catalog(sku),
  quantity integer not null default 0 check (quantity >= 0),
  held_quantity integer not null default 0 check (held_quantity >= 0),
  batch_number text,
  expiry_date date,
  mrp numeric(12,2) not null check (mrp >= 0),
  last_verified_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (pharmacy_id, sku),
  check (held_quantity <= quantity)
);

create table public.stock_holds (
  id text primary key,
  pharmacy_id text not null references public.pharmacies(id),
  patient_id uuid references public.app_users(id),
  status public.hold_status not null default 'active',
  code text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  cancelled_at timestamptz
);

create table public.stock_hold_items (
  hold_id text not null references public.stock_holds(id) on delete cascade,
  sku text not null references public.catalog(sku),
  quantity integer not null check (quantity > 0),
  primary key (hold_id, sku)
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  pharmacy_id text references public.pharmacies(id),
  actor_id uuid references public.app_users(id),
  actor_label text,
  severity text not null default 'info',
  category text not null,
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.app_users (id, role, phone)
  values (new.id, 'patient', new.phone)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

alter table public.app_users enable row level security;
alter table public.pharmacies enable row level security;
alter table public.pharmacy_staff enable row level security;
alter table public.catalog enable row level security;
alter table public.inventory enable row level security;
alter table public.stock_holds enable row level security;
alter table public.stock_hold_items enable row level security;
alter table public.audit_events enable row level security;

create policy "Users can read own profile"
  on public.app_users for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.app_users for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Public catalog"
  on public.catalog for select
  using (active = true);

create policy "Public active pharmacies"
  on public.pharmacies for select
  using (active = true);

create policy "Public inventory availability"
  on public.inventory for select
  using (
    exists (
      select 1 from public.pharmacies p
      where p.id = inventory.pharmacy_id and p.active = true
    )
  );

create policy "Patients can read own holds"
  on public.stock_holds for select
  using (patient_id = auth.uid());

create policy "Pharmacy staff can manage own pharmacy holds"
  on public.stock_holds for all
  using (
    exists (
      select 1 from public.pharmacy_staff s
      where s.user_id = auth.uid()
        and s.pharmacy_id = stock_holds.pharmacy_id
        and s.active = true
    )
  )
  with check (
    exists (
      select 1 from public.pharmacy_staff s
      where s.user_id = auth.uid()
        and s.pharmacy_id = stock_holds.pharmacy_id
        and s.active = true
    )
  );

create policy "Audit events are staff visible"
  on public.audit_events for select
  using (
    exists (
      select 1 from public.pharmacy_staff s
      where s.user_id = auth.uid()
        and (audit_events.pharmacy_id is null or s.pharmacy_id = audit_events.pharmacy_id)
        and s.active = true
    )
  );
