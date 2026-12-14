# CampusFlow — Intelligent Campus Operating System (DSATM Smart Campus OS)

**CampusFlow** is a real-time campus operations and queue-intelligence platform built for **DSATM** to eliminate physical bottlenecks across high-traffic student zones—the Central Canteen, Print & Photocopy Hub, Campus Stationery Store, and 3 Campus Libraries (`LIB_1`, `LIB_2`, `LIB_3`).

Instead of students walking across campus only to discover 15-minute lunch lines, jammed print counters, or zero free library seats, CampusFlow blends **live physical headcounts** with **active digital tokens**, forecasts **Class-Bell rush waves**, and issues **offline-capable QR + 4-digit PIN passes** in a unified command-center dashboard.

---

## System Architecture & Tech Stack

```text
CampusFlow/
├── backend/                  # Node.js v25 + Express ES Modules + node:sqlite (WAL)
│   ├── db.js                 # DatabaseSync schema, seed data & releaseExpiredSeatHolds()
│   ├── server.js             # Express API gateway (port 5000)
│   └── routes/
│       ├── intelligence.js   # /api/intelligence/* (pulse, tokens, audit)
│       ├── print.js          # /api/print/* (Arun)
│       ├── stationery.js     # /api/stationery/* (Arun)
│       ├── library.js        # /api/library/* (Sanal)
│       ├── canteen.js        # /api/canteen/* (Sanal)
│       └── operator.js       # /api/operator/* (Sanal)
└── frontend/                 # React 19 + Vite 6 + Tailwind CSS v4
    └── src/
        ├── index.css         # Dustline (#FEF2D1) + Forest-Obsidian (#0E220E) tokens & animations
        ├── App.jsx           # Floating pill header, Student/Operator toggle, 5s polling
        └── components/
            ├── PulseMap.jsx          # Hero forecast wave, living 2D SVG map, KPIs & audit feed
            ├── TokenWallet.jsx       # Offline-cached QRCodeSVG + copyable 4-digit PIN wallet
            ├── PrintHub.jsx          # Arun's module
            ├── StationeryStore.jsx   # Arun's module
            ├── LibraryHub.jsx        # Sanal's module
            ├── CanteenHub.jsx        # Sanal's module
            └── OperatorConsole.jsx   # Sanal's module
```

| Layer | Technologies |
| :--- | :--- |
| **Runtime & Database** | Node.js v25, built-in `node:sqlite` (`DatabaseSync` in **WAL** mode with transactional `BEGIN/COMMIT/ROLLBACK`) |
| **Backend API** | Express (ES Modules), `cors`, `multer`, `pdf-parse@1.1.1`, `uuid` |
| **Frontend UI** | React 19, Vite 6 (with `/api` dev proxy), Tailwind CSS v4 (`@tailwindcss/vite`) |
| **Visuals & Passes** | `lucide-react`, `qrcode.react` (`QRCodeSVG`), `localStorage` offline pass caching |

---

## Core Intelligence Algorithms

### 1. Class-Bell Wave Exponential Decay Forecast
`/api/intelligence/pulse` blends each zone's `physical_occupancy` with active digital tokens (`READY`, `IN_PROGRESS`, `HELD`, `QUEUED`), computes traffic-light severity (`GREEN <45%`, `YELLOW <70%`, `ORANGE <85%`, `RED >=85%`), and projects congestion at `+15m`, `+30m`, and `+60m`:

$$\text{Predicted}(\Delta) = \text{clamp}\!\left(\text{baseline} + (C_{\text{now}} - \text{baseline}) \cdot e^{-0.022 \cdot \Delta} + B_{\text{bell}}(t + \Delta),\; 5,\; 100\right)$$

- **Exponential Decay ($e^{-0.022 \cdot \Delta}$)**: Models natural crowd dissipation between lecture periods.
- **Class-Bell Wave Boosts ($B_{\text{bell}}$)**: Applies zone-weighted surge factors during DSATM bell transitions (`09:00–09:30`, `10:30–11:00`, `12:45–13:45`, `15:30–16:15`), plus a pre-bell ramp 10 minutes prior, generating actionable **Go Now vs. Wait** recommendations and **Data Confidence** badges (`High (Live + Bell Model)` when operator ping $\le 10$ min, else `Moderate (Bell Baseline)`).

### 2. Dual-Lane Print Workload Router
Print jobs are classified by effective page workload $W$ to prevent large thesis/manual batches from blocking quick 2-page lab printouts:
- **Express Lane ($W \le 12$)**: Routed to fast-turnaround single-sheet queues for rapid pickup.
- **Bulk Lane ($W > 12$)**: Routed to high-volume duplex/binding queues with accurate wait-time isolation.

### 3. Weighted 3-Library Recommender & Auto-Expiring Holds
Evaluates real-time blended occupancy across `LIB_1` (Main Quiet), `LIB_2` (Collab Floor), and `LIB_3` (Research Wing) to surface the **Best Library** pick with the highest free-seat ratio. Every pulse/token/library check invokes `releaseExpiredSeatHolds()`, which transactionally resets any `HELD` seat past `hold_expires_at` back to `AVAILABLE`, marks its token `EXPIRED`, and logs `SEAT_HOLD_EXPIRED`.

### 4. Zero-Retention Auto-Purge Privacy Pipeline
Uploaded student PDFs are parsed for page count and deleted immediately after job completion—never retained on disk long-term. Every purge and hold expiration is streamed to `audit_logs` and surfaced in the collapsible **Live Privacy & Audit Feed** (`/api/intelligence/audit`), highlighting `DOCUMENT_AUTO_PURGED` and `SEAT_HOLD_EXPIRED` events.

---

## Quick-Start Setup

### 1. Start the Backend (`http://localhost:5000`)
```powershell
cd backend
npm install
npm start
```
> On first boot, `backend/db.js` automatically creates `backend/campusflow.db` (WAL mode) and seeds all 6 zones, 5 stationery items (`ST-01`–`ST-05`), 5 canteen items (`FD-01`–`FD-05`), 40 library seats, and 2 active seed tokens (`PRT-104`, `CNT-209`).

### 2. Start the Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://localhost:5000`.

### 3. Verify Intelligence Endpoints
```powershell
Invoke-RestMethod http://localhost:5000/api/intelligence/pulse
Invoke-RestMethod http://localhost:5000/api/intelligence/tokens
Invoke-RestMethod http://localhost:5000/api/intelligence/audit
```

---

## 3-Developer Module Ownership

Strict file isolation lets all three developers build and merge feature branches without merge conflicts:

| Developer | Branch | Owned Backend Files | Owned Frontend Files |
| :--- | :--- | :--- | :--- |
| **Suhas** | `main` | `backend/db.js`, `backend/server.js`, `backend/routes/intelligence.js` | `frontend/src/index.css`, `frontend/src/App.jsx`, `frontend/src/components/PulseMap.jsx`, `frontend/src/components/TokenWallet.jsx` |
| **Arun** | `feat/arun-commerce` | `backend/routes/print.js`, `backend/routes/stationery.js` | `frontend/src/components/PrintHub.jsx`, `frontend/src/components/StationeryStore.jsx` |
| **Sanal** | `feat/sanal-ops` | `backend/routes/library.js`, `backend/routes/canteen.js`, `backend/routes/operator.js` | `frontend/src/components/LibraryHub.jsx`, `frontend/src/components/CanteenHub.jsx`, `frontend/src/components/OperatorConsole.jsx` |
