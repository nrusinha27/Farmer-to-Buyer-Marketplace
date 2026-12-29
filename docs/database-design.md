# Database Design — Farmer-to-Buyer Marketplace (MongoDB)

**Database:** MongoDB (via Mongoose ODM)  
**Target Market & Locale:** India — currency `₹` (INR), timezone `Asia/Kolkata` (dates stored in UTC and displayed as `DD/MM/YYYY`)  
**Collections (5):** `users`, `produce`, `carts`, `orders`, `ratings`  
**Payment Model:** Cash on Delivery (COD) only — no `payments` or `transactions` collection needed.

---

## Design Decisions

1. **Snapshot order items inside `orders`:** Each order embeds an array of `items` storing `produceName`, `unit`, `pricePerUnit`, `quantity`, and `lineTotal` at checkout time. If a farmer later changes a listing's price or soft-deletes it, historical orders stay accurate.
2. **One order per farmer per checkout:** Multi-farmer carts are split into separate `Order` documents during checkout so each farmer independently accepts, rejects, and updates status.
3. **One persistent cart per buyer (`carts`):** Unique index on `buyerId` keeps cart logic simple and survives reloads/re-logins.
4. **One rating per delivered order (`ratings`):** Unique index on `orderId` prevents duplicate reviews and ensures only verified buyers of completed orders can rate.
5. **Denormalized rating summary on `users`:** Storing `averageRating` and `ratingCount` on the farmer's `User` document makes catalog cards and sorting by rating fast without running heavy aggregations on every request.
6. **Soft-delete for produce:** `isDeleted: true` preserves referential integrity with past orders and avoids broken history views.

