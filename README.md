<div align="center">

# DawaSetu (दवासेतु)

**Hyperlocal Last-Mile Medicine Availability, 30-Minute QR Hold & Split-Order Delivery Grid**

[![Live Demo](https://img.shields.io/badge/Live%20App-dawasetu--7dvq.onrender.com-0f766e?style=for-the-badge&logo=render&logoColor=white)](https://dawasetu-7dvq.onrender.com/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.0-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Leaflet](https://img.shields.io/badge/Leaflet-OpenStreetMap-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![Gemini AI](https://img.shields.io/badge/Google%20Gemini-Vision%20OCR-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Render](https://img.shields.io/badge/Deployed%20on-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://render.com/)

[Live App](https://dawasetu-7dvq.onrender.com/) · [Workflow](#end-to-end-workflow) · [Features](#key-features) · [Tech Stack](#tech-stack) · [Color Palette](#design-system--color-palette) · [API](#key-api-endpoints) · [Local Setup](#running-locally)

</div>

> **Live Deployment:** **[https://dawasetu-7dvq.onrender.com/](https://dawasetu-7dvq.onrender.com/)**  
> *(Hosted on Render Free tier — the first request after inactivity may take ~50 seconds to wake up.)*

---

## Problem Statement

In **Tier 2/3 Indian towns and semi-urban/village localities**, warehouse-backed 10-minute delivery apps do not exist. Patients often travel from shop to shop—especially late at night—only to find half their prescription out of stock, or miss affordable **Jan Aushadhi** generic equivalents.

**DawaSetu** solves this without dark stores by connecting **patients**, **neighborhood chemists**, **24×7 hubs**, and **local bike riders** on one real-time availability and reservation grid.

---

## End-to-End Workflow

```mermaid
flowchart LR
    A["1. Patient Search / Rx OCR<br/>(EN · हिं · বাং)"] --> B["2. Hyperlocal Discovery<br/>Day 2.8 km · Night 8.5 km · Urgent 12 km"]
    B --> C{"All items in 1 shop?"}
    C -- Yes --> D["Single-Shop Ranked Match<br/>+ Salt / Jan Aushadhi Alternatives"]
    C -- No --> E["2-Shop Split-Order Solver<br/>1-Rider Multi-Stop vs 2-Rider Parallel"]
    D --> F["3. 30-Min QR Soft-Lock<br/>Atomic reserved_qty Hold"]
    E --> F
    F --> G["4. Chemist Zero-App<br/>Confirms Stock & Scans QR"]
    G --> H{"Fulfillment Mode"}
    H -- Self-Pickup --> I["Patient Collects at Counter<br/>Hold Marked COLLECTED"]
    H -- Rider Delivery --> J["5. Rider Live GPS Map<br/>Shop → Patient Route & Handoff"]
    I --> K["6. Admin Audit & Reliability<br/>Live SSE Sync & Ledger"]
    J --> K
```

### Step-by-Step Lifecycle
1. **Search or Scan Prescription:** Patients search medicines by brand or chemical salt, or upload a prescription image/PDF parsed via Gemini Vision OCR (always reviewed and confirmed by the user).
2. **Smart Discovery & Split Solving:** DawaSetu filters open pharmacies inside the active radius (`Day`, `Night`, or `Urgent`), ranks them, and computes a **2-shop split plan** if no single shop stocks the full basket.
3. **Atomic 30-Minute QR Hold:** Locking stock increments `reserved_qty` and generates a scannable QR code (`DS-XXXX`) with a live 30-minute countdown. Expired holds automatically release stock back to the shelf.
4. **Chemist Confirmation & QR Scan:** The pharmacist confirms availability from the Chemist Zero-App counter view and scans the QR code on pickup or rider handoff.
5. **Live GPS Rider Tracking:** In delivery mode, the rider follows the route on a Leaflet map while the patient tracks the rider's live GPS position over Server-Sent Events (SSE).
6. **Admin Supervision:** The Admin portal monitors active orders, shop reliability, rider dispatches, and audit events in real time.

---

## Key Features

- **4-Role Segregated Portal:** Dedicated workspaces for **Patient**, **Pharmacist (Chemist Zero-App)**, **Delivery Rider**, and **Admin Supervisor**.
- **Trilingual Experience:** Full **English (`EN`)**, **Hindi (`हिं`)**, and **Bengali (`বাং`)** UI across the landing page, login portal, and workspace views.
- **Day / Night / Urgent Grid Modes:**
  - **Day Mode (`2.8 km`):** Balances stock coverage, distance, shop discount, rating, and low-stock risk.
  - **Night Mode (`8.5 km`, `24×7`):** Filters to overnight partners with **MRP-compliant billing** (printed MRP is never marked up; late-night opening fee is itemized separately).
  - **Urgent Mode (`12 km`):** Escalates to emergency hubs with parallel 2-rider dispatch support.
- **Exact Salt & Jan Aushadhi Matching:** Surfaces in-stock generic alternatives sharing the exact `(salt_composition, strength, dosage_form)` tuple, clearly labeled **Subject to Pharmacist Verification**.
- **Real-Time SSE Sync & Mobile-First UI:** Instant updates via `/api/events`, bottom tab navigation on mobile, and responsive Leaflet maps.

---

## Architecture & Core Algorithms

| Component | How It Works |
| :--- | :--- |
| **Spatial Filtering** | Haversine distance filter over `(lat, lng)` pharmacy coordinates with dynamic radius switching (`2.8 km` / `8.5 km` / `12 km`). |
| **Weighted Shop Ranking** | Composite score combining `Coverage`, `Distance`, `Discount`, `Rating & Reliability`, and `Low-Stock Risk` penalty (`available_qty <= 2`). |
| **2-Shop Split Solver** | Evaluates valid `(Shop A, Shop B)` pairs covering 100% of the cart and compares **1-Rider Multi-Stop** vs. **2-Rider Parallel** routes. |
| **Atomic QR Soft-Lock** | Tracks `total_qty` and `reserved_qty` per SKU; expired holds are swept automatically and returned to `available_qty`. |
| **MRP-Compliant Billing** | Separates `mrp_total`, `discount_savings`, `late_night_fee`, and `delivery_fee` without altering printed MRP. |

---

## Tech Stack

<p>
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white" alt="HTML5" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white" alt="CSS3" />
  <img src="https://img.shields.io/badge/JavaScript_ESM-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Node.js_20+-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet" />
  <img src="https://img.shields.io/badge/OpenStreetMap-7EBC6F?style=flat-square&logo=openstreetmap&logoColor=black" alt="OpenStreetMap" />
  <img src="https://img.shields.io/badge/Google_Gemini_OCR-8E75B2?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini" />
  <img src="https://img.shields.io/badge/SSE_Live_Events-0f766e?style=flat-square" alt="SSE" />
  <img src="https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/SQLAlchemy-D71F00?style=flat-square&logo=sqlalchemy&logoColor=white" alt="SQLAlchemy" />
</p>

| Layer | Technologies Used |
| :--- | :--- |
| **Production Server & Real-Time** | Node.js (`>=20`, native `http` + ES Modules), Server-Sent Events (`/api/events`), `dotenv` |
| **Production Frontend** | Vanilla ES Modules, CSS3 (Day/Night/Urgent themes), `qrcode-generator`, Plus Jakarta Sans / Inter / JetBrains Mono |
| **Maps & Geolocation** | **Leaflet**, **OpenStreetMap** tiles, Browser Geolocation API, **Nominatim** reverse geocoding, Haversine & **OSRM** routing |
| **Database & Persistence** | **Supabase** (`@supabase/supabase-js`, `pg`), **PostgreSQL**, JSON local fallback |
| **AI & OCR** | **Google Gemini Vision API** (handwritten prescription extraction) |
| **Reference Prototypes** | `frontend/` (**React + Vite + TypeScript + Tailwind CSS**) & `backend/` (**Python + FastAPI + SQLAlchemy + httpx**) |
| **Hosting & Testing** | **Render** Web Service (`MedLink_AI/`), Node built-in test runner (`node --test`) |

---

## Design System & Color Palette

DawaSetu uses a **clinical apothecary palette** in Daytime Mode and automatically transitions to a **high-contrast dark clinical palette** in Overnight / Urgent Mode:

| Mode | Role | Hex | Preview |
| :--- | :--- | :--- | :--- |
| **Day Mode** | Primary Clinical Teal | `#0f5c52` | ![#0f5c52](https://img.shields.io/badge/%20-%230f5c52-0f5c52?style=flat-square) |
| **Day Mode** | Hero & Brand Accent | `#0f766e` | ![#0f766e](https://img.shields.io/badge/%20-%230f766e-0f766e?style=flat-square) |
| **Day Mode** | Soft Apothecary Canvas | `#f4f6f3` | ![#f4f6f3](https://img.shields.io/badge/%20-%23f4f6f3-f4f6f3?style=flat-square) |
| **Day Mode** | Split-Order / Alert Amber | `#d97706` | ![#d97706](https://img.shields.io/badge/%20-%23d97706-d97706?style=flat-square) |
| **Day Mode** | Cold-Chain (`2–8°C`) Blue | `#0369a1` | ![#0369a1](https://img.shields.io/badge/%20-%230369a1-0369a1?style=flat-square) |
| **Night Mode** | Overnight Dark Canvas | `#0b1220` | ![#0b1220](https://img.shields.io/badge/%20-%230b1220-0b1220?style=flat-square) |
| **Night Mode** | Overnight Glow Teal | `#2dd4bf` | ![#2dd4bf](https://img.shields.io/badge/%20-%232dd4bf-2dd4bf?style=flat-square) |
| **Urgent Mode** | Emergency Escalation Rose | `#fb7185` | ![#fb7185](https://img.shields.io/badge/%20-%23fb7185-fb7185?style=flat-square) |

---

## Key API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health and active persistence mode |
| `GET` | `/api/bootstrap` | Initial localities, pharmacies, catalog, holds, and deliveries |
| `GET` | `/api/events` | Server-Sent Events (SSE) stream for live stock, holds & GPS updates |
| `GET` | `/api/catalog/search` | Brand & chemical salt medicine autocomplete |
| `GET` | `/api/equivalence/:sku` | Exact `(salt, strength, form)` generic / Jan Aushadhi matches |
| `POST` | `/api/prescriptions/parse` | Gemini Vision OCR prescription extraction |
| `POST` | `/api/discover` | Ranked single-shop & 2-shop split-order discovery |
| `POST` | `/api/holds` | Create 30-minute atomic QR soft-lock reservation |
| `GET` / `POST` / `PATCH` | `/api/deliveries` | Create, list, and update live rider GPS & delivery status |
| `POST` | `/api/waitlists` | Queue out-of-stock restock or morning-open notifications |

---

## Repository Structure

```text
DawaSetu/
├── MedLink_AI/              # Primary unified full-stack app (deployed on Render)
│   ├── server/
│   │   ├── index.mjs        # HTTP server, REST APIs, SSE live sync, static hosting
│   │   └── db/              # Supabase migrations, CSV catalog importer, subset builder
│   ├── public/              # Frontend (Hero, Sign-In Portal, Patient/Chemist/Rider/Admin views)
│   ├── supabase/            # SQL schema for Supabase PostgreSQL
│   └── tests/               # Node test suite (api.test.mjs)
├── backend/                 # Python/FastAPI reference backend prototype
└── frontend/                # React + Vite + TypeScript UI prototype
```

---

## Running Locally

### Prerequisites
- **Node.js 20+**
- A **Supabase** project (optional — runs with local seed data if Supabase env vars are not set)

### Setup
1. Clone the repository:
   ```bash
   git clone https://github.com/michaelannipaul/DawaSetu.git
   cd DawaSetu/MedLink_AI
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables by copying `.env.example` to `.env` inside `MedLink_AI/`:
   ```bash
   cp .env.example .env
   ```
   Set your own values in `MedLink_AI/.env`:
   - `PORT=4173`
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (if using Supabase)
   - `GEMINI_API_KEY` (optional, for AI prescription OCR)

4. *(Optional)* Populate Supabase catalog from CSV:
   ```bash
   npm run db:migrate
   npm run db:import-csv -- "path/to/medicines.csv"
   npm run db:build-subsets
   ```

5. Start the server:
   ```bash
   npm start
   ```
   Open **http://localhost:4173** in your browser.

6. Run API tests:
   ```bash
   npm test
   ```

---

## Deployment

Configured for **Render** as a single Web Service pointing to `MedLink_AI/`:
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Environment:** Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and optionally `GEMINI_API_KEY` in Render Environment Variables.

---

## Security & Privacy Note
- Environment secrets (`.env`), local databases, and user/pharmacy access credentials are excluded from public documentation.
