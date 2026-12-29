# Sprint Plan — Farmer-to-Buyer Marketplace (12 Weeks)

**Project (working title):** FarmDirect — Farmer-to-Buyer Marketplace  
**Target Market & Locale:** India — INR (`₹`), 10-digit Indian mobile numbers (`6–9`), 6-digit PIN codes, dates `DD/MM/YYYY` (`Asia/Kolkata`), English only  
**Team Size:** 4 Students (`Member A`, `Member B`, `Member C`, `Member D`)  
**Cadence:** 2-week Planning Sprint (Sprint 0) + five 2-week Development Sprints (Sprints 1–5) = **12 weeks**  
**Tech Stack:** React (Vite), Node.js + Express, MongoDB (Mongoose)

---

## Team Roster & Capacity Assumptions

Replace placeholder names once your team assigns roles. Each member works full-stack on their assigned stories (or pairs closely on API/UI handoffs) to avoid single-person bottlenecks.

| Placeholder | Suggested Primary Focus | Rotating Scrum Role (Example) |
|---|---|---|
| **Member A** | Backend Logic & Data Integrity (Auth, Cart, Checkout, Ratings) | Product Owner (Sprints 0–2) → Developer (Sprints 3–5) |
| **Member B** | Backend APIs, Security & Order Lifecycle (Auth, CRUD, Filters, QA) | Scrum Master (Sprints 0–2) → Developer (Sprints 3–5) |
| **Member C** | Frontend State, Routing & Core Flows (Guards, Cart UI, Checkout UI, Profiles) | Developer (Sprints 0–2) → Product Owner (Sprints 3–5) |
| **Member D** | Frontend UI, Media & Catalog Experience (Layout, Catalog, Uploads, Polish) | Developer (Sprints 0–2) → Scrum Master (Sprints 3–5) |

### Capacity & Velocity Assumptions
- **Availability:** ~8–10 hours/week per student × 2 weeks ≈ **64–80 team hours per sprint** (accounting for classes, labs, exams, PR reviews, and integration bugs).
- **Target Velocity:** **20–23 SP per sprint** (~5–7 SP per member per sprint, **25–27 SP total per member** across Sprints 1–5).
- **Total Committed:** **106 SP** across Sprints 1–5 (`US-28` and `US-29` remain unscheduled Could Have stretch items).
- **Buffer Rule:** If any sprint runs behind by mid-sprint (Day 7), de-scope `Could` items first, then `Should` items—never slip `Must` items without re-planning.

---

## 12-Week Timeline Overview

```mermaid
flowchart LR
    S0["Sprint 0 (Wks 1-2): Planning & Design"]
    S1["Sprint 1 (Wks 3-4): Auth & Foundation (20 SP)"]
    S2["Sprint 2 (Wks 5-6): Listings & Browse (21 SP)"]
    S3["Sprint 3 (Wks 7-8): Search, Upload, Cart & Order Model (23 SP)"]
    S4["Sprint 4 (Wks 9-10): COD Orders & Delivery (22 SP)"]
    S5["Sprint 5 (Wks 11-12): Ratings, Cancel & Demo (20 SP)"]
    S0 --> S1 --> S2 --> S3 --> S4 --> S5
```

| Sprint | Weeks | Theme | Committed SP | Key Milestone / Demo |
|---|---|---|---|---|
| **Sprint 0** | Weeks 1–2 | Planning & Architecture | — | All 6 `/docs` files approved, Git repo & board ready |
| **Sprint 1** | Weeks 3–4 | Foundation, Auth & Profiles | 20 SP | Register/login as `farmer` or `buyer`, role guards, edit profile |
| **Sprint 2** | Weeks 5–6 | Produce Listings & Catalog | 21 SP | Farmers manage listings; buyers browse catalog & detail page |
| **Sprint 3** | Weeks 7–8 | Search, Upload, Cart & Order Model | 23 SP | Search/filter, photo upload, cart with `priceAtAdd`, `Order` model & seed |
| **Sprint 4** | Weeks 9–10 | COD Checkout, Orders & Delivery | 22 SP | Split COD orders, accept/reject, tracking & delivery updates (unblocked Day 1) |
| **Sprint 5** | Weeks 11–12 | Ratings, Cancel & Final Demo | 20 SP | Ratings/reviews, buyer cancel pending, QA & presentation (freeze end of Day 7/10) |

