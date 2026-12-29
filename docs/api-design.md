# REST API Design — Farmer-to-Buyer Marketplace

**Base URL:** `/api` (e.g., `http://localhost:5000/api`)  
**Format:** JSON (`Content-Type: application/json`, except image upload `multipart/form-data`)  
**Target Market & Locale:** India — currency `₹` (INR), 10-digit mobile numbers (`/^[6-9]\d{9}$/`), 6-digit PIN codes (`/^\d{6}$/`), timezone `Asia/Kolkata`, UI dates `DD/MM/YYYY`  
**Authentication:** Bearer JWT in `Authorization: Bearer <token>` header  
**Payment Model:** Cash on Delivery (`COD`) only

---

## Access Role Key

| Role Label | Meaning |
|---|---|
| **Public** | Accessible without authentication (also accessible to logged-in users). |
| **Any Auth** | Requires valid JWT (`farmer` or `buyer`). |
| **Buyer** | Requires valid JWT with `role === "buyer"`. |
| **Farmer** | Requires valid JWT with `role === "farmer"`. |
| **Owner** | Additional server-side check confirming the user owns the target resource (e.g., `listing.farmerId === req.user.id` or `order.buyerId === req.user.id`). |

---

## Standard Conventions

### Pagination Query & Response Format
List endpoints accept `?page=1&limit=12` (server clamps `limit` to max `50`).
```json
{
  "data": [],
  "pagination": {
    "total": 42,
    "page": 1,
    "limit": 12,
    "totalPages": 4
  }
}
```

