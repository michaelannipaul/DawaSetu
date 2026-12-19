# Supabase setup

This is the first Supabase schema for the app. It does not delete or change the current JSON demo data.

## 1. Open SQL Editor

In the Supabase dashboard:

1. Open this project's SQL Editor.
2. Open `supabase/migrations/20261219000001_initial_production_schema.sql`.
3. Run the SQL once.

## 2. Security settings

In **Authentication > Policies and settings**:

- Enable phone OTP only if SMS/WhatsApp provider settings are configured.
- Enable email/password only for staff during the pilot.
- Leave public signup disabled until onboarding rules are ready.

Never put the service-role key in browser code or a public endpoint. For local server use only, add it to `.env` as `SUPABASE_SERVICE_ROLE_KEY=...`.

## 3. Verify

In Supabase Table Editor, confirm these tables exist:

- `app_users`
- `pharmacies`
- `pharmacy_staff`
- `catalog`
- `inventory`
- `stock_holds`
- `stock_hold_items`
- `audit_events`

Then open `http://localhost:4173/api/health`. It should report `supabaseConfigured: true`.

## 4. Seed the demo dataset

Open **Project Settings > API** and copy the **secret service_role key**. Add it only to the local `.env` file:

```text
SUPABASE_SERVICE_ROLE_KEY=your-secret-key
```

Then run:

```powershell
npm run db:seed-supabase
```

This imports the existing catalog, pharmacies, and stock into Supabase. Do not commit `.env` or place the service-role key in browser code.
