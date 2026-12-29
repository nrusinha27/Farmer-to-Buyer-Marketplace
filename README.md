# FarmDirect — Farmer-to-Buyer Marketplace

A college course project for **Agile Software Engineering** built with **React (Vite)**, **Node.js + Express**, and **MongoDB**.

- **Goal:** Farmers list fresh produce directly; buyers discover, cart, and order it via **Cash on Delivery (COD)** only.
- **Target market:** India (`₹` INR, 10-digit Indian mobile numbers starting with `6–9`, required 6-digit delivery PIN code, dates displayed as `DD/MM/YYYY` in `Asia/Kolkata`, English only).
- **Documentation:** See [`docs/`](docs/) for personas, backlog, sprint plan, database design, screens, API design, test checklist, and demo script.

---

## Key Features

- **Accounts & Roles (`US-01`–`US-04`):** Registration & login with `farmer` and `buyer` roles, bcrypt password hashing, JWT auth, session persistence on refresh, role-based route protection, and profile editing.
- **Farmer Produce Management (`US-05`–`US-09`):** Create, edit, pause/reactivate, and soft-delete produce listings with whole-number stock, valid units (`kg`, `dozen`, `piece`, `bundle`, `litre`), and server-validated JPG/PNG/WebP image upload (max 2 MB, magic-byte check).
- **Public Catalogue & Discovery (`US-10`–`US-15`):** Paginated catalogue, escaped regex keyword search, category/price/locality/`farmerId` filters, DB-level sorting (`newest`, `price_asc`, `price_desc`, `rating_desc` with stable tie-breakers), produce detail page, and public farmer profile (no email/phone/address leaked).
- **Cart & Price Protection (`US-16`–`US-17`):** Server-backed cart grouped by farmer, `priceAtAdd` snapshot that flags price changes and requires explicit buyer confirmation before checkout, and warnings for paused/deleted/low-stock items.
- **COD Checkout & Order Lifecycle (`EN-05`, `US-18a/b`, `US-19`–`US-23`):** Multi-farmer checkout splitting into one `FD-YYYYMMDD-XXXX` COD order per farmer, atomic stock reservation with rollback, farmer accept/reject (with optional reason & stock restoration), buyer cancel from `pending` (with stock restoration), and farmer delivery progression (`accepted` → `out_for_delivery` → `delivered`).
- **Ratings & Reviews (`US-24`–`US-25`):** One immutable `1–5` star rating (plus optional comment) per delivered order, server-side aggregation of `averageRating` (1 decimal) & `ratingCount`, and paginated public review list showing buyer first name only.
- **Accessibility & Responsive Polish (`US-26`):** Mobile (`375px`) and desktop (`1280px`) layouts, visible `:focus-visible` outlines, `Escape`-to-close modals, `aria-invalid` / `aria-pressed` hints, and WCAG-friendly badge contrast.

---

## Prerequisites

- **Node.js** v20+ (tested on v24.18.0)
- **npm** (tested on v11.16.0)
- **MongoDB** running locally at `mongodb://127.0.0.1:27017` (tested on MongoDB v9.0.9)
- **Git**

---

## Setup on a New Computer

1. **Get the project:**
   Clone or extract the repository and open it in a terminal:
   ```bash
   cd "AGILE SOFTWARE ENGINEERING"
   ```

2. **Start MongoDB:**
   Ensure the local MongoDB service (`mongod`) is running on `127.0.0.1:27017`. Verify with:
   ```bash
   mongosh --eval "db.runCommand({ ping: 1 })"
   ```

3. **Install backend dependencies & configure `server/.env`:**
   ```bash
   cd server
   npm install
   cp .env.example .env
   ```
   *(PowerShell: `Copy-Item .env.example .env`)*
   Edit `server/.env` and replace `JWT_SECRET` with a long random string.

4. **Install frontend dependencies & configure `client/.env`:**
   ```bash
   cd ../client
   npm install
   cp .env.example .env
   ```
   *(PowerShell: `Copy-Item .env.example .env`)*

5. **Seed sample demo data (optional, recommended for demos):**
   ```bash
   cd ../server
   npm run seed
   ```

6. **Run both apps in two terminals:**
   - **Terminal 1 — Backend (`http://localhost:5000`):**
     ```bash
     cd server
     npm run dev
     ```
   - **Terminal 2 — Frontend (`http://localhost:5173`):**
     ```bash
     cd client
     npm run dev
     ```

> **Security:** Never commit `.env` files or uploaded images (`server/uploads/*`). Both are ignored by `.gitignore`.

---

## Environment Variables

### `server/.env`
| Variable | Default / Example | Purpose |
|---|---|---|
| `PORT` | `5000` | Port the Express API listens on |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/farmdirect` | Local development MongoDB database |
| `MONGO_URI_TEST` | `mongodb://127.0.0.1:27017/farmdirect_test` | Automated test database (must end in `_test`; tests refuse to run otherwise) |
| `JWT_SECRET` | *(change locally)* | Secret key used to sign and verify JWT tokens |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin for the React frontend |
| `UPLOAD_DIR` | `uploads` | Folder on disk where uploaded produce images are stored |