---

## Sprint 0 — Planning & Architecture (Weeks 1–2)

**Goal:** Align the team on scope, assumed personas, backlog, database schema, screens, and API contracts before writing application code.

| Member | Sprint 0 Planning Deliverables |
|---|---|
| **Member A** | Review & finalize [database-design.md](database-design.md); draft sample MongoDB documents; verify stock-reservation & order-splitting logic |
| **Member B** | Review & finalize [api-design.md](api-design.md); set up Git repository, branch rules (`main`, `dev`, `feat/*`), PR template & project board (GitHub Projects/Trello) |
| **Member C** | Review & finalize [product-backlog.md](product-backlog.md) and [sprint-plan.md](sprint-plan.md); confirm DoR/DoD and team ceremonies schedule |
| **Member D** | Review & finalize [personas.md](personas.md) and [screens.md](screens.md); sketch low-fidelity wireframes (paper/Figma/Excalidraw) for key screens |

**Sprint 0 Exit Criteria:**
- [ ] All 4 members review and sign off on the 6 Markdown docs in `/docs`.
- [ ] Local dev tools verified by all 4 members (Node.js LTS, npm, MongoDB local or Atlas free cluster, Git, Postman/Thunder Client).
- [ ] Team agrees on API base URL (`/api`), response/error format, and coding conventions.
- [ ] Sprint 1 tasks moved to **Ready** on the Kanban/Scrum board.

---

## Sprint 1 — Foundation, Auth & Profiles (Weeks 3–4)

**Sprint Goal:** Deliver a runnable React + Express + MongoDB skeleton where users can register as `farmer` or `buyer`, log in with JWT, persist sessions, edit profiles, and see role-appropriate navigation.  
**Committed:** **20 SP**

| Member | ID | Story / Task | SP | Primary Deliverables | Dependencies |
|---|---|---|---|---|---|
| **Member A** | `US-01` | Register account with `farmer`/`buyer` role | 5 | `User` Mongoose schema, `POST /api/auth/register`, bcrypt hashing, Register UI (`/register`) | `EN-01` |
| **Member B** | `US-02` | Login & logout (JWT auth) | 3 | `POST /api/auth/login`, JWT signing/verification helper, Login UI (`/login`), logout flow | `EN-01`, `US-01` user schema |
| **Member B** | `EN-02` | Error handler, validation helper & smoke tests | 2 | Express error middleware, validation helper, basic health-check test | `EN-01` |
| **Member C** | `EN-01` | Project skeleton & health check | 2 | `/client` (Vite+React), `/server` (Express+Mongoose), `.env.example`, CORS, `GET /api/health` | Sprint 0 sign-off |
| **Member C** | `US-03` | Role-based route protection & session persistence | 3 | `auth` & `requireRole` middleware, `GET /api/auth/me`, React `AuthContext`, protected routes & `/unauthorized` | `EN-01`, `US-02` |
| **Member D** | `EN-03` | Base UI layout shell | 2 | Role-aware navbar, footer, CSS theme tokens, alert/toast component, responsive container | `EN-01` |
| **Member D** | `US-04` | View & edit own profile | 3 | `GET /api/users/me`, `PATCH /api/users/me`, Profile screen (`/profile`) | `US-03` |

**Sprint 1 Totals:** A: 5 SP | B: 5 SP | C: 5 SP | D: 5 SP (**Total: 20 SP**)  
**Sprint 1 Review Demo:** Register one farmer and one buyer, refresh browser to prove session persistence, test blocking a buyer from a farmer route, log out, log back in, and update profile fields.

---

## Sprint 2 — Produce Listings & Catalog Browse (Weeks 5–6)

**Sprint Goal:** Farmers can create, view, edit, pause, and soft-delete produce listings; guests and buyers can browse a paginated catalog and inspect produce details.  
**Committed:** **21 SP**

