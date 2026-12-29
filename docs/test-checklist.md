# FarmDirect — End-to-End Test Checklist (`US-27`)

This checklist covers the full user journey across all 5 sprints.

- **Automated items (`PASS`):** Verified by `server/` automated test suite (`npm test` against isolated `farmdirect_test`) and `client/` production build (`npm run build`).
- **Manual browser items (`not run`):** Must be executed and marked by the team in a live browser before final submission. **Do not mark manual steps as passed until actually run.**

---

## Automated Checks (Last Run on `feat/us-27-final`: `176/176` passed across `29` suites, `44.5s`)

| Area | Automated Verification | Status |
|---|---|---|
| Test DB safety guard | Refuses to clear any DB whose name does not end in `_test` (`setup.js`) | PASS (2/2) |
| Health, error format & validation (`EN-02`) | `/api/health`, 404, invalid JSON, CastError, ValidationError, duplicate key, India phone/PIN/qty | PASS (10/10) |
| Seed safety & production guard (`EN-04`, `EN-05`, `US-24`) | Refuses `NODE_ENV=production`, idempotent re-seed, preserves manual users/listings/carts & mixed manual+demo orders/ratings | PASS (EN-04, EN-05, US-24) |
| Registration & login (`US-01`, `US-02`) | Bcrypt hash, JWT, duplicate email `409`, generic `401`, invalid phone/PIN/role `400` | PASS (US-01, US-02) |
| Auth middleware & profile (`US-03`, `US-04`) | Missing/invalid/expired/deleted JWT `401`, wrong role `403`, profile protected fields ignored | PASS (US-03, US-04) |
| Listings CRUD & upload (`US-05`–`US-09`) | Owner-only edit/delete, soft delete, magic-byte JPG/PNG/WebP upload, 2 MB limit | PASS (US-05..US-09) |
| Catalogue, search, filters, sorting, detail, profile (`US-10`–`US-15`) | Visibility rules, escaped regex search, filters, `farmerId`, DB-level sort + tie-breakers, privacy allowlist | PASS (US-10..US-15) |
| Cart & checkout (`US-16`–`US-18a`) | `priceAtAdd` guard, whole numbers, multi-farmer split, rollback, race conditions, double-submit guard | PASS (US-16..US-18a) |
| Orders lifecycle (`US-19`–`US-23`) | Buyer/farmer scoped lists, accept/reject/cancel atomic transitions, single stock restore (incl. paused/deleted), delivery transitions | PASS (US-19..US-23) |
| Ratings & public reviews (`US-24`, `US-25`) | Unique `orderId`, 1-decimal aggregation, partial failure rollback/warning, first-name-only public list | PASS (9/9, 4/4) |
| Production build & dev-page exclusion (`US-26`) | `vite build` succeeds (`179ms`, 54 modules); `client/dist/` contains no `DEV ONLY`, `/dev/health`, or `HealthCheckPage` | PASS (`DIST_CLEAN`) |

---

## Manual End-to-End Checklist (Browser — Run at `1280px` & `375px`)

### 1. Auth & Profile
| # | Step | Expected Result | Status |
|---|---|---|---|
| M-01 | Register a new **Buyer** on `/register` with valid 10-digit Indian mobile (`6–9`) and optional 6-digit PIN | Account created, user logged in automatically, redirected to `/` | not run |
| M-02 | Register again with the same email in uppercase | Shows `409` error Alert and inline field error under Email | not run |
| M-03 | Log out, try invalid password and unknown email on `/login` | Both show the exact same generic `Invalid email or password` Alert | not run |
| M-04 | Register/login as **Farmer** and refresh the page (`F5`) | Session persists on `/farmer/listings`; wrong role visiting `/cart` lands on `/unauthorized` | not run |
| M-05 | Edit name, mobile, locality, and farm bio/buyer PIN on `/profile` | Saves cleanly, success Alert appears, navbar/context reflects updated values without re-login | not run |

### 2. Farmer Listings & Image Upload
| # | Step | Expected Result | Status |
|---|---|---|---|
| M-06 | Create a listing on `/farmer/listings/new` with invalid price (`0`) and decimal quantity (`1.5`) | Inline errors block submission; valid `kg`/`dozen`/`piece`/`bundle`/`litre` options shown (no `g`) | not run |
| M-07 | Upload a valid JPG/PNG/WebP image (< 2 MB) and save the listing | Preview displays; Save disabled while uploading; image renders on dashboard, catalogue, and detail page | not run |
| M-08 | Edit the listing price/stock via **Edit** on `/farmer/listings` | Form pre-fills; changes save and update immediately | not run |
| M-09 | Click **Pause**, then **Activate**, then **Delete** (cancel with `Escape`, then confirm) | Status badge & summary counts update without reload; deleted listing disappears from dashboard & catalogue | not run |

