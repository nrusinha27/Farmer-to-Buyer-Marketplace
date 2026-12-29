# Screens & Navigation Flow — Farmer-to-Buyer Marketplace

**Frontend:** React (Vite) + React Router  
**Target Market & Locale:** India — INR (`₹`), 10-digit Indian mobile numbers (`/^[6-9]\d{9}$/`), 6-digit PIN codes, dates formatted **`DD/MM/YYYY`** in **`Asia/Kolkata`**, English only  
**Access Levels:** `Public` (anyone), `Any Auth` (`farmer` or `buyer`), `Buyer` only, `Farmer` only  
**Payment Model:** Cash on Delivery (COD) only

---

## Navigation Bar by Role

| Role | Left / Brand | Main Links | Right Actions |
|---|---|---|---|
| **Guest (`Public`)** | FarmDirect logo → `/` | Browse Produce (`/`) | Login (`/login`), Register (`/register`) |
| **Buyer** | FarmDirect logo → `/` | Browse Produce (`/`), My Orders (`/orders`) | Cart with item badge (`/cart`), Profile (`/profile`), Logout |
| **Farmer** | FarmDirect logo → `/farmer/listings` | My Listings (`/farmer/listings`), Incoming Orders (`/farmer/orders`), Browse Market (`/`) | Profile (`/profile`), Logout |

---

## Screen Inventory

| ID | Screen Name | Route | Role Allowed | Sprint | Related Stories |
|---|---|---|---|---|---|
| **S-01** | Home / Produce Catalog | `/` | Public | 2, 3, 5 | US-10, US-12, US-13, US-14, US-25 |
| **S-02** | Produce Detail | `/produce/:id` | Public | 2, 3, 5 | US-11, US-16, US-25 |
| **S-03** | Farmer Public Profile | `/farmers/:id` | Public | 5 | US-15, US-25 |
| **S-04** | Register | `/register` | Guest only *(redirects if logged in)* | 1 | US-01 |
| **S-05** | Login | `/login` | Guest only *(redirects if logged in)* | 1 | US-02 |
| **S-06** | My Profile | `/profile` | Any Auth | 1 | US-04 |
| **S-07** | Shopping Cart | `/cart` | Buyer | 3 | US-16, US-17 |
| **S-08** | Checkout (COD) | `/checkout` | Buyer | 4 | US-18b |
| **S-09** | Buyer Order History | `/orders` | Buyer | 4 | US-21 |
| **S-10** | Buyer Order Detail & Tracking | `/orders/:id` | Buyer *(owner)* | 4, 5 | US-21, US-22, US-24, US-25 |
| **S-11** | Farmer My Listings Dashboard | `/farmer/listings` | Farmer | 2 | US-06, US-08 |
| **S-12** | Create / Edit Produce Listing | `/farmer/listings/new`, `/farmer/listings/:id/edit` | Farmer *(owner on edit)* | 2, 3 | US-05, US-07, US-09 |
| **S-13** | Farmer Incoming Orders | `/farmer/orders` | Farmer | 4 | US-19 |
| **S-14** | Farmer Order Detail | `/farmer/orders/:id` | Farmer *(owner)* | 4 | US-20, US-23 |
| **S-15** | Unauthorized / Not Found | `/unauthorized`, `*` | Public | 1 | US-03, US-26 |

**Modals / Inline Overlays**
- **M-01:** Rate Order Modal (opened from **S-10** when `status === "delivered"` and `isRated === false`) — `US-24`
- **M-02:** Reject Order Reason Modal (opened from **S-14** when farmer clicks **Reject**) — `US-20`
- **M-03:** Confirm Delete / Cancel Dialog (reusable confirmation dialog for **S-11** delete listing and **S-10** cancel pending order) — `US-08`, `US-22`

---

## Navigation Diagrams

### 1. Public & Authentication Flow