| Member | ID | Story / Task | SP | Primary Deliverables | Dependencies |
|---|---|---|---|---|---|
| **Member A** | `US-05` | Farmer creates produce listing | 5 | `Produce` Mongoose schema & indexes, `POST /api/produce`, Create Listing UI (`/farmer/listings/new`, optional image URL) | Sprint 1 auth |
| **Member B** | `US-07` | Farmer edits produce listing | 3 | `PATCH /api/produce/:id` with ownership check, Edit Listing UI (`/farmer/listings/:id/edit`) | `US-05` schema |
| **Member B** | `US-08` | Delete or toggle availability of listing | 2 | `DELETE /api/produce/:id` (soft-delete), availability toggle action + confirmation dialog | `US-05` schema |
| **Member C** | `US-06` | Farmer own listings dashboard | 3 | `GET /api/produce/mine`, Farmer Listings dashboard (`/farmer/listings`) with stock/status badges | `US-05` schema |
| **Member C** | `US-11` | View produce detail page | 2 | `GET /api/produce/:id`, Produce Detail screen (`/produce/:id`) with farmer summary & qty picker placeholder | `US-05` schema |
| **Member D** | `US-10` | Browse paginated active produce catalog | 3 | `GET /api/produce` (pagination, active/in-stock filter), Home Catalog grid (`/`) | `US-05` schema |
| **Member D** | `EN-04` | Seed script & listing API tests | 3 | `npm run seed` (3 farmers, 3 buyers, 15+ listings), automated tests for listing CRUD & role guards | `US-05`, `US-07`, `US-08` |

**Sprint 2 Totals:** A: 5 SP | B: 5 SP | C: 5 SP | D: 6 SP (**Total: 21 SP**)  
**Sprint 2 Review Demo:** Run seed script, browse paginated catalog as guest, open detail page, log in as farmer to create/edit/pause/delete a listing and confirm public catalog reflects changes immediately.

---

## Sprint 3 — Search, Filters, Image Upload, Cart & Order Model (Weeks 7–8)

**Sprint Goal:** Buyers can search and filter produce effectively, farmers can upload real produce photos, buyers can manage a persistent multi-farmer shopping cart validated against live stock and `priceAtAdd`, and the `Order` model + sample orders are seeded at the end of the sprint to unblock Sprint 4 Day 1.  
**Committed:** **23 SP**

| Member | ID | Story / Task | SP | Primary Deliverables | Dependencies |
|---|---|---|---|---|---|
| **Member A** | `US-16` | Add produce to persistent cart | 5 | `Cart` Mongoose schema (`priceAtAdd`), `GET /api/cart`, `POST /api/cart/items` (whole-number & stock check), Add-to-Cart button + navbar badge | `US-11` |
| **Member A** *(End of Sprint 3)* | `EN-05` | `Order` model & sample orders seed | 2 | `Order` Mongoose schema (`FD-YYYYMMDD-XXXX`, `deliveryPinCode`, `stockRestored`, `statusHistory`), orderNumber helper (`Asia/Kolkata`), sample seed orders covering `pending`, `accepted`, `out_for_delivery`, `delivered`, `rejected`, `cancelled` | `EN-04` |
| **Member B** | `US-13` | Filter by category, price range & locality | 5 | Filter params (`category`, `minPrice`, `maxPrice`, `locality`) on `GET /api/produce`, Filter panel UI & reset | `US-10` |
| **Member C** | `US-12` | Search produce by keyword | 3 | Case-insensitive, escaped regex search (`?q=`) across `name`, `description` & `category`, Search bar on `/` synced with URL params | `US-10` |
| **Member C** | `US-17` | Update qty, confirm price & remove cart items | 3 | `PATCH /api/cart/items/:produceId` (refreshes `priceAtAdd`), `DELETE /api/cart/items/:produceId`, `DELETE /api/cart`, Cart screen (`/cart`) grouped by farmer with price-change warning | `US-16` |
| **Member D** | `US-09` | Upload produce image file | 5 | `POST /api/uploads/image` (Multer, JPG/PNG/WebP ≤ 2 MB, static `/uploads`), uploader widget in listing form + category placeholders | `US-05`, `US-07` |

**Sprint 3 Totals:** A: 7 SP | B: 5 SP | C: 6 SP | D: 5 SP (**Total: 23 SP**)  
**Sprint 3 Review Demo:** Farmer uploads a real produce photo; buyer searches and combines category + price + locality filters, adds items from 2 different farmers to cart, adjusts quantities, hits stock-limit guard, logs out/in, and verifies cart persists. Verify seeded sample orders exist across all 6 statuses ready for Sprint 4.