### 3. Discovery, Search, Filter, Sort & Farmer Profile
| # | Step | Expected Result | Status |
|---|---|---|---|
| M-10 | Browse `/` as guest; check catalogue cards | Active in-stock items only; rated farmers show `★ X.X (N)`, unrated show `New farmer` | not run |
| M-11 | Search by partial mixed-case keyword and special characters (e.g. `fresh`, `(`, `[]`) | Escaped regex matches accurately; blank search restores full catalogue; no-match state shown | not run |
| M-12 | Combine `category`, `minPrice`, `maxPrice`, `locality` filters; try `minPrice > maxPrice` | Validation error blocks invalid range; valid filters persist in URL on refresh | not run |
| M-13 | Change **Sort by** (`price_asc`, `price_desc`, `rating_desc`) from page 2, then click **Clear Filters** | Sort resets to `page=1`; Clear Filters keeps both search `q` and `sort`; price-across-units note is visible | not run |
| M-14 | Click a **farm name** on a card and on `/produce/:id` | Opens `/farmers/:id` directly (no nested links); shows bio, active listings, reviews; no email/phone/address | not run |

### 4. Multi-Farmer Cart & Price-Change Guard
| # | Step | Expected Result | Status |
|---|---|---|---|
| M-15 | As Buyer, add items from **2 different farmers** on `/produce/:id` | Navbar cart badge updates immediately and persists on refresh | not run |
| M-16 | Visit `/cart` | Grouped by farmer with line totals, farmer subtotals, and COD grand total in `₹` | not run |
| M-17 | As Farmer, change the price of one carted item; refresh `/cart` as Buyer | Warning shows old vs new price, qty controls disabled, **Proceed to Checkout** blocked until **Confirm New Price** clicked | not run |
| M-18 | Try lowering stock below cart qty or pausing an item; test **Clear Cart** modal `Escape` | Warning flags item; buyer can lower/remove; modal closes with `Escape` | not run |

### 5. COD Checkout
| # | Step | Expected Result | Status |
|---|---|---|---|
| M-19 | Proceed to `/checkout` with invalid PIN (`4110`) | Inline validation blocks submit | not run |
| M-20 | Submit valid address & 6-digit PIN | Creates **2 separate** `FD-YYYYMMDD-XXXX` COD orders (one per farmer); confirmation stays visible; cart badge resets to `0` | not run |

### 6. Order Acceptance, Rejection, Cancellation & Delivery
| # | Step | Expected Result | Status |
|---|---|---|---|
| M-21 | As Buyer, cancel one pending order via `/orders/:id` (**Cancel Order** dialog) | Status becomes `Cancelled`, date in `DD/MM/YYYY`, `Status History` updated, stock restored | not run |
| M-22 | As Farmer, reject a pending order via `/farmer/orders/:id` (`M-02` reason modal) | Reason saved (<= 300 chars), status becomes `Rejected`, stock restored once | not run |
| M-23 | Open a pending order in 2 tabs; accept in Tab 1, try accept/reject in Tab 2 | Tab 2 shows `409` error Alert and automatically reloads to `Accepted` | not run |
| M-24 | Progress accepted order: **Mark Out for Delivery** → **Mark Delivered (COD Collected)** | Confirm dialog shown before delivery; status becomes `Delivered`; produce stock unchanged | not run |

### 7. Ratings, Reviews & Accessibility
| # | Step | Expected Result | Status |
|---|---|---|---|
| M-25 | As Buyer, open a delivered unrated order on `/orders/:id` and click **Rate Order** (`M-01`) | Submitting with no stars fails inline; submitting `5` stars + comment saves and displays **Your Rating** card across refresh | not run |
| M-26 | Check `/`, `/produce/:id`, and `/farmers/:id` for that farmer | Rating average/count updated; review shows **first name only**, stars, `DD/MM/YYYY` date, comment; **Load More Reviews** works when > 5 | not run |
| M-27 | Check `375px` mobile layout, keyboard `Tab` focus rings, and `Escape` closing all modals | No horizontal scroll, visible focus outline on all controls, all modals close on `Escape` | not run |
| M-28 | Serve production build (`cd client && npm run preview`) and visit `/dev/health` | No DEV ONLY bar appears; `/dev/health` renders the `S-15` 404 page | not run |