```mermaid
flowchart TD
    S01["S-01: Produce Catalog (/)"]
    S02["S-02: Produce Detail (/produce/:id)"]
    S03["S-03: Farmer Profile (/farmers/:id)"]
    S04["S-04: Register (/register)"]
    S05["S-05: Login (/login)"]
    S06["S-06: My Profile (/profile)"]
    S11["S-11: Farmer Listings (/farmer/listings)"]
    S15["S-15: Unauthorized / 404"]

    S01 -->|"Click produce card"| S02
    S01 -->|"Click farmer name"| S03
    S02 -->|"Click farmer name"| S03
    S03 -->|"Click listing card"| S02
    S01 -->|"Login link"| S05
    S01 -->|"Register link"| S04
    S04 -->|"Already have account?"| S05
    S05 -->|"Role = buyer"| S01
    S05 -->|"Role = farmer"| S11
    S04 -->|"Success (buyer)"| S01
    S04 -->|"Success (farmer)"| S11
    S02 -->|"Guest clicks Add to Cart"| S05
    S01 -->|"Auth user: Profile"| S06
    S01 -.->|"Role mismatch / bad route"| S15
```

### 2. Buyer Order & Rating Flow

```mermaid
flowchart LR
    S01["S-01: Catalog (/)"]
    S02["S-02: Detail (/produce/:id)"]
    S07["S-07: Cart (/cart)"]
    S08["S-08: Checkout COD (/checkout)"]
    S09["S-09: My Orders (/orders)"]
    S10["S-10: Order Detail (/orders/:id)"]
    M01["M-01: Rate Order Modal"]

    S01 --> S02
    S02 -->|"Add to Cart"| S07
    S01 -->|"Navbar Cart badge"| S07
    S07 -->|"Proceed to Checkout"| S08
    S08 -->|"Place COD Order(s)"| S09
    S09 -->|"Open order"| S10
    S10 -->|"If pending: Cancel"| S10
    S10 -->|"If delivered & unrated: Rate"| M01
    M01 -->|"Submit 1-5 stars"| S10
```

### 3. Farmer Listing & Order Fulfillment Flow

```mermaid
flowchart LR
    S11["S-11: My Listings (/farmer/listings)"]
    S12New["S-12: New Listing (/farmer/listings/new)"]
    S12Edit["S-12: Edit Listing (/farmer/listings/:id/edit)"]
    S13["S-13: Incoming Orders (/farmer/orders)"]
    S14["S-14: Order Detail (/farmer/orders/:id)"]
    M02["M-02: Reject Reason Modal"]

    S11 -->|"Add Produce"| S12New
    S12New -->|"Save"| S11
    S11 -->|"Edit"| S12Edit
    S12Edit -->|"Save"| S11
    S11 -->|"Navbar: Orders"| S13
    S13 -->|"Open order"| S14
    S14 -->|"Accept (pending)"| S14
    S14 -->|"Reject (pending)"| M02
    M02 -->|"Confirm Reject"| S14
    S14 -->|"Mark Out for Delivery / Delivered"| S14
```

---

## Screen Specifications

### S-01 — Home / Produce Catalog (`/`)
- **Access:** Public (primary landing screen)
- **Purpose:** Discover, search, filter, and sort active local produce listings.
- **Key Components:** Search bar (`?q=`), filter bar/drawer (`category`, `minPrice`, `maxPrice`, `locality`), sort dropdown (`newest`, `price_asc`, `price_desc`, `rating_desc` — `US-14`), "Clear Filters" button, responsive produce card grid (image/placeholder, name, price + unit, stock count, farm name link, locality, `★ rating` or `"New farmer"`), pagination controls.
- **States:** Loading skeletons/spinner, empty state ("No matching produce found"), API error banner with retry.

### S-02 — Produce Detail (`/produce/:id`)
- **Access:** Public
- **Purpose:** Inspect a single listing and add it to the buyer's cart.
- **Key Components:** Large image/placeholder, title, category badge, price in `₹` + unit (`kg`, `dozen`, `piece`, `bundle`, `litre`), available stock (whole numbers), harvest date formatted as `DD/MM/YYYY` (if set), description, farmer summary card (link to `/farmers/:id`, locality, rating), whole-number quantity selector (`1` to `quantityAvailable`), **Add to Cart** button.
- **Role Behavior:** Guest sees "Login to Order" redirecting to `/login?next=/produce/:id`; Farmer sees read-only view (or "Edit Listing" shortcut if they own it); Buyer adds directly to cart.
- **States:** Loading, invalid/deleted listing (404 message with link back to `/`), out-of-stock disabled button.

### S-03 — Farmer Public Profile (`/farmers/:id`)
- **Access:** Public
- **Purpose:** Let buyers evaluate a farmer's credibility and browse all their active items.
- **Key Components:** Public farmer header (`farmName`, display `name`, `locality`, `bio`, `averageRating`, `ratingCount` — **no** email/phone), active produce grid, paginated reviews list (`score`, `comment`, buyer display name, date).
- **States:** Loading, no listings yet, no reviews yet ("No reviews yet"), farmer not found.

