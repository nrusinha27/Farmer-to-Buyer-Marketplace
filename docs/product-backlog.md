# Product Backlog — Farmer-to-Buyer Marketplace

**Project (working title):** FarmDirect — Farmer-to-Buyer Marketplace  
**Target Market & Locale:** India — INR (`₹`), 10-digit Indian mobile numbers (`6–9`), 6-digit PIN codes, dates `DD/MM/YYYY` (`Asia/Kolkata`), English only  
**Tech Stack:** React (Vite), Node.js + Express, MongoDB (Mongoose)  
**Payment Model:** Cash on Delivery (COD) only  
**Total Planned Delivery:** **106 story points** across 5 development sprints (Sprints 1–5), following Sprint 0 planning. Two additional Could Have stories (`US-28`, `US-29`) are unscheduled stretch items.

---

## Backlog Conventions

### MoSCoW Priority Levels
- **Must Have (M):** Essential for a working end-to-end marketplace MVP demo. Project fails course core requirements without these.
- **Should Have (S):** Important usability/completeness items that significantly improve the experience; included in the sprint plan with flexibility to trim if behind schedule.
- **Could Have (C):** Nice-to-have enhancements delivered only if sprint capacity remains.
- **Won't Have (W):** Explicitly excluded from the 12-week MVP to keep scope realistic for students.

### Story Point Scale (Fibonacci)
- **1 SP:** Trivial change/component (≈ 1–2 hrs)
- **2 SP:** Small, straightforward task/UI or simple endpoint (≈ 3–4 hrs)
- **3 SP:** Standard CRUD endpoint + connected React view (≈ 5–7 hrs)
- **5 SP:** Multi-part feature with validation, state changes, or multiple screens (≈ 9–12 hrs)
- **8 SP:** Complex cross-cutting flow *(Note: `US-18` Checkout was originally estimated at 8 SP and split into `US-18a` (5 SP) and `US-18b` (3 SP) for smoother sprint assignment.)*

### Definition of Ready (DoR)
- User story is clearly written with role, goal, and benefit.
- Acceptance criteria are testable and unambiguous.
- Dependent API endpoint or DB schema field is documented in [api-design.md](api-design.md) and [database-design.md](database-design.md).
- Story is estimated (≤ 5 SP) and assigned to one owner (or clear pair).

### Definition of Done (DoD)
- Code follows repo structure/linting conventions and is merged via PR after at least 1 peer review.
- Acceptance criteria verified manually (plus automated test where noted).
- API errors and React loading/empty/error states are handled gracefully.
- No hardcoded secrets or broken console errors; relevant docs updated if contracts changed.

---

## Backlog Summary Table

