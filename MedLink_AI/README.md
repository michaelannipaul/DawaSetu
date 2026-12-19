# DawaSetu (दवासेतु) — Last-Mile Medicine Availability Grid

A full-stack web platform addressing last-mile medicine availability in Tier-2, Tier-3, and fragmented Indian localities (seeded with a realistic **Durgapur — Benachity, City Centre, Bidhannagar, Muchipara, Station Belt, A-Zone Hospital Rd** network).

## Quick Start

Requires **Node.js 20+**.

```bash
npm start
# Open http://localhost:4173
```

Without `DATABASE_URL`, the app uses `data/store.json` for local development.

For PostgreSQL persistence:

```bash
npm install
cp .env.example .env
npm run db:migrate
npm start
```

With Docker available, PostgreSQL can be started with `docker compose up -d postgres`.

## Supabase setup

Follow [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) to create the production database schema in the Supabase dashboard.

Run the automated safety & workflow test suite:

```bash
npm test
```

> **Optional Real Vision OCR:** Set `GEMINI_API_KEY` before starting (`$env:GEMINI_API_KEY="..."; npm start`) to parse uploaded prescription photos using **Gemini 2.0 Flash Vision**; otherwise DawaSetu gracefully runs its deterministic uncertainty-preserving local OCR simulator.

---

## Core Capabilities Implemented

1. **Prescription Capture, Reading & HITL Verification**
   - 5 authentic messy presets (handwritten clinic slip, faded thermal print, low-light phone photo, 2-page hospital discharge PDF, late-night pediatric fever slip) rendered on HTML5 `<canvas>` + real file upload.
   - Region-level bounding boxes, confidence bands, **zoomed crop thumbnails**, sound-alike risk warnings (`Taxim-O` vs `Taxim`, `Telma-AM` vs `Telma-H`, `Pan-D` vs `Pan 40`), and **Schedule H / H1 regulatory gates**.
2. **Salt-Level Equivalence & Jan Aushadhi Generic Switching**
   - Matches strictly on normalized active salt combination (FDC-aware), strength, dosage form, release profile (`IR` vs `SR`/`DR`/`DSR`), and cold-chain class.
   - Automatically **blocks** unsafe mismatches (e.g., `Metformin 500 IR` for `Metformin 500 SR`, plain `Pantoprazole` for `Pan-D`).
   - Side-by-side Branded MRP vs Generic vs **PMBJP Jan Aushadhi** savings.
3. **Zero-App Reverse Pings & Lightweight Chemist Coordination**
   - Live SSE-synchronized reverse-ping broadcasts with **WhatsApp-style cards**, **1-tap mobile web link tokens (`/ping/:token`)**, and **mixed Bengali/Hindi/English voice fallback parsing**.
   - One-click **Auto-Simulate Replies** for rapid walkthroughs.
4. **Context-Aware Pharmacy Ranking & Reliability Scoring**
   - Adaptive weights across **Daytime Local Belt (2.8 km)**, **Overnight 24×7 Reach (8.5 km)**, and **Emergency Hub Escalation (12 km)**.
   - Transparent 6-factor score bars: Completeness, Proximity, Reliability, Fair Discount, Customer Rating, and Stock Safety (low-stock depletion & near-expiry penalties).
5. **Split-Prescription Resolution & Multi-Leg Routing**
   - Solves **single-shop 100% completion first**, then offers **capped 2-shop optimal pairings** (never 3+ shops).
   - Interactive zero-CDN SVG locality map rendering search radius rings, pulsing ping waves, cold-chain markers, and numbered route legs.
6. **Time-Bounded Stock Holds & Counter Redemption**
   - Atomic 20–30 min holds aligned to travel time, **409 Conflict double-booking protection**, and background auto-expiry sweeper returning unredeemed stock back into live circulation.
   - Auditable counter redemption enforcing Batch Number, Expiry Check, **Cold-Chain Temp (2–8°C)**, **Statutory MRP Ceiling**, and **Schedule H/H1 Pharmacist License Sign-Off**.
7. **Fulfillment Modes, Cold-Chain Awareness & Fee Transparency**
   - Self-Pickup (`₹0`), Local Delivery, and Regional Hub Escalation with completely separated, upfront pricing lines (base medicines capped at MRP, delivery, cold-chain pack, convenience fee).
8. **Overnight Mode, Emergency Reach & Price Integrity**
   - Header toggle switches UI palette, widens search radius, filters to verified 24×7 pharmacies, and strictly blocks any quote or billing above statutory MRP (`422 Unprocessable Entity`).
9. **Waitlists, Refill Alerts & Morning-Open Queues**
   - Unmet rare items (try the **Late-Night Pediatric Fever Slip**) flow directly into salt-indexed Waitlists, Morning-Open Shutter Queues, or 28-day Chronic Refill Alerts — complete with restock simulation and priority 25-min claim holds.
10. **Shop Reliability, Reputation & Auditability**
    - Merit-based leaderboard giving independent chemists and Jan Aushadhi Kendras transparent visibility based on hold-honor rate, reply speed, batch accuracy, MRP compliance, and H1 compliance.
    - Filterable chronological Audit Ledger capturing every system and pharmacist event.

---

## Project Structure

```text
server/
  index.mjs              # HTTP server, REST API, SSE live events & static router
  store.mjs              # Atomic JSON persistence (data/store.json)
  seed.mjs               # Durgapur locality dataset (9 shops, 22 SKUs, 5 messy Rx presets)
  engine/
    ocr.mjs              # Uncertainty-preserving parser + optional Gemini Vision API
    equivalence.mjs      # Strict salt/FDC/release-profile/cold-chain equivalence engine
    pricing.mjs          # Statutory MRP ceiling guard & upfront separated fee math
    ranking.mjs          # Context-aware multi-factor scoring (Day / Night / Emergency)
    routing.mjs          # Single-shop first, capped 2-shop split solver
    holds.mjs            # Atomic holds, auto-expiry sweeper, audited counter redemption
  utils/geo.mjs          # Haversine distance, town road multiplier, travel-time TTL
public/
  index.html             # Multi-workspace shell
  css/styles.css         # Day + Overnight/Emergency design system
  js/
    app.js               # Reactive state controller + SSE client
    icons.js             # Inline SVG icons
    rxCanvas.js          # Authentic messy Rx HTML5 Canvas renderer + region cropper
    mapView.js           # Interactive zero-CDN SVG locality map
    views/               # patientView, chemistView, hubView, auditView
tests/
  api.test.mjs           # Built-in node:test integration suite
```
