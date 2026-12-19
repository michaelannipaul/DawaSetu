grant usage on schema public to anon, authenticated;

grant select on public.app_users to authenticated;
grant update on public.app_users to authenticated;

grant select on public.pharmacies to anon, authenticated;

grant select on public.pharmacy_staff to authenticated;

grant select on public.catalog to anon, authenticated;

grant select on public.inventory to anon, authenticated;

grant select, insert, update on public.stock_holds to authenticated;
grant select, insert, update on public.stock_hold_items to authenticated;

grant select on public.audit_events to authenticated;

grant all privileges on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