| ID | Type | Epic | Summary | Priority | SP | Sprint |
|---|---|---|---|---|---|---|
| EN-01 | Tech | Foundation | Repo/app skeleton: React (Vite), Express, MongoDB, env & health check | Must | 2 | Sprint 1 |
| EN-02 | Tech | Foundation | Central error handler, request validation helper & smoke tests | Should | 2 | Sprint 1 |
| EN-03 | Tech | Foundation | Base UI layout shell (role-aware navbar, footer, alerts, grid) | Must | 2 | Sprint 1 |
| US-01 | Story | Auth & Profiles | Register account with `farmer` or `buyer` role | Must | 5 | Sprint 1 |
| US-02 | Story | Auth & Profiles | Log in and log out (JWT authentication) | Must | 3 | Sprint 1 |
| US-03 | Story | Auth & Profiles | Role-based route protection & session persistence | Must | 3 | Sprint 1 |
| US-04 | Story | Auth & Profiles | View and edit own user profile | Should | 3 | Sprint 1 |
| US-05 | Story | Produce Listings | Farmer creates produce listing (with optional image URL) | Must | 5 | Sprint 2 |
| US-06 | Story | Produce Listings | Farmer views own produce listings dashboard | Must | 3 | Sprint 2 |
| US-07 | Story | Produce Listings | Farmer edits a produce listing | Must | 3 | Sprint 2 |
| US-08 | Story | Produce Listings | Farmer deletes or toggles availability of a listing | Must | 2 | Sprint 2 |
| US-10 | Story | Search & Browse | Browse paginated active produce catalog | Must | 3 | Sprint 2 |
| US-11 | Story | Search & Browse | View produce listing detail page | Must | 2 | Sprint 2 |
| EN-04 | Tech | Foundation | Seed script (sample users & produce) + listing API tests | Should | 3 | Sprint 2 |
| US-09 | Story | Produce Listings | Upload produce image file (Multer, placeholder fallback) | Should | 5 | Sprint 3 |
| US-12 | Story | Search & Browse | Search produce listings by keyword | Must | 3 | Sprint 3 |
| US-13 | Story | Search & Browse | Filter produce by category, price range & locality | Should | 5 | Sprint 3 |
| US-16 | Story | Cart & Checkout | Add produce item to persistent cart (`priceAtAdd`, stock-validated) | Must | 5 | Sprint 3 |
| US-17 | Story | Cart & Checkout | Update qty, confirm price changes & remove items (grouped by farmer) | Must | 3 | Sprint 3 |
| EN-05 | Tech | Foundation | Order Mongoose model & sample orders seed across all statuses | Must | 2 | Sprint 3 |
| US-18a | Story | Cart & Checkout | Checkout API: split cart per farmer, price/PIN check & atomic stock | Must | 5 | Sprint 4 |
| US-18b | Story | Cart & Checkout | Checkout UI: delivery address, 6-digit PIN, COD summary & confirmation | Must | 3 | Sprint 4 |
| US-19 | Story | Orders & Tracking | Farmer views incoming orders dashboard with status filter | Must | 3 | Sprint 4 |
| US-20 | Story | Orders & Tracking | Farmer accepts or rejects pending order (restores stock on reject) | Must | 5 | Sprint 4 |
| US-21 | Story | Orders & Tracking | Buyer views order history & tracks order status timeline | Must | 3 | Sprint 4 |
| US-23 | Story | Orders & Tracking | Farmer updates order status (`accepted` → `out_for_delivery` → `delivered`) | Must | 3 | Sprint 4 |
| US-22 | Story | Orders & Tracking | Buyer cancels a `pending` order (restores stock) | Should | 2 | Sprint 5 |
| US-24 | Story | Ratings | Buyer rates a `delivered` order (1–5 stars + optional comment) | Must | 5 | Sprint 5 |
| US-25 | Story | Ratings | Display farmer average rating & review list on listings & orders | Must | 3 | Sprint 5 |
| US-15 | Story | Search & Browse | View farmer public profile with active listings & reviews | Should | 3 | Sprint 5 |
| US-14 | Story | Search & Browse | Sort catalog/search results (price, newest, top-rated) | Could | 2 | Sprint 5 |
| US-26 | Story | Quality & Demo | UI polish: loading/empty/error states, validation & responsiveness | Should | 2 | Sprint 5 |
| US-27 | Story | Quality & Demo | End-to-end test pass, demo seed refresh, README & demo prep | Must | 3 | Sprint 5 |
| US-28 | Story | Quality & Demo | Low-stock visual badge on catalog/dashboard (`<= 5` units) | Could | 2 | Unscheduled |
| US-29 | Story | Orders & Tracking | Quick "Order Again" action from a delivered order | Could | 3 | Unscheduled |

### Priority Totals (Scheduled: Sprints 1–5)
- **Must Have:** 79 SP (74.5%)
- **Should Have:** 25 SP (23.6%)
- **Could Have:** 2 SP (1.9%)
- **Total Committed:** **106 SP** *(+ 5 SP unscheduled Could Have stretch items)*

---

## Epic 0: Technical Foundation & Quality Enablers

### EN-01 — Project Skeleton & Health Check
- **Priority:** Must Have | **Points:** 2 SP | **Sprint:** 1
- **Description:** As a developer, I want initialized React (Vite) and Node.js/Express + MongoDB projects with environment variable templates so that all 4 team members can run the app locally in minutes.
- **Acceptance Criteria:**
  - [ ] `/client` (React + Vite) and `/server` (Express + Mongoose) start cleanly with documented `npm run dev` commands.
  - [ ] `.env.example` documents `PORT`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, and `UPLOAD_DIR` (no real secrets committed).
  - [ ] `GET /api/health` returns `200` with `{ status: "ok", db: "connected" }` when MongoDB is reachable.
  - [ ] CORS allows the local React dev server origin.

### EN-02 — Error Handling, Validation Helper & Smoke Test Setup
- **Priority:** Should Have | **Points:** 2 SP | **Sprint:** 1
- **Description:** As a developer, I want centralized error formatting and request validation so that every endpoint responds consistently.
- **Acceptance Criteria:**
  - [ ] Express error middleware catches unhandled errors, Mongoose `ValidationError`, and invalid `ObjectId` (`CastError`), returning `{ error: { code, message, details? } }`.
  - [ ] Input validation library/helper (e.g., `zod` or `express-validator`) rejects malformed payloads with `400`.
  - [ ] At least one basic test script runs against `GET /api/health` (e.g., Node test runner / Jest + Supertest).