### `client/.env`
| Variable | Default / Example | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL for backend API requests (also used to resolve `/uploads/...` image URLs) |

---

## Commands

| Folder | Command | What it does |
|---|---|---|
| `server/` | `npm run dev` | Starts backend API with `--watch` on port `5000` |
| `server/` | `npm start` | Starts backend API without file watching |
| `server/` | `npm run seed` | Safely seeds sample demo data into `MONGO_URI` (refuses when `NODE_ENV=production`) |
| `server/` | `npm test` | Runs full automated test suite serially against `farmdirect_test` |
| `client/` | `npm run dev` | Starts Vite dev server on port `5173` |
| `client/` | `npm run build` | Builds production bundle into `client/dist/` (excludes `/dev/health`) |
| `client/` | `npm run preview` | Serves the built `client/dist/` bundle locally |

---

## Sample Seed Data

Run `npm run seed` inside `server/` to populate local demo data:

- **3 demo farmers**, **3 demo buyers**, **18 varied listings** (16 active in-stock, 1 paused, 1 out-of-stock), **14 demo orders** covering all 6 statuses (`pending`, `accepted`, `out_for_delivery`, `delivered`, `rejected`, `cancelled`), and **2 pre-seeded reviews** (plus 1 unrated delivered order ready to rate live during a demo).
- Safe to run repeatedly — resets **only** `@farmdirect.in` demo accounts, demo-only orders, demo-only ratings, demo-buyer carts, and unreferenced demo listings. Manual accounts, manual listings, mixed manual ↔ demo orders/ratings, and manual carts are never deleted.
- Refuses to run when `NODE_ENV=production`.

### Demo Logins *(sample data only — not real users)*

All demo accounts share the sample password: **`DemoUser@123`**

| Role | Name | Email | Locality | Seeded Rating |
|---|---|---|---|---|
| Farmer | Ramesh Patil | `ramesh.demo@farmdirect.in` | Pune - Hinjewadi | `★ 5.0 (1)` |
| Farmer | Meera Devi | `meera.demo@farmdirect.in` | Pune - Mulshi | `New farmer` *(has unrated delivered order)* |
| Farmer | Suresh Jadhav | `suresh.demo@farmdirect.in` | Nashik - Pimpalgaon | `★ 4.0 (1)` |
| Buyer | Ananya Sharma | `ananya.demo@farmdirect.in` | Pune - Wakad | — |
| Buyer | Vikram Nair | `vikram.demo@farmdirect.in` | Pune - Baner | — |
| Buyer | Priya Kulkarni | `priya.demo@farmdirect.in` | Nashik - College Road | — |

---

## Known Limitations

1. **Standalone MongoDB (no multi-document transactions):** Local `mongod` runs standalone. Runtime errors are rolled back automatically, but a hard process crash (`SIGKILL`/power loss) midway through:
   - **Checkout (`US-18a`):** could leave reduced stock without an order, partial multi-farmer orders, or a non-empty cart after orders were created (cart lock expires after 30s).
   - **Stock restoration on reject/cancel (`US-20`, `US-22`):** `stockRestored: true` is flipped first to prevent double-restoration, so a mid-flight crash or DB error could leave under-restored stock requiring manual reconciliation from `[stock-restore]` logs.
   - **Rating submission (`US-24`):** a crash after saving `Rating` before `isRated = true` leaves `isRated: false` (duplicate retries still return `409`), and a crash/error updating farmer summary leaves `averageRating`/`ratingCount` temporarily stale until the next rating refresh (`[rating-sync]` log).
   - *Production fix:* deploy on MongoDB Atlas / a replica set and wrap multi-document writes in transactions.
2. **Local image storage:** Uploaded photos live in `server/uploads/` on local disk rather than cloud object storage (e.g. Cloudinary/S3).
3. **JWT in `localStorage`:** Simple for a student MVP; production apps should prefer `HttpOnly; Secure; SameSite` cookies.
4. **Price sorting compares numbers across units:** `price_asc` / `price_desc` sort by `pricePerUnit` numerically even when units differ (e.g., `₹15/bundle` before `₹35/kg`).
5. **Cash on Delivery & English only:** No online payment gateway, SMS/email notifications, admin dashboard, or multi-language UI in MVP scope.
6. **No automated browser/E2E runner:** API and model behavior are covered by `node:test` + `supertest`; UI flows are verified via [`docs/test-checklist.md`](docs/test-checklist.md).

---

## Quick Verification

- Health API: `http://localhost:5000/api/health` → `{"status":"ok","db":"connected"}`
- Web app: `http://localhost:5173`
- Dev-only health UI (excluded from `npm run build`): `http://localhost:5173/dev/health`