### S-04 — Register (`/register`)
- **Access:** Guest only (logged-in users redirect to their home screen)
- **Purpose:** Create a new `farmer` or `buyer` account.
- **Key Components:** Role selector (`Buyer` / `Farmer`), `name`, `email`, `password` (min 8 chars + confirm), `phone` (10-digit Indian mobile starting with `6–9`), `locality`, conditional `farmName` (for Farmer) or optional `defaultAddress` + optional 6-digit `defaultPinCode` (for Buyer), inline validation errors, link to `/login`.

### S-05 — Login (`/login`)
- **Access:** Guest only
- **Purpose:** Authenticate with email and password.
- **Key Components:** `email`, `password`, Submit button, generic invalid-credentials error alert, link to `/register`. Supports optional `?next=` redirect (validated to relative internal paths only).

### S-06 — My Profile (`/profile`)
- **Access:** Any Auth (`farmer` or `buyer`)
- **Purpose:** View account summary and edit profile details.
- **Key Components:** Read-only `email` & `role` badge; editable `name`, `phone` (10-digit Indian mobile starting with `6–9`), `locality`; role-specific fields (`farmName` + `bio` for Farmer; `defaultAddress` + optional 6-digit `defaultPinCode` for Buyer); Save button with success toast.

### S-07 — Shopping Cart (`/cart`)
- **Access:** Buyer only
- **Purpose:** Review items grouped by farmer, adjust quantities, resolve stock/price warnings, and proceed to checkout.
- **Key Components:** Farmer group cards (each showing farm name, locality, line items with thumbnail, current unit price in `₹`, whole-number qty `−`/`+` stepper, line subtotal in `₹`, Remove button, farmer order subtotal), **price-change & stock warning banners** when current price differs from `priceAtAdd` (showing old vs. new price with an **"Update / Confirm New Price"** action calling `PATCH /api/cart/items/:produceId`) or when stock/availability dropped, overall COD grand total in `₹`, "Clear Cart" button, **Proceed to Checkout** button (**blocked/disabled** if cart is empty or has unresolved price-change/stock warnings).
- **States:** Empty cart with "Browse Produce" CTA, loading, inline stock-limit feedback.

### S-08 — Checkout — COD (`/checkout`)
- **Access:** Buyer only
- **Purpose:** Confirm delivery address and place one or more Cash-on-Delivery orders.
- **Key Components:** Delivery address textarea (pre-filled from `defaultAddress`), **required 6-digit PIN code input** (`deliveryPinCode`, pre-filled from `defaultPinCode`), optional delivery notes, explicit **Cash on Delivery (COD)** notice box ("No online payment required — pay the farmer in cash upon delivery"), grouped preview showing *"This checkout will create N separate order(s)"* (one per farmer) with subtotals & grand total in `₹`, **Place COD Order(s)** button.
- **Post-Submit:** Clear confirmation panel showing each generated `orderNumber` (`FD-YYYYMMDD-XXXX`) with a link to `/orders` and `/orders/:id`.

### S-09 — Buyer Order History (`/orders`)
- **Access:** Buyer only
- **Purpose:** List all orders placed by the buyer with quick status visibility.
- **Key Components:** Status filter tabs/dropdown (`All`, `Pending`, `Accepted`, `Out for Delivery`, `Delivered`, `Rejected`, `Cancelled`), order summary cards (`orderNumber` as `FD-YYYYMMDD-XXXX`, farmer name, item count, COD total in `₹`, date formatted `DD/MM/YYYY` in `Asia/Kolkata`, status badge, "Rate Order" badge/link when `delivered && !isRated`), pagination or clean list.