### EN-03 — Base UI Layout Shell
- **Priority:** Must Have | **Points:** 2 SP | **Sprint:** 1
- **Description:** As a user, I want a clean, consistent navigation bar and page layout so that moving around the app feels intuitive on desktop and mobile.
- **Acceptance Criteria:**
  - [ ] Responsive navbar adapts links for `guest`, `buyer`, and `farmer` states (matches [screens.md](screens.md)).
  - [ ] Shared alert/toast component displays success and error feedback.
  - [ ] Basic CSS theme variables and responsive grid styling are reusable across screens.

### EN-04 — Sample Seed Script & Listing API Tests
- **Priority:** Should Have | **Points:** 3 SP | **Sprint:** 2
- **Description:** As a team, I want a repeatable database seed script and automated listing tests so we can demo and test search, cart, and order flows reliably.
- **Acceptance Criteria:**
  - [ ] `npm run seed` populates at least 3 farmers, 3 buyers, and 15 varied produce listings across categories (idempotent or safely resets demo collections).
  - [ ] API tests verify creating, reading, updating, and role-guarding produce listings (farmer vs. buyer vs. guest).

### EN-05 — Order Mongoose Model & Sample Orders Seed
- **Priority:** Must Have | **Points:** 2 SP | **Sprint:** 3 *(End of Sprint 3)*
- **Description:** As a developer, I want the `Order` Mongoose schema and seeded sample orders across every status ready at the end of Sprint 3 so that Sprint 4 stories (`US-18a`, `US-19`, `US-20`, `US-21`, `US-23`) can start in parallel on Day 1 without blocking each other.
- **Acceptance Criteria:**
  - [ ] `Order` schema matches [database-design.md](database-design.md), including `orderNumber` format `FD-YYYYMMDD-XXXX` (`Asia/Kolkata` date), `deliveryPinCode` (`/^\d{6}$/`), `paymentMethod: "COD"`, `stockRestored`, `isRated`, and `statusHistory`.
  - [ ] Seed script inserts sample orders covering `pending`, `accepted`, `out_for_delivery`, `delivered`, `rejected`, and `cancelled` statuses.
  - [ ] Shared helper function generates unique `FD-YYYYMMDD-XXXX` order numbers in `Asia/Kolkata`.

---

## Epic 1: Authentication & User Profiles

### US-01 — Register Account with Role
- **Priority:** Must Have | **Points:** 5 SP | **Sprint:** 1
- **Story:** As a new user, I want to register an account as either a `farmer` or a `buyer` so that I can access the marketplace features for my role.
- **Acceptance Criteria:**
  - [ ] Registration form captures `name`, `email`, `password` (min 8 chars), `role` (`farmer` or `buyer`), `phone` (10-digit Indian mobile matching `/^[6-9]\d{9}$/`), `locality`, and optional `farmName` (shown when `role === "farmer"`) or optional `defaultAddress` + 6-digit `defaultPinCode` (for `buyer`).
  - [ ] Backend rejects duplicate email addresses (case-insensitive) with `409 Conflict`.
  - [ ] Passwords are hashed using `bcrypt` before saving; `passwordHash` is never returned in API responses.
  - [ ] On success, returns a JWT + safe user object and redirects farmers to `/farmer/listings` and buyers to `/`.

### US-02 — Log In and Log Out
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 1
- **Story:** As a registered user, I want to log in with my email and password and log out when finished so that my account stays secure.
- **Acceptance Criteria:**
  - [ ] Login validates email/password against stored `bcrypt` hash; invalid credentials return `401` with a generic error message (does not leak whether email exists).
  - [ ] Successful login returns a signed JWT containing `userId` and `role` (expiry e.g. `7d`).
  - [ ] Logout clears token and user state on the client and redirects to `/`.

### US-03 — Role-Based Route Protection & Session Persistence
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 1
- **Story:** As a logged-in user, I want my session to persist across page refreshes and restricted pages to be protected by role so that unauthorized users cannot access other roles' actions.
- **Acceptance Criteria:**
  - [ ] On app reload with a stored token, `GET /api/auth/me` restores the user session; expired/invalid tokens trigger clean logout.
  - [ ] Backend auth middleware returns `401` when token is missing/invalid and `403` when user role is not allowed on an endpoint.
  - [ ] React route guards redirect guests to `/login` for protected pages and show `/unauthorized` when a buyer visits `/farmer/*` (or vice versa).

