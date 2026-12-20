# DawaSetu (दवासेतु) — Hyperlocal Last-Mile Medicine Availability & Delivery Grid

[![Live Demo](https://img.shields.io/badge/Live%20App-dawasetu--7dvq.onrender.com-0f766e?style=for-the-badge)](https://dawasetu-7dvq.onrender.com/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.0-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Supabase](https://img.shields.io/badge/Database-Supabase%20PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Leaflet](https://img.shields.io/badge/Maps-Leaflet%20%2B%20OpenStreetMap-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/)

> **Live Deployment:** **[https://dawasetu-7dvq.onrender.com/](https://dawasetu-7dvq.onrender.com/)**  
> *(Hosted on Render Free tier — the first request after inactivity may take ~50 seconds to wake up.)*

**DawaSetu** is a hyperlocal medicine discovery, 30-minute QR stock soft-lock, and last-mile delivery platform built for **Tier 2/3 Indian towns and semi-urban/village localities** where warehouse-backed quick-commerce apps do not operate. Instead of building dark stores, DawaSetu connects patients, independent neighborhood chemists, Jan Aushadhi Kendras, and local bike riders on a real-time availability grid.

---

## Key Features

### 1. Role-Segregated Portal (4 Views)
- **Patient Portal (`Patient & Rx`, `Delivery & Map`, `Holds & Waitlists`):** Search branded or generic medicines, upload handwritten prescriptions (Gemini Vision OCR with mandatory human review), compare nearby shops on an interactive Leaflet map, lock stock with a 30-minute scannable QR code, or track a live GPS delivery rider.
- **Chemist Zero-App (`Pharmacist`):** Lightweight counter dashboard for local pharmacies to confirm incoming WhatsApp-style availability pings, scan/verify patient & rider QR codes, and update live shelf stock & batch expiry.
- **Delivery Rider (`Rider Map`):** Live GPS-enabled pickup and drop-off navigation from Pharmacy → Patient with QR handoff verification.
- **Admin Supervisor (`Admin`, `Reliability & Audit`):** Platform-wide supervision across all active orders, transactions, shop reliability scores, rider dispatches, and audit logs.

### 2. Multilingual & Mobile-First Experience
- Full trilingual interface in **English (`EN`)**, **Hindi (`हिं`)**, and **Bengali (`বাং`)** across landing, login, and portal views.
- Mobile-first responsive layout with bottom tab navigation, touch-friendly controls, and low-bandwidth real-time updates over Server-Sent Events (SSE).

### 3. Smart Hyperlocal Ranking & 2-Shop Split-Order Solver
- **Day / Night / Urgent Modes:**
  - **Day Mode:** `2.8 km` local belt prioritizing stock coverage, distance, shop discount, rating, and low-stock risk.
  - **Night Mode (`24×7`):** Expands reach to `8.5 km` overnight partner pharmacies with **MRP-compliant billing** (printed MRP is never marked up; any late-night opening fee is shown transparently as a separate line item).
  - **Urgent Mode:** `12 km` emergency hub escalation and parallel dispatch option.
- **2-Shop Split Solver:** Automatically computes optimal 2-shop combinations when no single shop holds the entire prescription, comparing **1-Rider Multi-Stop** vs. **2-Rider Parallel** dispatch.

### 4. Exact Chemical Salt & Jan Aushadhi Matching
- Matches out-of-stock branded medicines to in-stock **Jan Aushadhi / generic alternatives** sharing the exact `(salt_composition, strength, dosage_form)` tuple, clearly marked **Subject to Pharmacist Verification**.

### 5. Atomic 30-Minute QR Soft-Lock & Waitlists
- Reserves `reserved_qty` atomically with a live 30-minute countdown timer and a scannable QR payload (`DS-XXXX`) containing order, shop, and medicine details.
- Expired holds automatically release back into available stock.
- Out-of-stock items can be queued on a **Restock Waitlist** or **Morning-Open Queue**.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Web Server & API** | Node.js (`>=20`, native `http` + ES Modules, Server-Sent Events `/api/events`) |
| **Frontend UI** | Vanilla ES Modules, CSS3, Leaflet + OpenStreetMap, `qrcode-generator` |
| **Database** | Supabase (PostgreSQL) with local JSON fallback |
| **Prescription OCR** | Google Gemini Vision API (optional, via `GEMINI_API_KEY`) |
| **Deployment** | Render Web Service (`MedLink_AI/`) |

---

## Repository Structure

```text
DawaSetu/
├── MedLink_AI/              # Primary unified full-stack production app (deployed on Render)
│   ├── server/
│   │   ├── index.mjs        # HTTP server, REST APIs, SSE live sync, static hosting
│   │   └── db/              # Supabase migrations, CSV catalog importer, P1–P5 subset builder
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
   Fill in your own values in `MedLink_AI/.env`:
   - `PORT=4173`
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (if using Supabase)
   - `GEMINI_API_KEY` (optional, for AI prescription OCR)

4. Start the server:
   ```bash
   npm start
   ```
   Open **http://localhost:4173** in your browser.

5. Run API tests:
   ```bash
   npm test
   ```

---

## Security & Privacy Note
- Environment secrets (`.env`), local databases, and user/pharmacy access credentials are excluded from public documentation and repository commits.