### S-10 — Buyer Order Detail & Tracking (`/orders/:id`)
- **Access:** Buyer (must own the order)
- **Purpose:** Track order progress, review snapshots, cancel if still `pending`, or rate once `delivered`.
- **Key Components:**
  - Status badge + visual progress timeline (`Pending` → `Accepted` → `Out for Delivery` → `Delivered`), or branch notice for `Rejected` (displaying `rejectionReason`) / `Cancelled`.
  - Timestamps from `statusHistory` (displayed as `DD/MM/YYYY` in `Asia/Kolkata`).
  - Ordered items snapshot table (`produceName`, whole-number `quantity`, `unit`, `pricePerUnit` in `₹`, `lineTotal` in `₹`) + COD total in `₹`.
  - Delivery address, 6-digit `deliveryPinCode`, notes, and farmer contact card (`farmName`, `phone`, `locality`).
  - Actions: **Cancel Order** (`M-03`, only when `pending` — Sprint 5 `US-22`); **Rate Order** (`M-01`, only when `delivered && !isRated`); submitted rating card (when `isRated === true`).

### S-11 — Farmer My Listings Dashboard (`/farmer/listings`)
- **Access:** Farmer only
- **Purpose:** Manage all non-deleted listings owned by the farmer.
- **Key Components:** Header with **+ Add Produce Listing** button, summary counts (Total / Active / Out of Stock), responsive table/cards showing thumbnail, name, category, price + unit, `quantityAvailable`, `isAvailable` toggle switch, **Edit** button, **Delete** button (`M-03` confirmation).
- **States:** Empty state prompting farmer to create their first listing.

### S-12 — Create / Edit Produce Listing (`/farmer/listings/new` & `/farmer/listings/:id/edit`)
- **Access:** Farmer only (owner check on edit)
- **Purpose:** Create a new listing or update an existing listing.
- **Key Components:** `name`, `category` select, `pricePerUnit` (in `₹`), `unit` select (`kg`, `dozen`, `piece`, `bundle`, `litre`), `quantityAvailable` (whole numbers only), optional `harvestDate` picker (displayed `DD/MM/YYYY`), optional `locality` (defaults from profile), `description`, `isAvailable` toggle, image upload widget (`POST /api/uploads/image` — `US-09`) with preview and optional direct `imageUrl` input, Save / Cancel buttons.

### S-13 — Farmer Incoming Orders (`/farmer/orders`)
- **Access:** Farmer only
- **Purpose:** Review and prioritize orders received from buyers.
- **Key Components:** Status filter tabs (`All`, `Pending`, `Accepted`, `Out for Delivery`, `Delivered`, `Rejected`, `Cancelled`) with subtle count highlight on `Pending`, order cards showing `orderNumber` (`FD-YYYYMMDD-XXXX`), buyer name, delivery locality + 6-digit PIN code, item count, COD total in `₹`, date (`DD/MM/YYYY`, `Asia/Kolkata`), status badge, clicking opens **S-14**.

### S-14 — Farmer Order Detail (`/farmer/orders/:id`)
- **Access:** Farmer (must own the order)
- **Purpose:** Inspect order details, accept/reject pending requests, and progress accepted orders through delivery.
- **Key Components:** Order header (`orderNumber` as `FD-YYYYMMDD-XXXX`, status badge, timestamps in `DD/MM/YYYY`, `Asia/Kolkata`), buyer details (`name`, `phone`, `deliveryAddress`, 6-digit `deliveryPinCode`, `notes`), ordered items snapshot table + COD total to collect in `₹`, status history timeline.
- **Status-Driven Actions:**
  - `pending`: **Accept Order** button and **Reject Order** button (opens `M-02` optional `rejectionReason` modal).
  - `accepted`: **Mark Out for Delivery** button.
  - `out_for_delivery`: **Mark Delivered (COD Collected)** button.
  - `delivered` / `rejected` / `cancelled`: Read-only final state (shows `rejectionReason` if rejected; shows buyer rating summary if `isRated`).

### S-15 — Unauthorized (`/unauthorized`) & Not Found (`*`)
- **Access:** Public
- **Purpose:** Clear recovery screens when navigating to an invalid URL or role-restricted page, with a button returning to the user's home screen (`/` or `/farmer/listings`).

---

## Assumptions
1. No admin dashboard or moderation screen is included in the MVP.
2. Mobile responsiveness targets ~375px+ phones using clean CSS flexbox/grid (no separate native mobile app).
3. Redirecting guests who click "Add to Cart" to `/login` keeps cart persistence simple (server-backed MongoDB cart only — no complex guest-cart merge needed).
4. Order pages display a clear note reminding both roles that **payment is Cash on Delivery (COD) only** in **₹ (INR)**.
5. All dates displayed in the UI use **`DD/MM/YYYY`** formatted in **`Asia/Kolkata`** timezone. All copy is in **English only**.