### US-04 — View and Edit Own Profile
- **Priority:** Should Have | **Points:** 3 SP | **Sprint:** 1
- **Story:** As a logged-in user, I want to view and update my profile details so that farmers and buyers have accurate contact and delivery information.
- **Acceptance Criteria:**
  - [ ] Authenticated user can edit `name`, `phone` (10-digit Indian mobile `/^[6-9]\d{9}$/`), `locality`, and role-specific fields (`farmName`, `bio` for farmers; `defaultAddress` and optional 6-digit `defaultPinCode` for buyers).
  - [ ] `role` and `email` cannot be changed via `PATCH /api/users/me`.
  - [ ] Saved changes persist in MongoDB and update the client auth context immediately.

---

## Epic 2: Produce Listings (Farmer)

### US-05 — Create Produce Listing
- **Priority:** Must Have | **Points:** 5 SP | **Sprint:** 2
- **Story:** As a farmer, I want to create a new produce listing with price, unit, stock, and harvest details so that buyers can discover and order my produce.
- **Acceptance Criteria:**
  - [ ] Form captures `name`, `category`, `pricePerUnit` (in `₹`, `> 0`), `unit` (`kg`, `dozen`, `piece`, `bundle`, `litre`), `quantityAvailable` (whole number `>= 0`), optional `harvestDate` (displayed `DD/MM/YYYY`), `description`, and optional `imageUrl`.
  - [ ] `farmerId` and `locality` (defaults from farmer profile if not overridden) are assigned server-side from the authenticated farmer.
  - [ ] Buyers and guests receive `403`/`401` if attempting to `POST /api/produce`.
  - [ ] New listing appears immediately on the farmer's listings dashboard and in the public catalog (when `isAvailable === true` and `quantityAvailable > 0`).

### US-06 — Farmer Own Listings Dashboard
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 2
- **Story:** As a farmer, I want a dashboard showing all my produce listings so that I can monitor stock levels and availability at a glance.
- **Acceptance Criteria:**
  - [ ] `GET /api/produce/mine` returns only non-deleted listings belonging to the logged-in farmer (including paused/unavailable and out-of-stock items).
  - [ ] Each card/row displays image (or placeholder), name, category, price + unit, `quantityAvailable`, and `isAvailable` badge.
  - [ ] Quick links allow editing, toggling availability, or deleting each listing; shows a helpful empty state with a "Create Listing" button when empty.

### US-07 — Edit Produce Listing
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 2
- **Story:** As a farmer, I want to edit my existing produce listings so that I can update prices, descriptions, harvest dates, and remaining stock.
- **Acceptance Criteria:**
  - [ ] Edit form pre-populates current values of the selected listing.
  - [ ] Backend verifies ownership (`listing.farmerId === req.user.id`); another farmer receives `403`.
  - [ ] Validation prevents negative or non-integer `quantityAvailable` or non-positive `pricePerUnit`.
  - [ ] Existing past orders retain their historical price/name snapshot and are unaffected by edits.

### US-08 — Delete or Toggle Availability of Listing
- **Priority:** Must Have | **Points:** 2 SP | **Sprint:** 2
- **Story:** As a farmer, I want to pause/reactivate or delete a listing so that buyers cannot order produce that is no longer for sale.
- **Acceptance Criteria:**
  - [ ] Farmer can toggle `isAvailable` between `true` and `false` from the dashboard; paused items disappear from public catalog/search.
  - [ ] Deleting a listing marks it soft-deleted (`isDeleted: true`, `isAvailable: false`) so historical orders remain intact and traceable.
  - [ ] Ownership is verified server-side (`403` for non-owners); UI prompts a confirmation dialog before deleting.

### US-09 — Produce Image File Upload
- **Priority:** Should Have | **Points:** 5 SP | **Sprint:** 3
- **Story:** As a farmer, I want to upload a photo from my device when creating or editing a listing so that buyers can visually see my produce.
- **Acceptance Criteria:**
  - [ ] `POST /api/uploads/image` (farmer-only) accepts `multipart/form-data` images (`JPG`, `PNG`, `WebP`) up to **2 MB**.
  - [ ] Unsupported MIME types or oversized files return `400` with a clear message.
  - [ ] Server stores image in configured upload directory (served statically at `/uploads/...`) and returns `{ imageUrl }`; listings without images display a category placeholder image.

---

## Epic 3: Discovery, Search & Browse

### US-10 — Browse Paginated Active Produce Catalog
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 2
- **Story:** As a buyer or guest, I want to browse a paginated grid of active produce listings so that I can explore what local farmers are selling today.
- **Acceptance Criteria:**
  - [ ] `GET /api/produce` returns only listings where `isDeleted: false`, `isAvailable: true`, and `quantityAvailable > 0` (by default).
  - [ ] Supports `page` (default `1`) and `limit` (default `12`, max `50`) and returns pagination metadata (`total`, `page`, `totalPages`).
  - [ ] Each card displays image/placeholder, name, price + unit, available stock, farmer farm name, locality, and average rating (or "New").