### Standard Error Response Format
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "quantityAvailable cannot be negative",
    "details": []
  }
}
```

### HTTP Status Codes Used
| Code | Meaning |
|---|---|
| `200 OK` | Request succeeded |
| `201 Created` | Resource created successfully |
| `400 Bad Request` | Invalid input, malformed ObjectId, bad file type/size, or invalid query range |
| `401 Unauthorized` | Missing, malformed, or expired JWT / invalid login credentials |
| `403 Forbidden` | Authenticated, but wrong role or not resource owner |
| `404 Not Found` | Resource does not exist (or soft-deleted) |
| `409 Conflict` | Duplicate email, insufficient stock, invalid order status transition, or duplicate rating |
| `500 Internal Server Error` | Unexpected server error (stack trace hidden outside dev mode) |

---

## Endpoint Summary Table

| Group | Method | Endpoint | Allowed Role(s) | Story |
|---|---|---|---|---|
| System | `GET` | `/api/health` | Public | EN-01 |
| Auth | `POST` | `/api/auth/register` | Public | US-01 |
| Auth | `POST` | `/api/auth/login` | Public | US-02 |
| Auth | `GET` | `/api/auth/me` | Any Auth | US-03 |
| Users | `GET` | `/api/users/me` | Any Auth | US-04 |
| Users | `PATCH` | `/api/users/me` | Any Auth | US-04 |
| Users | `GET` | `/api/farmers/:id` | Public | US-15 |
| Produce | `GET` | `/api/produce` | Public | US-10, US-12, US-13, US-14 |
| Produce | `GET` | `/api/produce/mine` | Farmer | US-06 |
| Produce | `GET` | `/api/produce/:id` | Public | US-11 |
| Produce | `POST` | `/api/produce` | Farmer | US-05 |
| Produce | `PATCH` | `/api/produce/:id` | Farmer (Owner) | US-07, US-08 |
| Produce | `DELETE` | `/api/produce/:id` | Farmer (Owner) | US-08 |
| Uploads | `POST` | `/api/uploads/image` | Farmer | US-09 |
| Cart | `GET` | `/api/cart` | Buyer | US-16, US-17 |
| Cart | `POST` | `/api/cart/items` | Buyer | US-16 |
| Cart | `PATCH` | `/api/cart/items/:produceId` | Buyer | US-17 |
| Cart | `DELETE` | `/api/cart/items/:produceId` | Buyer | US-17 |
| Cart | `DELETE` | `/api/cart` | Buyer | US-17 |
| Orders | `POST` | `/api/orders/checkout` | Buyer | US-18a |
| Orders | `GET` | `/api/orders/my` | Buyer | US-21 |
| Orders | `GET` | `/api/orders/farmer` | Farmer | US-19 |
| Orders | `GET` | `/api/orders/:id` | Buyer or Farmer (Owner) | US-20, US-21, US-23 |
| Orders | `PATCH` | `/api/orders/:id/cancel` | Buyer (Owner) | US-22 |
| Orders | `PATCH` | `/api/orders/:id/accept` | Farmer (Owner) | US-20 |
| Orders | `PATCH` | `/api/orders/:id/reject` | Farmer (Owner) | US-20 |
| Orders | `PATCH` | `/api/orders/:id/status` | Farmer (Owner) | US-23 |
| Ratings | `POST` | `/api/ratings` | Buyer (Order Owner) | US-24 |
| Ratings | `GET` | `/api/farmers/:id/ratings` | Public | US-25, US-15 |

> [!IMPORTANT]
> **Express Route Ordering:** Register static routes **before** dynamic `:id` routes so they are not accidentally captured as IDs:
> - `GET /api/produce/mine` **before** `GET /api/produce/:id`
> - `GET /api/orders/my` and `GET /api/orders/farmer` **before** `GET /api/orders/:id`

---

## Detailed Endpoint Specifications

### 1. System

#### `GET /api/health`
- **Role:** Public
- **Response (`200`):** `{ "status": "ok", "db": "connected" }`

---

### 2. Authentication

#### `POST /api/auth/register`
- **Role:** Public
- **Request Body:**
  ```json
  {
    "name": "Ramesh Patil",
    "email": "ramesh@example.com",
    "password": "StrongPassword123",
    "role": "farmer",
    "phone": "9876543210",
    "locality": "Pune - Hinjewadi",
    "farmName": "Patil Family Farm",
    "defaultAddress": "",
    "defaultPinCode": ""
  }
  ```
- **Validation:** `role` must be `farmer` or `buyer`; `password` ≥ 8 chars; `phone` must match `/^[6-9]\d{9}$/` (10-digit Indian mobile); `defaultPinCode` if provided must match `/^\d{6}$/`; email unique (case-insensitive).
- **Response (`201`):** `{ "token": "<jwt>", "user": { ...safeUser } }`
- **Errors:** `400` validation error, `409` email already registered.

#### `POST /api/auth/login`
- **Role:** Public
- **Request Body:** `{ "email": "ramesh@example.com", "password": "StrongPassword123" }`
- **Response (`200`):** `{ "token": "<jwt>", "user": { ...safeUser } }`
- **Errors:** `400` missing fields, `401` invalid email or password (generic message).

#### `GET /api/auth/me`
- **Role:** Any Auth
- **Response (`200`):** `{ "user": { ...safeUser } }`
- **Errors:** `401` invalid/expired token.

---

### 3. Users & Farmer Profiles

#### `GET /api/users/me`
- **Role:** Any Auth
- **Response (`200`):** `{ "user": { ...safeUser } }`

#### `PATCH /api/users/me`
- **Role:** Any Auth
- **Request Body (all optional):**
  - Common: `name`, `phone` (`/^[6-9]\d{9}$/`), `locality`
  - Farmer only: `farmName`, `bio`
  - Buyer only: `defaultAddress`, `defaultPinCode` (`/^\d{6}$/` when non-empty)
  - *(Explicitly ignores/rejects `email`, `role`, `passwordHash`, `averageRating`, `ratingCount`.)*
- **Response (`200`):** `{ "user": { ...updatedSafeUser } }`

#### `GET /api/farmers/:id`
- **Role:** Public
- **Response (`200`):** Public profile fields only (**never** `email`, `phone`, or `passwordHash`):
  ```json
  {
    "farmer": {
      "_id": "...",
      "name": "Ramesh Patil",
      "farmName": "Patil Family Farm",
      "locality": "Pune - Hinjewadi",
      "bio": "Fresh seasonal vegetables harvested daily.",
      "averageRating": 4.6,
      "ratingCount": 12
    }
  }
  ```
- **Errors:** `400` invalid ObjectId, `404` farmer not found.

---

### 4. Produce Listings

#### `GET /api/produce`
- **Role:** Public
- **Query Params (all optional):**
  - `q` — keyword search using **case-insensitive, escaped regex** across `name`, `description`, and `category`
  - `category` — enum value (`vegetables`, `fruits`, `grains`, `dairy`, `herbs`, `other`)
  - `minPrice`, `maxPrice` — numeric in `₹` (`>= 0`, `minPrice <= maxPrice`)
  - `locality` — case-insensitive partial match
  - `farmerId` — filter listings by a specific farmer
  - `sort` — `newest` *(default)* | `price_asc` | `price_desc` | `rating_desc`
  - `page` *(default `1`)*, `limit` *(default `12`, max `50`)*
- **Behavior:** Returns only listings with `isDeleted: false`, `isAvailable: true`, `quantityAvailable > 0`, populated with public farmer summary (`name`, `farmName`, `locality`, `averageRating`, `ratingCount`).
- **Response (`200`):** Paginated list (`data`, `pagination`).
- **Errors:** `400` invalid `minPrice`/`maxPrice`/`category`/`sort`.

#### `GET /api/produce/mine`
- **Role:** Farmer
- **Behavior:** Returns all non-deleted listings (`isDeleted: false`) where `farmerId === req.user.id` (includes paused & out-of-stock listings).
- **Response (`200`):** `{ "data": [ ...listings ] }`

#### `GET /api/produce/:id`
- **Role:** Public
- **Behavior:** Returns full listing details + public farmer summary (`name`, `farmName`, `locality`, `averageRating`, `ratingCount`).
- **Errors:** `400` invalid ObjectId, `404` not found or soft-deleted (or unavailable if requested by non-owner).

#### `POST /api/produce`
- **Role:** Farmer
- **Request Body:**
  ```json
  {
    "name": "Fresh Red Tomatoes",
    "category": "vegetables",
    "pricePerUnit": 40,
    "unit": "kg",
    "quantityAvailable": 25,
    "harvestDate": "2026-12-29",
    "description": "Picked this morning.",
    "imageUrl": "",
    "locality": "Pune - Hinjewadi"
  }
  ```
- **Validation:** `pricePerUnit` > 0 (in `₹`); `unit` enum: `kg`, `dozen`, `piece`, `bundle`, `litre`; `quantityAvailable` whole number (integer) `>= 0`.
- **Note:** `farmerId` is taken from `req.user.id`. `locality` defaults to farmer's profile `locality` if omitted.
- **Response (`201`):** `{ "listing": { ...created } }`

#### `PATCH /api/produce/:id`
- **Role:** Farmer (Owner)
- **Request Body (all optional):** `name`, `category`, `pricePerUnit`, `unit`, `quantityAvailable`, `harvestDate`, `description`, `imageUrl`, `locality`, `isAvailable`.
- **Errors:** `403` not owner, `404` not found/deleted, `400` validation failure.
- **Response (`200`):** `{ "listing": { ...updated } }`

#### `DELETE /api/produce/:id`
- **Role:** Farmer (Owner)
- **Behavior:** Soft-deletes listing (`isDeleted: true`, `isAvailable: false`).
- **Errors:** `403` not owner, `404` not found.
- **Response (`200`):** `{ "message": "Listing deleted" }`

---

### 5. Image Upload

#### `POST /api/uploads/image`
- **Role:** Farmer
- **Content-Type:** `multipart/form-data` with field name `image`
- **Validation:** MIME type `image/jpeg`, `image/png`, or `image/webp`; max size **2 MB**; server generates safe UUID/timestamp filename.
- **Response (`201`):** `{ "imageUrl": "/uploads/1735460000-a1b2c3.jpg" }`
- **Errors:** `400` missing file, unsupported format, or file > 2 MB.

---

### 6. Shopping Cart

#### `GET /api/cart`
- **Role:** Buyer
- **Behavior:** Returns buyer's cart items populated with live produce fields (`name`, `pricePerUnit`, `unit`, `quantityAvailable`, `isAvailable`, `isDeleted`, `imageUrl`, farmer public info) plus stored `priceAtAdd`. For each item, compares live `pricePerUnit` with `priceAtAdd` and sets `priceChanged: true` / `warning: "PRICE_CHANGED"` when they differ (as well as stock/availability warnings). Includes grouped `groupsByFarmer` helper summary, `grandTotal` (in `₹`, calculated using live prices), `totalItems`, and `hasWarnings`.
- **Response (`200`):**
  ```json
  {
    "cart": {
      "items": [
        {
          "produceId": "...",
          "quantity": 3,
          "priceAtAdd": 40,
          "currentPrice": 45,
          "priceChanged": true,
          "warning": "PRICE_CHANGED"
        }
      ],
      "groupsByFarmer": [],
      "totalItems": 3,
      "grandTotal": 135,
      "hasWarnings": true
    }
  }
  ```

#### `POST /api/cart/items`
- **Role:** Buyer
- **Request Body:** `{ "produceId": "<id>", "quantity": 2 }`
- **Behavior:** Validates `quantity` is a whole number `>= 1`. If `produceId` is not yet in cart, inserts it with `priceAtAdd = produce.pricePerUnit`. If already in cart, increments `quantity` (keeping original `priceAtAdd` so any price change still triggers a warning until explicitly confirmed via `PATCH /api/cart/items/:produceId`). Validates listing exists, is active/non-deleted, and resulting `quantity <= quantityAvailable`.
- **Response (`200`):** Updated cart payload.
- **Errors:** `400` invalid quantity / non-integer / exceeds stock / unavailable, `404` produce not found.

#### `PATCH /api/cart/items/:produceId`
- **Role:** Buyer
- **Request Body:** `{ "quantity": 4 }`
- **Behavior:** Replaces item quantity (must be whole number `>= 1` and `<= quantityAvailable`) **and refreshes `priceAtAdd` to the current `produce.pricePerUnit`**, confirming any updated price and clearing `PRICE_CHANGED` warnings for that item.
- **Response (`200`):** Updated cart payload.
- **Errors:** `400` exceeds stock, non-integer, or `< 1`, `404` item not in cart.

#### `DELETE /api/cart/items/:produceId`
- **Role:** Buyer
- **Response (`200`):** Updated cart payload.

#### `DELETE /api/cart`
- **Role:** Buyer
- **Response (`200`):** `{ "message": "Cart cleared" }`

---

### 7. Orders (Cash on Delivery)

#### `POST /api/orders/checkout`
- **Role:** Buyer
- **Request Body:**
  ```json
  {
    "deliveryAddress": "Flat 402, Green Park Residency, Wakad, Pune",
    "deliveryPinCode": "411057",
    "notes": "Please call 10 mins before delivery."
  }
  ```
- **Validation:** `deliveryAddress` required (5–300 chars); `deliveryPinCode` required (6-digit Indian PIN code matching `/^\d{6}$/`).
- **Behavior:**
  1. Loads buyer's cart; rejects `400` if empty.
  2. Verifies all items are active/non-deleted and have sufficient stock.
  3. **Price-change guard:** Compares each item's `priceAtAdd` with live `produce.pricePerUnit`; if any item's price changed, **blocks checkout** and returns `409 Conflict` (`code: "PRICE_CHANGED"`) listing affected items so the buyer can update/confirm in cart.
  4. Atomically decrements `produce.quantityAvailable` using conditional `$gte` check (rolls back all decrements on failure and returns `409`).
  5. Groups items by `farmerId` and creates **one `Order` per farmer** with `orderNumber` in format **`FD-YYYYMMDD-XXXX`** (`YYYYMMDD` in `Asia/Kolkata`), `paymentMethod: "COD"`, `status: "pending"`, snapshotted prices/names in `₹`, and server-computed `totalAmount`.
  6. Clears the buyer's cart.
- **Response (`201`):** `{ "orders": [ ...createdOrders ] }`
- **Errors:** `400` empty cart / invalid address or PIN code, `409` price changed, insufficient stock, or item became unavailable.

#### `GET /api/orders/my`
- **Role:** Buyer
- **Query Params (optional):** `?status=pending&page=1&limit=12`
- **Behavior:** Lists orders where `buyerId === req.user.id`, newest first, with farmer summary (`name`, `farmName`, `locality`).
- **Response (`200`):** Paginated orders.

#### `GET /api/orders/farmer`
- **Role:** Farmer
- **Query Params (optional):** `?status=pending&page=1&limit=12`
- **Behavior:** Lists orders where `farmerId === req.user.id`, newest first, with buyer summary (`name`, `phone`, `deliveryAddress`).
- **Response (`200`):** Paginated orders.

#### `GET /api/orders/:id`
- **Role:** Buyer (owner) **or** Farmer (owner)
- **Behavior:** Returns full order details including `items`, `statusHistory`, `rejectionReason`, `isRated`, and counterparty contact info (`phone` shown only to the buyer/farmer of that specific order).
- **Errors:** `403` caller is neither the buyer nor the farmer on this order, `404` not found.

#### `PATCH /api/orders/:id/cancel`
- **Role:** Buyer (Owner)
- **Behavior:** Transitions `pending` → `cancelled`, sets `stockRestored: true`, and restores `quantityAvailable` once.
- **Errors:** `403` not owner, `404` not found, `409` order is not `pending`.
- **Response (`200`):** `{ "order": { ...updated } }`

#### `PATCH /api/orders/:id/accept`
- **Role:** Farmer (Owner)
- **Behavior:** Transitions `pending` → `accepted`, appends to `statusHistory`.
- **Errors:** `403` not owner, `404` not found, `409` order is not `pending`.
- **Response (`200`):** `{ "order": { ...updated } }`

#### `PATCH /api/orders/:id/reject`
- **Role:** Farmer (Owner)
- **Request Body (optional):** `{ "rejectionReason": "Today's morning harvest ran short." }`
- **Behavior:** Transitions `pending` → `rejected`, saves optional reason, sets `stockRestored: true`, and restores `quantityAvailable` once.
- **Errors:** `403` not owner, `404` not found, `409` order is not `pending`.
- **Response (`200`):** `{ "order": { ...updated } }`

#### `PATCH /api/orders/:id/status`
- **Role:** Farmer (Owner)
- **Request Body:** `{ "status": "out_for_delivery" }` or `{ "status": "delivered" }`
- **Allowed Transitions:**
  - `accepted` → `out_for_delivery`
  - `out_for_delivery` → `delivered`
- **Errors:** `400` invalid status value, `403` not owner, `404` not found, `409` disallowed transition.
- **Response (`200`):** `{ "order": { ...updated } }`

---

### Order Status Transition Matrix

| Current Status | Next Status | Endpoint | Allowed Role | Stock Side-Effect |
|---|---|---|---|---|
| *(Cart)* | `pending` | `POST /api/orders/checkout` | Buyer | Decrement stock atomically |
| `pending` | `accepted` | `PATCH /api/orders/:id/accept` | Farmer (Owner) | None (stays reserved) |
| `pending` | `rejected` | `PATCH /api/orders/:id/reject` | Farmer (Owner) | Restore stock (once) |
| `pending` | `cancelled` | `PATCH /api/orders/:id/cancel` | Buyer (Owner) | Restore stock (once) |
| `accepted` | `out_for_delivery` | `PATCH /api/orders/:id/status` | Farmer (Owner) | None |
| `out_for_delivery` | `delivered` | `PATCH /api/orders/:id/status` | Farmer (Owner) | None (enables rating) |

---

### 8. Ratings & Reviews

#### `POST /api/ratings`
- **Role:** Buyer (Order Owner)
- **Request Body:**
  ```json
  {
    "orderId": "67601d2b3c4d5e6f708192d4",
    "score": 5,
    "comment": "Very fresh tomatoes and arrived on time!"
  }
  ```
- **Validation:** `score` integer `1..5`; `comment` optional (max 500 chars); order must belong to caller, have `status === "delivered"`, and not already be rated.
- **Side-Effects:** Saves `Rating` doc (unique `orderId`), sets `order.isRated = true`, recalculates `farmer.averageRating` & `farmer.ratingCount`.
- **Response (`201`):** `{ "rating": { ...created }, "farmerRating": { "averageRating": 4.6, "ratingCount": 13 } }`
- **Errors:** `400` validation error, `403` not order's buyer, `404` order not found, `409` order not `delivered` or already rated.

#### `GET /api/farmers/:id/ratings`
- **Role:** Public
- **Query Params (optional):** `?page=1&limit=10`
- **Response (`200`):** Paginated reviews newest first, with `summary` (`averageRating`, `ratingCount`) and `buyerName` display name only (no email/phone).
  ```json
  {
    "summary": { "averageRating": 4.6, "ratingCount": 12 },
    "data": [
      {
        "_id": "...",
        "score": 5,
        "comment": "Very fresh tomatoes and arrived on time!",
        "buyerName": "Ananya",
        "createdAt": "2026-12-29T17:30:00.000Z"
      }
    ],
    "pagination": { "total": 12, "page": 1, "limit": 10, "totalPages": 2 }
  }
  ```

---

## Security & Student-Scope Notes
1. **No sensitive leaks:** Never return `passwordHash` anywhere; never expose `email` or `phone` on public endpoints (`GET /api/farmers/:id`, `GET /api/produce`, `GET /api/farmers/:id/ratings`).
2. **Server-side pricing:** Checkout always recalculates `pricePerUnit`, `lineTotal`, and `totalAmount` from the database—never trusts client-submitted totals.
3. **JWT storage note:** For student-project simplicity, JWT may be stored in `localStorage` and attached via an Axios/fetch interceptor; production hardening would switch to `HttpOnly; Secure; SameSite` cookies.
4. **File upload safety:** Restrict file types, enforce 2 MB limit, rename uploaded files server-side, and disable script execution in `/uploads`.
5. **Basic hardening:** Use `helmet` and `cors` restricted to `CLIENT_URL`; sanitize query parameters when constructing regex searches (escape special regex characters).

---

## Assumptions
1. No refresh-token endpoint is needed in MVP (single JWT expiring in `7d` keeps auth simple for students).
2. Logout is handled client-side by discarding the JWT (no server token blacklist needed for MVP).
3. No webhook or payment callback endpoints exist because payment is Cash on Delivery only.
4. Phone numbers (validated as 10-digit Indian mobile numbers starting with `6–9`) are only shared between the buyer and farmer who are party to a specific order.
5. Dates in JSON payloads use ISO 8601 UTC timestamps; the React frontend formats display dates as `DD/MM/YYYY` in `Asia/Kolkata`, and the backend derives `YYYYMMDD` for `FD-YYYYMMDD-XXXX` order numbers in `Asia/Kolkata`.