---

## Sprint 4 — COD Checkout, Order Actions & Delivery Lifecycle (Weeks 9–10)

**Sprint Goal:** Complete the Cash-on-Delivery checkout, accept/reject, tracking timeline, and farmer delivery status progression in parallel using the `Order` model and sample orders seeded in Sprint 3 (`EN-05`).  
**Committed:** **22 SP**

| Member | ID | Story / Task | SP | Primary Deliverables | Dependencies |
|---|---|---|---|---|---|
| **Member A** | `US-18a` | Checkout API (split orders, price/PIN & stock) | 5 | `POST /api/orders/checkout`, required 6-digit `deliveryPinCode`, `priceAtAdd` change block (`409`), atomic `$gte` stock decrement with rollback, clear cart | `EN-05`, `US-16`, `US-17` |
| **Member B** | `US-20` | Farmer accept or reject pending order | 5 | `PATCH /api/orders/:id/accept`, `PATCH /api/orders/:id/reject` (shared stock-restore helper), Farmer Order Detail (`/farmer/orders/:id`) with reject reason modal | `EN-05` |
| **Member C** | `US-18b` | Checkout UI & confirmation | 3 | Checkout screen (`/checkout`), address + 6-digit PIN pre-fill, COD notice, grouped farmer order preview (`₹`), `FD-YYYYMMDD-XXXX` confirmation view | `US-18a` |
| **Member C** | `US-21` | Buyer order history & tracking timeline | 3 | `GET /api/orders/my`, `GET /api/orders/:id`, Buyer Orders (`/orders`) & Order Detail (`/orders/:id`) timeline (`DD/MM/YYYY`, `Asia/Kolkata`) | `EN-05` |
| **Member D** | `US-19` | Farmer incoming orders dashboard | 3 | `GET /api/orders/farmer` (status filter), Farmer Orders screen (`/farmer/orders`) | `EN-05` |
| **Member D** | `US-23` | Farmer updates order status | 3 | `PATCH /api/orders/:id/status` (`accepted` → `out_for_delivery` → `delivered`), status action buttons on `/farmer/orders/:id` | `EN-05`, `US-20` |

**Sprint 4 Totals:** A: 5 SP | B: 5 SP | C: 6 SP | D: 6 SP (**Total: 22 SP**)  
**Sprint 4 Review Demo:** Buyer places a cart containing produce from 2 farmers → 2 separate `pending` COD orders (`FD-YYYYMMDD-XXXX`) created, stock drops immediately → Farmer 1 accepts and progresses to `out_for_delivery` and `delivered`; Farmer 2 rejects with reason (stock restored) → Buyer tracks status timeline in `DD/MM/YYYY` (`Asia/Kolkata`).

---

## Sprint 5 — Ratings, Cancel Pending, Polish & Final Demo (Weeks 11–12)

**Sprint Goal:** Complete one-per-order ratings/reviews, buyer pending-order cancellation, public farmer profiles, sorting, responsive polish, full E2E QA, and course presentation prep.  
**Committed:** **20 SP** *(Code freeze target: **end of working day 7 of 10**, leaving working days 8–10 for QA bug fixes, demo rehearsal, and final presentation.)*

| Member | ID | Story / Task | SP | Primary Deliverables | Dependencies |
|---|---|---|---|---|---|
| **Member A** | `US-24` | Buyer rates a `delivered` order | 5 | `Rating` Mongoose schema (unique `orderId`), `POST /api/ratings`, update farmer `averageRating`/`ratingCount`, Rate Order modal on `/orders/:id` | `US-23` |
| **Member B** | `US-22` | Buyer cancels `pending` order | 2 | `PATCH /api/orders/:id/cancel` (reuses `US-20` stock-restore helper), Cancel button + confirmation dialog on `/orders/:id` | `US-20`, `US-21` |
| **Member B** | `US-27` | E2E QA pass, demo seed & README | 3 | Full E2E test checklist across roles, bug triage, final demo seed refresh, root `README.md` & demo script | All core stories |
| **Member C** | `US-25` | Display farmer ratings & review list | 3 | `GET /api/farmers/:id/ratings`, rating badges on catalog cards & detail page, submitted rating display on `/orders/:id` | `US-24` |
| **Member C** | `US-14` | Sort catalog/search results *(Could)* | 2 | `?sort=` param (`newest`, `price_asc`, `price_desc`, `rating_desc`) + sort dropdown on `/` | `US-10`, `US-24` |
| **Member D** | `US-15` | Farmer public profile page | 3 | `GET /api/farmers/:id`, Farmer Public Profile (`/farmers/:id`) showing public info, active listings & reviews | `US-25` |
| **Member D** | `US-26` | UI polish, validation & responsiveness | 2 | Loading/empty/error states audit, `DD/MM/YYYY` + `₹` consistency check, inline form errors, mobile (375px) & desktop (1280px) layout check | All screens |