### US-11 — View Produce Detail Page
- **Priority:** Must Have | **Points:** 2 SP | **Sprint:** 2
- **Story:** As a buyer or guest, I want to open a produce detail page so that I can inspect full details, stock, harvest date, and farmer info before ordering.
- **Acceptance Criteria:**
  - [ ] Displays full description, category, harvest date (if provided), `pricePerUnit`, `unit`, `quantityAvailable`, locality, and farmer summary card (name/farm name, average rating, rating count).
  - [ ] Includes quantity selector capped at `quantityAvailable` and **Add to Cart** button (prompts login for guests; hidden/disabled for farmers).
  - [ ] Returns clean not-found view if listing ID does not exist or is soft-deleted.

### US-12 — Search Produce by Keyword
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 3
- **Story:** As a buyer or guest, I want to search produce by keyword so that I can quickly find specific vegetables, fruits, or items.
- **Acceptance Criteria:**
  - [ ] Search bar on the catalog page queries `GET /api/produce?q=<keyword>` using a **case-insensitive, escaped regex** across `name`, `description`, and `category` (no MongoDB text index).
  - [ ] Partial/common words match reliably; special regex characters in user input are safely escaped; whitespace-only queries return the full catalog.
  - [ ] Clearing search restores default paginated results; displays a friendly empty state when no items match.

### US-13 — Filter Produce by Category, Price Range & Locality
- **Priority:** Should Have | **Points:** 5 SP | **Sprint:** 3
- **Story:** As a buyer or guest, I want to filter produce by category, min/max price, and locality so that I can narrow results to relevant nearby options.
- **Acceptance Criteria:**
  - [ ] Query parameters `category`, `minPrice`, `maxPrice`, and `locality` can be combined with keyword search `q`.
  - [ ] Invalid price range (`minPrice > maxPrice` or negative numbers) returns `400` or displays inline validation error.
  - [ ] "Clear Filters" button resets all active filters cleanly and resets `page` to `1`.

### US-14 — Sort Catalog / Search Results
- **Priority:** Could Have | **Points:** 2 SP | **Sprint:** 5 *(stretch)*
- **Story:** As a buyer or guest, I want to sort produce results by price, newest, or top-rated farmer so that I can compare options faster.
- **Acceptance Criteria:**
  - [ ] Dropdown supports `newest` (default), `price_asc`, `price_desc`, and `rating_desc`.
  - [ ] Sorting works together with active search and filter parameters and resets `page` to `1`.

### US-15 — View Farmer Public Profile
- **Priority:** Should Have | **Points:** 3 SP | **Sprint:** 5
- **Story:** As a buyer or guest, I want to visit a farmer's public profile to see their farm details, active listings, and customer ratings before buying.
- **Acceptance Criteria:**
  - [ ] `/farmers/:id` displays public info only (`name`, `farmName`, `locality`, `bio`, `averageRating`, `ratingCount`) — **never** exposes `email`, `phone`, or `passwordHash`.
  - [ ] Lists that farmer's active, in-stock produce items with links to produce detail pages.
  - [ ] Lists paginated reviews (`rating`, `comment`, `buyerName` first name/display name, date formatted `DD/MM/YYYY` in `Asia/Kolkata`).

---

## Epic 4: Shopping Cart & Checkout

### US-16 — Add Produce Item to Persistent Cart
- **Priority:** Must Have | **Points:** 5 SP | **Sprint:** 3
- **Story:** As a buyer, I want to add produce items to a persistent shopping cart so that I can collect items from multiple farmers before checking out.
- **Acceptance Criteria:**
  - [ ] `POST /api/cart/items` adds `{ produceId, quantity }` (whole number `>= 1`) to the buyer's MongoDB cart and records `priceAtAdd` equal to the listing's current `pricePerUnit` (in `₹`); if the item already exists in cart, increments its quantity (retaining original `priceAtAdd` until confirmed via `PATCH`).
  - [ ] Server rejects unavailable/deleted listings (`400`/`404`), non-integer quantities, and total cart quantity exceeding `quantityAvailable` (`400`).
  - [ ] Cart persists across logout/login and page reloads; navbar shows total item count badge for buyers.
  - [ ] Only `buyer` role can access cart endpoints (`403` for `farmer`, `401` for guest).