---

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ PRODUCE : "lists (as farmer)"
    USERS ||--o| CARTS : "owns (as buyer)"
    USERS ||--o{ ORDERS : "places (as buyer)"
    USERS ||--o{ ORDERS : "receives (as farmer)"
    USERS ||--o{ RATINGS : "gives (as buyer)"
    USERS ||--o{ RATINGS : "receives (as farmer)"
    PRODUCE ||--o{ CARTS : "referenced in items"
    PRODUCE ||--o{ ORDERS : "snapshotted in items"
    ORDERS ||--o| RATINGS : "rated once (when delivered)"

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string role "farmer | buyer"
        string phone
        string locality
        string farmName "farmer optional"
        string bio "farmer optional"
        string defaultAddress "buyer optional"
        string defaultPinCode "buyer optional, 6 digits"
        number averageRating "farmer, default 0"
        number ratingCount "farmer, default 0"
        date createdAt
        date updatedAt
    }

    PRODUCE {
        ObjectId _id PK
        ObjectId farmerId FK "-> users._id"
        string name
        string description
        string category
        number pricePerUnit
        string unit
        number quantityAvailable
        string imageUrl
        date harvestDate
        string locality
        boolean isAvailable
        boolean isDeleted
        date createdAt
        date updatedAt
    }

    CARTS {
        ObjectId _id PK
        ObjectId buyerId FK,UK "-> users._id"
        array items "produceId, quantity, priceAtAdd"
        boolean checkingOut "checkout lock, default false"
        date checkoutLockAt "nullable, 30s stale timeout"
        date updatedAt
    }

    ORDERS {
        ObjectId _id PK
        string orderNumber UK "FD-YYYYMMDD-XXXX"
        ObjectId buyerId FK "-> users._id"
        ObjectId farmerId FK "-> users._id"
        array items "snapshots"
        number totalAmount
        string paymentMethod "COD"
        string deliveryAddress
        string deliveryPinCode "6 digits"
        string notes
        string status
        string rejectionReason
        boolean stockRestored
        boolean isRated
        array statusHistory
        date createdAt
        date updatedAt
    }

    RATINGS {
        ObjectId _id PK
        ObjectId orderId FK,UK "-> orders._id"
        ObjectId buyerId FK "-> users._id"
        ObjectId farmerId FK "-> users._id"
        number score "1..5 integer"
        string comment
        date createdAt
    }
```

---

## Enum Constants

| Enum Name | Allowed Values |
|---|---|
| `role` | `farmer`, `buyer` |
| `category` | `vegetables`, `fruits`, `grains`, `dairy`, `herbs`, `other` |
| `unit` | `kg`, `dozen`, `piece`, `bundle`, `litre` |
| `order.status` | `pending`, `accepted`, `out_for_delivery`, `delivered`, `rejected`, `cancelled` |
| `paymentMethod` | `COD` (constant for MVP) |

---

## Collection Specifications

### 1. `users`
Stores both `farmer` and `buyer` accounts. Sensitive fields (`passwordHash`) must be excluded in API responses (`select: false` in Mongoose).

| Field | Type | Required | Default | Constraints / Notes |
|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | — | Primary key |
| `name` | `String` | Yes | — | Trimmed, 2–80 chars |
| `email` | `String` | Yes | — | Unique, lowercased, trimmed, valid email format |
| `passwordHash` | `String` | Yes | — | `bcrypt` hash (cost 10); never exposed in API |
| `role` | `String` | Yes | — | Enum: `farmer` \| `buyer`; immutable after signup |
| `phone` | `String` | Yes | — | 10-digit Indian mobile number matching `/^[6-9]\d{9}$/` (for COD delivery coordination) |
| `locality` | `String` | Yes | — | City/area name, trimmed (e.g., `"Pune - Wakad"`) |
| `farmName` | `String` | No | `""` | Farmer only; max 100 chars (display fallback to `name`) |
| `bio` | `String` | No | `""` | Farmer only; max 500 chars |
| `defaultAddress` | `String` | No | `""` | Buyer only; max 300 chars; pre-fills checkout |
| `defaultPinCode` | `String` | No | `""` | Buyer only; if provided, must match 6-digit Indian PIN `/^\d{6}$/`; pre-fills checkout |
| `averageRating` | `Number` | No | `0` | Farmer only; 0–5, rounded to 1 decimal |
| `ratingCount` | `Number` | No | `0` | Farmer only; integer ≥ 0 |
| `createdAt` | `Date` | Auto | `now` | Mongoose `timestamps: true` |
| `updatedAt` | `Date` | Auto | `now` | Mongoose `timestamps: true` |

**Indexes:**
- `{ email: 1 }` — unique
- `{ role: 1, locality: 1 }` — speeds up local farmer queries

**Sample Document (Farmer):**
```json
{
  "_id": "67601a2b3c4d5e6f708192a1",
  "name": "Ramesh Patil",
  "email": "ramesh@farmdirect.local",
  "passwordHash": "$2b$10$...",
  "role": "farmer",
  "phone": "9876543210",
  "locality": "Pune - Hinjewadi",
  "farmName": "Patil Family Farm",
  "bio": "Fresh seasonal vegetables harvested daily.",
  "averageRating": 4.6,
  "ratingCount": 12,
  "createdAt": "2026-12-29T08:00:00.000Z",
  "updatedAt": "2026-12-29T08:00:00.000Z"
}
```

---

### 2. `produce`
Stores all produce listings created by farmers.

| Field | Type | Required | Default | Constraints / Notes |
|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | — | Primary key |
| `farmerId` | `ObjectId` | Yes | — | Ref: `users._id` (must have `role: "farmer"`) |
| `name` | `String` | Yes | — | Trimmed, 2–100 chars |
| `description` | `String` | No | `""` | Trimmed, max 1000 chars |
| `category` | `String` | Yes | — | Enum: `vegetables`, `fruits`, `grains`, `dairy`, `herbs`, `other` |
| `pricePerUnit` | `Number` | Yes | — | In `₹` (INR); must be `> 0` |
| `unit` | `String` | Yes | — | Enum: `kg`, `dozen`, `piece`, `bundle`, `litre` |
| `quantityAvailable` | `Number` | Yes | — | Whole number (integer) `>= 0` |
| `imageUrl` | `String` | No | `""` | Uploaded `/uploads/...` path or valid URL; empty falls back to category placeholder in UI |
| `harvestDate` | `Date` | No | `null` | Optional date indicating freshness (stored UTC, displayed `DD/MM/YYYY` in `Asia/Kolkata`) |
| `locality` | `String` | Yes | — | Defaults to farmer's `locality` on create; enables fast filtering |
| `isAvailable` | `Boolean` | Yes | `true` | Farmer can pause/unpause listing |
| `isDeleted` | `Boolean` | Yes | `false` | Soft-delete flag |
| `createdAt` | `Date` | Auto | `now` | Mongoose `timestamps: true` |
| `updatedAt` | `Date` | Auto | `now` | Mongoose `timestamps: true` |

**Indexes:**
- `{ isDeleted: 1, isAvailable: 1, category: 1, pricePerUnit: 1 }` — catalog browse & filter queries
- `{ farmerId: 1, isDeleted: 1 }` — farmer own dashboard & public profile
- `{ locality: 1, isDeleted: 1, isAvailable: 1 }` — locality filter

> [!NOTE]
> **Keyword Search Strategy:** Keyword search (`US-12`) uses a **case-insensitive, escaped regex** across `name`, `description`, and `category` (no MongoDB text index is created). This handles partial word matches consistently across all three fields for student-scale datasets.

**Sample Document:**
```json
{
  "_id": "67601b2b3c4d5e6f708192b2",
  "farmerId": "67601a2b3c4d5e6f708192a1",
  "name": "Fresh Red Tomatoes",
  "description": "Firm, vine-ripened tomatoes picked this morning.",
  "category": "vegetables",
  "pricePerUnit": 40,
  "unit": "kg",
  "quantityAvailable": 25,
  "imageUrl": "/uploads/tomatoes-1735460000.jpg",
  "harvestDate": "2026-12-29T00:00:00.000Z",
  "locality": "Pune - Hinjewadi",
  "isAvailable": true,
  "isDeleted": false,
  "createdAt": "2026-12-29T08:15:00.000Z",
  "updatedAt": "2026-12-29T08:15:00.000Z"
}
```

---

### 3. `carts`
Stores each buyer's active shopping cart. One document per buyer.

| Field | Type | Required | Default | Constraints / Notes |
|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | — | Primary key |
| `buyerId` | `ObjectId` | Yes | — | Unique, Ref: `users._id` |
| `items` | `Array<Subdoc>` | Yes | `[]` | Array of cart items below |
| `items[].produceId` | `ObjectId` | Yes | — | Ref: `produce._id` |
| `items[].quantity` | `Number` | Yes | — | Whole number (integer) `>= 1`, validated against `produce.quantityAvailable` |
| `items[].priceAtAdd` | `Number` | Yes | — | `> 0`; snapshot of `produce.pricePerUnit` (in `₹`) when added/confirmed. If current price differs, checkout is blocked until updated. |
| `items[].addedAt` | `Date` | Yes | `now` | Timestamp when added |
| `checkingOut` | `Boolean` | No | `false` | Lightweight lock acquired during `POST /api/orders/checkout` to prevent simultaneous duplicate orders on standalone MongoDB |
| `checkoutLockAt` | `Date` | No | `null` | Timestamp when `checkingOut` was set; locks older than 30 seconds are treated as stale and can be reclaimed |
| `updatedAt` | `Date` | Auto | `now` | Mongoose `timestamps: { createdAt: false, updatedAt: true }` |

**Indexes:**
- `{ buyerId: 1 }` — unique

**Note:** Live `pricePerUnit`, stock, farmer details, and availability are **populated dynamically** on `GET /api/cart` and compared against `priceAtAdd`. If a listing's current price differs from `priceAtAdd`, the item is flagged with a price-change warning and checkout is blocked until the buyer calls `PATCH /api/cart/items/:produceId` (which updates `priceAtAdd` to the current price).

**Sample Document:**
```json
{
  "_id": "67601c2b3c4d5e6f708192c3",
  "buyerId": "67601a993c4d5e6f708192f9",
  "items": [
    {
      "produceId": "67601b2b3c4d5e6f708192b2",
      "quantity": 3,
      "priceAtAdd": 40,
      "addedAt": "2026-12-29T09:00:00.000Z"
    }
  ],
  "checkingOut": false,
  "checkoutLockAt": null,
  "updatedAt": "2026-12-29T09:00:00.000Z"
}
```

---

### 4. `orders`
Represents a single **Cash-on-Delivery** order between **one buyer and one farmer**.

| Field | Type | Required | Default | Constraints / Notes |
|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | — | Primary key |
| `orderNumber` | `String` | Yes | — | Unique human-readable ID in format `FD-YYYYMMDD-XXXX` (`YYYYMMDD` in `Asia/Kolkata`, `XXXX` = 4 uppercase alphanumeric chars, e.g., `FD-20261229-A8C2`) |
| `buyerId` | `ObjectId` | Yes | — | Ref: `users._id` |
| `farmerId` | `ObjectId` | Yes | — | Ref: `users._id` |
| `items` | `Array<Subdoc>` | Yes | — | At least 1 item snapshot |
| `items[].produceId` | `ObjectId` | Yes | — | Ref: `produce._id` (for stock restore & links) |
| `items[].produceName` | `String` | Yes | — | Snapshot of listing `name` at checkout |
| `items[].unit` | `String` | Yes | — | Snapshot of listing `unit` |
| `items[].pricePerUnit` | `Number` | Yes | — | Snapshot of price at checkout in `₹` (`> 0`) |
| `items[].quantity` | `Number` | Yes | — | Whole number (integer) `>= 1` |
| `items[].lineTotal` | `Number` | Yes | — | `pricePerUnit * quantity` in `₹` (computed server-side) |
| `totalAmount` | `Number` | Yes | — | Sum of `lineTotal` in `₹` (computed server-side) |
| `paymentMethod` | `String` | Yes | `"COD"` | Enum: `["COD"]` only |
| `deliveryAddress` | `String` | Yes | — | Street/flat/area text, trimmed, 5–300 chars |
| `deliveryPinCode` | `String` | Yes | — | Required 6-digit Indian PIN code matching `/^\d{6}$/` |
| `notes` | `String` | No | `""` | Optional buyer delivery note, max 300 chars |
| `status` | `String` | Yes | `"pending"` | Enum: `pending`, `accepted`, `out_for_delivery`, `delivered`, `rejected`, `cancelled` |
| `rejectionReason` | `String` | No | `""` | Optional note set when farmer rejects (max 300 chars) |
| `stockRestored` | `Boolean` | Yes | `false` | Guard flag ensuring stock is restored at most once on reject/cancel |
| `isRated` | `Boolean` | Yes | `false` | Set `true` once buyer submits rating |
| `statusHistory` | `Array<Subdoc>` | Yes | `[{ pending }]` | Audit trail of status transitions |
| `statusHistory[].status` | `String` | Yes | — | Status enum value |
| `statusHistory[].updatedAt` | `Date` | Yes | `now` | Timestamp of transition |
| `statusHistory[].updatedBy` | `ObjectId` | Yes | — | Ref: `users._id` |
| `createdAt` | `Date` | Auto | `now` | Mongoose `timestamps: true` |
| `updatedAt` | `Date` | Auto | `now` | Mongoose `timestamps: true` |

**Indexes:**
- `{ orderNumber: 1 }` — unique
- `{ buyerId: 1, createdAt: -1 }` — buyer order history
- `{ farmerId: 1, status: 1, createdAt: -1 }` — farmer incoming orders & status filter

**Sample Document:**
```json
{
  "_id": "67601d2b3c4d5e6f708192d4",
  "orderNumber": "FD-20261229-A8C2",
  "buyerId": "67601a993c4d5e6f708192f9",
  "farmerId": "67601a2b3c4d5e6f708192a1",
  "items": [
    {
      "produceId": "67601b2b3c4d5e6f708192b2",
      "produceName": "Fresh Red Tomatoes",
      "unit": "kg",
      "pricePerUnit": 40,
      "quantity": 3,
      "lineTotal": 120
    }
  ],
  "totalAmount": 120,
  "paymentMethod": "COD",
  "deliveryAddress": "Flat 402, Green Park Residency, Wakad, Pune",
  "deliveryPinCode": "411057",
  "notes": "Please call 10 mins before delivery.",
  "status": "accepted",
  "rejectionReason": "",
  "stockRestored": false,
  "isRated": false,
  "statusHistory": [
    { "status": "pending", "updatedAt": "2026-12-29T09:10:00.000Z", "updatedBy": "67601a993c4d5e6f708192f9" },
    { "status": "accepted", "updatedAt": "2026-12-29T09:40:00.000Z", "updatedBy": "67601a2b3c4d5e6f708192a1" }
  ],
  "createdAt": "2026-12-29T09:10:00.000Z",
  "updatedAt": "2026-12-29T09:40:00.000Z"
}
```

---

### 5. `ratings`
Stores buyer ratings & reviews submitted after an order is `delivered`.

| Field | Type | Required | Default | Constraints / Notes |
|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | — | Primary key |
| `orderId` | `ObjectId` | Yes | — | Unique, Ref: `orders._id` (enforces 1 rating per order) |
| `buyerId` | `ObjectId` | Yes | — | Ref: `users._id` |
| `farmerId` | `ObjectId` | Yes | — | Ref: `users._id` |
| `score` | `Number` | Yes | — | Integer `1` to `5` |
| `comment` | `String` | No | `""` | Trimmed, max 500 chars |
| `createdAt` | `Date` | Auto | `now` | Immutable after creation in MVP |

**Indexes:**
- `{ orderId: 1 }` — unique
- `{ farmerId: 1, createdAt: -1 }` — farmer public reviews list

**Sample Document:**
```json
{
  "_id": "67601e2b3c4d5e6f708192e5",
  "orderId": "67601d2b3c4d5e6f708192d4",
  "buyerId": "67601a993c4d5e6f708192f9",
  "farmerId": "67601a2b3c4d5e6f708192a1",
  "score": 5,
  "comment": "Very fresh tomatoes and arrived right on time!",
  "createdAt": "2026-12-29T17:30:00.000Z"
}
```

---

## Stock Integrity & Atomicity Notes

- **Stock reservation on checkout:** Acquire a lightweight lock on the cart (`checkingOut: true`, `checkoutLockAt: now`, with a 30-second stale timeout) to block simultaneous duplicate submits. Then use a conditional update per cart item:
  ```js
  Produce.findOneAndUpdate(
    { _id: item.produceId, isDeleted: false, isAvailable: true, pricePerUnit: item.priceAtAdd, quantityAvailable: { $gte: item.quantity } },
    { $inc: { quantityAvailable: -item.quantity } },
    { returnDocument: "after" }
  )
  ```
- **Failure rollback:** If any step fails (including order creation), delete any orders created during that request, restore any stock already decremented, keep the cart intact, and release `checkingOut` in `finally`.
- **Crash limitations on standalone MongoDB:** Local standalone `mongod` does **not** support multi-document transactions. While runtime errors are rolled back automatically, a hard process crash (`SIGKILL`/power loss) midway through checkout can still leave partial state:
  1. *Crash after stock decrement, before order creation:* stock remains reduced with no matching `Order`, while the cart still has the items.
  2. *Crash between creating orders for multiple farmers:* earlier farmer order(s) exist and stock is reduced, while later farmer order(s) are missing and the cart is still non-empty.
  3. *Crash after all orders are created, before clearing the cart:* all orders exist and stock is reserved, **but the cart is still populated** — buyers should check their orders before retrying after a network drop.
  4. *Stale lock:* `checkingOut: true` stays set until the 30-second `checkoutLockAt` timeout expires.
  > [!TIP]
  > In production on MongoDB Atlas / a replica set, wrapping reservation, order creation, and cart clearing inside a single multi-document transaction removes all four crash windows.
- **Stock restoration on reject / cancel (`US-20` & `US-22`):** Transition the order atomically with `{ _id: orderId, farmerId (or buyerId), status: "pending", stockRestored: false }` and set `stockRestored: true` **before** calling the shared `restoreOrderStock(order)` helper (`server/src/utils/orderStock.js`). This prevents double restoration on double-clicks or simultaneous requests.
  - **Paused & soft-deleted listings:** `restoreOrderStock` runs `Produce.updateOne({ _id: item.produceId }, { $inc: { quantityAvailable: item.quantity } })` with **no** filter on `isAvailable` or `isDeleted`, so stock is restored accurately without changing either flag.
  - **Failure & crash limitations on standalone MongoDB:**
    1. *Hard process crash between setting `stockRestored: true` and completing all `$inc` updates:* the order remains `rejected` (or `cancelled`) with `stockRestored: true`, while some or all items were **not** incremented back (under-restoration, never double-restoration).
    2. *Runtime DB error or missing `Produce` document for one item:* the helper logs the failure with `orderNumber`, `orderId`, `produceId`, and `quantity`, continues restoring the remaining items, and returns a warning. `stockRestored` stays `true` intentionally so a retry cannot double-restore items that already succeeded.
    3. *Recovery & production note:* under-restored quantities require manual reconciliation from server logs and `order.items`. In production on MongoDB Atlas / a replica set, wrapping the order status update and `$inc` restorations inside a single multi-document transaction removes this window.
- **Rating aggregation (`US-24`):** After inserting a new `Rating` (unique `orderId`), set `order.isRated = true` (rolling back by deleting the `Rating` if updating the order fails), then recompute `averageRating` (rounded to 1 decimal) and `ratingCount` for `farmerId` using MongoDB aggregation (`$avg`, `$sum`). Always recomputing from all persisted ratings prevents concurrent submissions from leaving wrong totals.
  - **Partial-failure / crash limitations on standalone MongoDB:**
    1. *Hard crash after saving `Rating`, before `order.isRated = true`:* the rating exists, `order.isRated` is still `false` (any retry hits the unique `orderId` index and returns `409`).
    2. *Runtime failure or hard crash after `order.isRated = true`, before updating `users`:* the rating is preserved and `isRated` is `true`, while `farmer.averageRating`/`ratingCount` stay temporarily stale until the next rating aggregation or manual refresh (runtime errors log `[rating-sync]` and return `201` with a `warning`).
    3. *Production note:* wrapping all three writes in a multi-document transaction on MongoDB Atlas / a replica set eliminates both windows.

---

## Assumptions
1. **India locale & currency:** All prices are stored as positive numbers in **INR (`₹`)**; no multi-currency or FX conversion is modeled. Timestamps are stored in UTC in MongoDB and formatted in **`Asia/Kolkata`** as **`DD/MM/YYYY`** in the UI (and `YYYYMMDD` in `orderNumber` `FD-YYYYMMDD-XXXX`).
2. **Whole-number quantities:** All produce, cart, and order quantities are whole numbers (integers). Units are `kg`, `dozen`, `piece`, `bundle`, and `litre`.
3. **Ratings are immutable** once submitted (no edit/delete rating workflow in MVP).
4. **Order totals** have no tax or delivery fee line items (total = sum of item `lineTotal` in `₹`, paid in cash on delivery).
5. **Image uploads** live on local disk (`/uploads`) during development; switching to Cloudinary later only changes what string is stored in `produce.imageUrl`.
6. **Cart price confirmation:** `priceAtAdd` snapshots the price when added to cart; any price change blocks checkout until the buyer confirms the updated price via `PATCH /api/cart/items/:produceId`.