**Sprint 5 Totals:** A: 5 SP | B: 5 SP | C: 5 SP | D: 5 SP (**Total: 20 SP**)  
**Sprint 5 Review / Final Course Demo:** Complete live run-through of the entire marketplace lifecycle from registration through delivery, buyer cancellation of a pending order, rating submission, updated farmer average rating on catalog/profile, and clean README walkthrough.

---

## Balanced Workload Summary (Sprints 1–5)

| Member | Sprint 1 | Sprint 2 | Sprint 3 | Sprint 4 | Sprint 5 | Total SP | Share |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Member A** | 5 | 5 | 7 | 5 | 5 | **27 SP** | 25.5% |
| **Member B** | 5 | 5 | 5 | 5 | 5 | **25 SP** | 23.6% |
| **Member C** | 5 | 5 | 6 | 6 | 5 | **27 SP** | 25.5% |
| **Member D** | 5 | 6 | 5 | 6 | 5 | **27 SP** | 25.5% |
| **Sprint Total** | **20** | **21** | **23** | **22** | **20** | **106 SP** | **100%** |

---

## Agile Ceremonies & Working Agreement

- **Sprint Planning (Start of Sprint, 45–60 min):** Confirm stories, verify dependencies, break stories into subtasks on board.
- **Stand-up (2–3×/week, 10–15 min sync or daily async Discord/WhatsApp):** *Done since last check-in / Doing next / Blockers*.
- **Sprint Review / Demo (End of Sprint, 20–30 min):** Demo working software from `dev` branch; note any tweaks for backlog.
- **Retrospective (End of Sprint, 20 min):** *Keep / Stop / Try* — pick 1–2 concrete improvements for the next sprint.
- **Git Workflow:**
  - `main`: stable demo/submission branch (merged only at end of sprint).
  - `dev`: integration branch for the active sprint.
  - `feat/<story-id>-short-name` (e.g., `feat/us-16-cart-add`): PR into `dev` with **1 peer review** required before merging.

---

## Key Risks & Mitigations

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| Midterms / other course deadlines reduce weekly hours | Medium | High | Keep velocity realistic (20–24 SP/sprint); de-scope `US-14` (`Could`) and non-critical polish before touching `Must` items. |
| API/frontend integration mismatch | High | Medium | Follow [api-design.md](api-design.md) as a shared contract; merge backend endpoints early in each sprint week 1. |
| Merge conflicts on shared files (`App.jsx`, `server.js`) | Low–Med | High | Organize by feature folders (`routes/`, `controllers/`, `pages/`, `components/`); pull `dev` frequently. |
| Overselling stock / partial rollback bug at checkout | High | Medium | Use atomic conditional update (`quantityAvailable: { $gte: qty }`) and explicitly test concurrent/low-stock checkout cases in Sprint 4. |
| Local vs. Atlas MongoDB differences (transactions/uploads) | Medium | Medium | Document rollback-without-transactions fallback (or require MongoDB Atlas free replica set) and ensure `/uploads` directory is auto-created on server start. |

---

## Assumptions
1. Exact calendar dates are intentionally represented as Weeks 1–12 so the team can map them to the university semester schedule.
2. **India target market:** INR (`₹`), 10-digit Indian mobiles (`6–9`), 6-digit PIN codes, `DD/MM/YYYY` dates, `Asia/Kolkata` timezone, English only, COD only.
3. No automated CI/CD or paid cloud hosting is required during development; optional free-tier deployment (e.g., Render/Railway + Vercel + MongoDB Atlas) is a bonus after Sprint 5 QA if time permits.
4. All 4 members attend sprint ceremonies and test at least one peer's PR per sprint.