### US-17 — Update Quantities & Remove Items in Cart
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 3
- **Story:** As a buyer, I want to view my cart grouped by farmer, adjust quantities, or remove items so that I can review my total before placing an order.
- **Acceptance Criteria:**
  - [ ] Cart screen groups items under each farmer's name/locality with per-farmer subtotal and overall COD grand total.
  - [ ] Updating quantity validates whole number `1 <= qty <= quantityAvailable` server-side **and updates `priceAtAdd` to the current `pricePerUnit`**, confirming the new price; removing an item deletes it from the cart immediately.
  - [ ] Flags any item whose current price differs from `priceAtAdd` (`PRICE_CHANGED`, showing old vs. new `₹` price) or whose stock dropped below cart quantity (or became unavailable), and **blocks checkout** until resolved/confirmed.
  - [ ] Empty cart shows a clear state with a "Browse Produce" link.

### US-18a — Checkout API (Split Orders per Farmer & Reserve Stock)
- **Priority:** Must Have | **Points:** 5 SP | **Sprint:** 4
- **Story:** As a buyer, I want checkout to create one separate Cash-on-Delivery order per farmer and safely reserve stock so that each farmer can fulfill their own order without overselling.
- **Acceptance Criteria:**
  - [ ] `POST /api/orders/checkout` requires `deliveryAddress` (non-empty) and **`deliveryPinCode` (required 6-digit Indian PIN code `/^\d{6}$/`)**, and accepts optional `notes`; hardcodes `paymentMethod: "COD"` and `status: "pending"`.
  - [ ] Blocks checkout with `409 Conflict` (`code: "PRICE_CHANGED"`) if any cart item's current `pricePerUnit` differs from stored `priceAtAdd`, until the buyer confirms the updated price via `PATCH /api/cart/items/:produceId`.
  - [ ] Groups cart items by `farmerId` and creates one `Order` per farmer with `orderNumber` formatted as **`FD-YYYYMMDD-XXXX`** (`YYYYMMDD` in `Asia/Kolkata`), storing snapshots of `produceName`, `unit`, `pricePerUnit` (in `₹`), `quantity` (whole number), and `lineTotal` (in `₹`).
  - [ ] Decrements `produce.quantityAvailable` atomically using conditional update (`quantityAvailable: { $gte: qty }`). If any item lacks stock, rolls back previously decremented items in that checkout (or aborts transaction on Atlas replica set) and returns `409 Conflict` listing the offending item.
  - [ ] Clears the buyer's cart only after all orders succeed; returns the array of created orders.

### US-18b — Checkout UI & Confirmation
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 4
- **Story:** As a buyer, I want a clear checkout screen confirming my delivery address, Cash-on-Delivery payment note, and split orders so that I know exactly what I am placing.
- **Acceptance Criteria:**
  - [ ] Pre-fills `deliveryAddress` and `deliveryPinCode` from buyer profile (editable before submit; **6-digit PIN code is required**).
  - [ ] Clearly displays: **"Payment Method: Cash on Delivery (COD) — pay the farmer in cash upon delivery."**
  - [ ] Previews how many separate farmer orders will be created and shows each order's subtotal plus grand total in `₹`.
  - [ ] Prevents duplicate submission while loading; on success displays `FD-YYYYMMDD-XXXX` order confirmation numbers and links to **My Orders**.

---

## Epic 5: Order Management & Tracking

### US-19 — Farmer Incoming Orders Dashboard
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 4
- **Story:** As a farmer, I want a dashboard listing my incoming orders filterable by status so that I can quickly act on pending requests and manage deliveries.
- **Acceptance Criteria:**
  - [ ] `GET /api/orders/farmer` returns only orders belonging to the logged-in farmer, newest first, with optional `?status=` filter (`pending`, `accepted`, `out_for_delivery`, `delivered`, `rejected`, `cancelled`).
  - [ ] Each order card shows `orderNumber` (`FD-YYYYMMDD-XXXX`), buyer name, locality/delivery address + 6-digit PIN code, item count, COD total in `₹`, created date (`DD/MM/YYYY`, `Asia/Kolkata`), and status badge.
  - [ ] Clicking an order opens Farmer Order Detail (`/farmer/orders/:id`) with full item list, buyer phone, and action buttons.

### US-20 — Farmer Accept or Reject Pending Order
- **Priority:** Must Have | **Points:** 5 SP | **Sprint:** 4
- **Story:** As a farmer, I want to accept or reject a `pending` order (with an optional reason) so that I only commit to orders I can actually fulfill.
- **Acceptance Criteria:**
  - [ ] `PATCH /api/orders/:id/accept` transitions `pending` → `accepted` and appends to `statusHistory`.
  - [ ] `PATCH /api/orders/:id/reject` transitions `pending` → `rejected`, saves optional `rejectionReason`, appends to `statusHistory`, and **restores `quantityAvailable`** for each item in the order (guarded so stock can only be restored once).
  - [ ] Both endpoints verify farmer ownership (`403`) and reject calls on non-`pending` orders (`409`).
  - [ ] Farmer UI shows a confirmation/reason modal when rejecting an order.

