create table if not exists public.application_state (
  id smallint primary key default 1 check (id = 1),
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.application_state enable row level security;

grant select on public.application_state to anon, authenticated;
grant all privileges on public.application_state to service_role;

create policy "Application state is not directly readable"
  on public.application_state for select
  using (false);