### US-21 — Buyer Order History & Status Tracking
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 4
- **Story:** As a buyer, I want to view my past and active orders with a clear status timeline so that I know whether my order was accepted and when it will arrive.
- **Acceptance Criteria:**
  - [ ] `GET /api/orders/my` returns only the logged-in buyer's orders, newest first, with optional `?status=` filter.
  - [ ] Order Detail page (`/orders/:id`) displays a visual step timeline (`Placed / Pending` → `Accepted` → `Out for Delivery` → `Delivered`), or a clear branch badge showing `Rejected` (with farmer's `rejectionReason`) or `Cancelled`.
  - [ ] Shows item snapshot table (name, whole-number qty, unit, historical unit price in `₹`, subtotal in `₹`), COD total in `₹`, delivery address + 6-digit PIN code, farmer contact (`farmName`, `phone`, `locality`), and timestamps formatted `DD/MM/YYYY` in `Asia/Kolkata` from `statusHistory`.

### US-22 — Buyer Cancels Pending Order
- **Priority:** Should Have | **Points:** 2 SP | **Sprint:** 5
- **Story:** As a buyer, I want to cancel an order while it is still `pending` so that I can fix mistakes or change plans before the farmer commits.
- **Acceptance Criteria:**
  - [ ] `PATCH /api/orders/:id/cancel` works only for the owning buyer (`403` otherwise) and only when status is `pending` (`409` if already `accepted`/`rejected`/`delivered`).
  - [ ] Transitions status to `cancelled`, appends to `statusHistory`, and **restores `quantityAvailable`** for each order item (once only, reusing the stock-restoration helper from `US-20`).
  - [ ] **Cancel Order** button appears only on `pending` orders with a confirmation prompt.

### US-23 — Farmer Updates Order Status
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 4
- **Story:** As a farmer, I want to advance an accepted order through `out_for_delivery` to `delivered` so that buyers can track fulfillment and rate the order after cash handover.
- **Acceptance Criteria:**
  - [ ] `PATCH /api/orders/:id/status` enforces strict forward-only transitions: `accepted` → `out_for_delivery`, and `out_for_delivery` → `delivered`.
  - [ ] Invalid jumps (e.g., `pending` → `delivered`, `rejected` → `accepted`, or reverting `delivered`) return `409 Conflict`.
  - [ ] Appends `{ status, updatedAt, updatedBy }` to `statusHistory`.

---

## Epic 6: Ratings & Reviews

### US-24 — Buyer Rates a Delivered Order
- **Priority:** Must Have | **Points:** 5 SP | **Sprint:** 5
- **Story:** As a buyer, I want to rate my `delivered` order from 1 to 5 stars with an optional short comment so that I can reward reliable farmers and help other buyers decide.
- **Acceptance Criteria:**
  - [ ] Rating form/modal is accessible from `/orders/:id` (and `/orders`) only when `order.status === "delivered"` and `order.isRated === false`.
  - [ ] `POST /api/ratings` accepts `{ orderId, score (integer 1–5), comment? (max 500 chars) }`.
  - [ ] Backend verifies caller owns the order (`403`), order is `delivered` (`409`), and no rating exists yet for `orderId` (`409`, enforced by unique index on `ratings.orderId`).
  - [ ] Saving a rating sets `order.isRated = true` and atomically recalculates `averageRating` (rounded to 1 decimal) and `ratingCount` on the farmer's `users` document.

### US-25 — Display Farmer Ratings & Reviews
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 5
- **Story:** As a buyer or guest, I want to see a farmer's average rating and recent reviews on produce listings and profiles so that I can buy with confidence.
- **Acceptance Criteria:**
  - [ ] Catalog cards, Produce Detail page, and Farmer Public Profile display `★ 4.6 (12)` when `ratingCount > 0`, or `"New farmer"` when `ratingCount === 0`.
  - [ ] `GET /api/farmers/:id/ratings` returns paginated reviews (newest first) showing `score`, `comment`, `buyerName` (first name or display name only), and `createdAt`.
  - [ ] Buyer's Order Detail shows their submitted star rating and comment after rating.

---

## Epic 7: Polish, Demo Readiness & Stretch Items

### US-26 — UI Polish, Validation & Responsiveness Pass
- **Priority:** Should Have | **Points:** 2 SP | **Sprint:** 5
- **Story:** As a user on a phone or laptop, I want clear loading indicators, empty states, inline validation errors, and clean responsive spacing across all pages.
- **Acceptance Criteria:**
  - [ ] All main screens work cleanly at ~375px mobile width and ~1280px desktop width without horizontal overflow.
  - [ ] Every async fetch shows a loading state and user-friendly error message (never blank screens or raw stack traces).
  - [ ] All forms show field-level validation hints before/after submit.

### US-27 — End-to-End Testing, Demo Seed & Documentation
- **Priority:** Must Have | **Points:** 3 SP | **Sprint:** 5
- **Story:** As a team, we want verified end-to-end flows, rich demo seed data, and setup documentation so that our final Agile course demo runs smoothly.
- **Acceptance Criteria:**
  - [ ] Manual E2E test checklist executed across both roles: Register → Create Listing → Search/Filter → Cart (multi-farmer) → COD Checkout → Accept/Reject → Status Updates → Delivered → Rate → Verify Rating Displayed.
  - [ ] Root `README.md` documents local setup, env vars, seed command, demo accounts, and feature summary.
  - [ ] Critical bugs discovered in QA are resolved before final presentation.

### US-28 — Low-Stock Visual Badge *(Unscheduled Stretch)*
- **Priority:** Could Have | **Points:** 2 SP | **Sprint:** Unscheduled
- **Story:** As a buyer or farmer, I want a `"Low stock"` badge when `quantityAvailable <= 5` so that stock urgency is easy to notice.
- **Acceptance Criteria:**
  - [ ] Badge appears on catalog cards, detail page, and farmer listings dashboard when `1 <= quantityAvailable <= 5`.

### US-29 — Quick "Order Again" from Delivered Order *(Unscheduled Stretch)*
- **Priority:** Could Have | **Points:** 3 SP | **Sprint:** Unscheduled
- **Story:** As a buyer, I want an "Order Again" button on past delivered orders that re-adds still-available items to my cart.
- **Acceptance Criteria:**
  - [ ] Re-adds items that are still available up to current `quantityAvailable`; skips unavailable items with a clear toast message.

---

## Won't Have (Explicitly Out of Scope for 12-Week MVP)

| ID | Excluded Feature | Rationale |
|---|---|---|
| **WH-01** | Online payments (UPI, cards, Razorpay, Stripe) | Course project explicitly requires **Cash on Delivery only**. |
| **WH-02** | Admin moderation dashboard & dispute workflows | Keeps role matrix clean (`farmer` and `buyer` only) and scope realistic for 4 students. |
| **WH-03** | Live GPS delivery tracking & interactive maps | High external API cost/complexity; status timeline meets tracking requirements. |
| **WH-04** | Real-time in-app chat (WebSockets / Socket.io) | Buyer/farmer phone numbers on confirmed orders cover practical coordination. |
| **WH-05** | Email/SMS/push notifications, OTP & password reset | Avoids external SMTP/SMS keys and deliverability issues during demos. |
| **WH-06** | Dynamic delivery fee calculation / courier API | Out of scope; farmers deliver locally directly. |
| **WH-07** | Two-way ratings (farmers rating buyers) & multi-language UI | MVP focuses on rating fulfilled orders (farmer reliability) in English only. |
| **WH-08** | Recurring subscriptions, auctions, coupons & analytics exports | Nice future ideas, not needed to prove core marketplace value. |

---

## Assumptions
1. All story point estimates assume 4 college students contributing ~8–10 hrs/week each alongside other coursework.
2. **India target market:** Currency is **₹ (INR)**, phone numbers are 10-digit Indian mobiles starting with `6–9`, delivery addresses require a **6-digit PIN code**, UI dates are **`DD/MM/YYYY`**, and timezone is **`Asia/Kolkata`**. UI copy is **English only**.
3. **Whole-number quantities & units:** Units are `kg`, `dozen`, `piece`, `bundle`, and `litre` (`g` is excluded). All quantities are whole numbers.
4. Ratings are tied to a **delivered order** (one rating per order) rather than individual produce items, keeping fraud prevention simple and queries fast.
5. Images default to static category placeholders if a farmer skips uploading a photo, so `US-09` does not block `US-05`.
6. Soft-deleting produce (`isDeleted: true`) keeps order history intact without needing complex snapshot fallback logic.
7. Order numbers follow one consistent format everywhere: **`FD-YYYYMMDD-XXXX`** (`YYYYMMDD` in `Asia/Kolkata`).
