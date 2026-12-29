# FarmDirect — 5–7 Minute Team Demo Script

**Target Duration:** ~6 minutes (4 team members × ~1.5 min each)  
**Pre-Demo Setup (5 minutes before presenting):**
1. Ensure MongoDB is running, then run `cd server && npm run seed` (resets demo data cleanly without touching manual accounts).
2. Terminal 1: `cd server && npm run dev` (`http://localhost:5000`).
3. Terminal 2: `cd client && npm run dev` (`http://localhost:5173`).
4. Open **two browser windows** (normal + incognito) so you can stay logged in as **Buyer** and **Farmer** side-by-side without logging out repeatedly.
5. **Sample password for all demo accounts:** `DemoUser@123`.

---

## Member A — Introduction, Discovery & Farmer Profile (~1 min 30 sec)
**Window:** Normal browser (Guest — logged out)

1. **(15s) Opening:** Introduce **FarmDirect** — a direct Farmer-to-Buyer marketplace for India (`₹` INR, 10-digit Indian mobile, 6-digit PIN code, `DD/MM/YYYY` dates, **Cash on Delivery only**). Built with React, Express, and MongoDB over 5 Agile sprints.
2. **(30s) Browse, Search, Filter & Sort (`/`):**
   - Point out catalogue cards show `★ 5.0 (1)` (`Patil Family Farm`), `★ 4.0 (1)` (`Godavari Orchards`), and `New farmer` (`Mulshi Green Acres`).
   - Search `fresh`, filter by `vegetables` or locality `Pune`, switch **Sort by** to **Farmer Rating: High to Low**, and mention the note about price sorting across different units.
   - Click **Clear Filters** — show search and sort stay intact in the URL.
3. **(45s) Produce Detail & Public Farmer Profile (`/produce/:id` → `/farmers/:id`):**
   - Click a **farm name** (`Patil Family Farm`) directly from a card (mention non-nested links).
   - Highlight farm bio, active in-stock listings (paused `Organic Okra` and out-of-stock `Fresh Sweet Corn` are hidden), and buyer reviews showing **first name only** (no email, phone, or address exposed).

*Handoff:* "Now Member B will show the farmer listing and order management workflow."

---

## Member B — Farmer Dashboard & Image Upload (~1 min 30 sec)
**Window:** Incognito browser → Log in as `ramesh.demo@farmdirect.in` / `DemoUser@123`

1. **(30s) My Listings Dashboard (`/farmer/listings`):**
   - Point out summary counts (Total / Active & In Stock / Out of Stock), and the `Paused` (`Organic Okra`) and `Out of Stock` (`Fresh Sweet Corn`) badges.
   - Toggle **Pause / Activate** on a listing to show instant card & counter updates without reloading.
2. **(40s) Create Listing & Upload Image (`/farmer/listings/new`):**
   - Briefly show whole-number quantity validation, valid units (`kg`, `dozen`, `piece`, `bundle`, `litre` — no `g`), and the JPG/PNG/WebP upload input (2 MB max, server magic-byte check).
   - *(Optional)* Upload a small produce photo to show live preview, or cancel back to `/farmer/listings` to keep time tight.
3. **(20s) Incoming Orders (`/farmer/orders`):**
   - Show the status tabs with the highlighted **Pending** count badge.
   - Keep this tab open for Member D to accept/reject the order Member C places next.

*Handoff:* "Member C will now shop as a buyer across two farmers and place a COD order."

---

## Member C — Buyer Cart, Price Protection & COD Checkout (~1 min 30 sec)
**Window:** Normal browser → Log in as `ananya.demo@farmdirect.in` / `DemoUser@123`

1. **(30s) Multi-Farmer Add to Cart (`/produce/:id`):**
   - Add **Fresh Red Tomatoes** (from Ramesh Patil) and **Fresh Coriander** (from Meera Devi).
   - Point out the live navbar **Cart** badge incrementing.
2. **(30s) Grouped Cart & Price Guard (`/cart`):**
   - Show items grouped by farmer with per-farmer subtotals and overall `₹` COD grand total.
   - Mention how `priceAtAdd` works: if a farmer updates a listing price after it's added, checkout is blocked with `409` until the buyer explicitly clicks **Confirm New Price**.
3. **(30s) COD Checkout (`/checkout`):**
   - Show pre-filled delivery address & required 6-digit PIN code (`411057`), explicit **Cash on Delivery** notice, and *"This checkout will create 2 separate orders (one per farmer)."*
   - Click **Place 2 COD Orders** → show confirmation with both generated `FD-YYYYMMDD-XXXX` order numbers and reset cart badge.

*Handoff:* "Finally, Member D will walk through order fulfillment, cancellation, rating, and testing."

---

## Member D — Fulfillment, Rating & Quality Wrap-Up (~1 min 30 sec)
**Windows:** Switch between Farmer (Incognito) and Buyer (Normal)

1. **(30s) Farmer Accept & Delivery Progression (`/farmer/orders/:id`):**
   - As **Ramesh**, open the new **Pending** order placed by Ananya.
   - Click **Accept Order** → **Mark Out for Delivery** → **Mark Delivered (COD Collected)** (show the confirmation dialog reminding cash collection). Mention atomic status updates prevent double transitions (`409`).
2. **(20s) Reject / Cancel Stock Safety:**
   - Briefly mention (or open a pending order if time allows) that **Reject Order** (`M-02` optional reason) and buyer **Cancel Order** (`M-03` confirm) both transition atomically from `pending` and restore stock exactly once via a shared helper.
3. **(25s) Buyer Rating (`/orders/:id`):**
   - As **Ananya**, open **My Orders** → **Delivered** → the pre-seeded unrated order with **Meera Devi** (`Mulshi Green Acres`) or the newly delivered order.
   - Click **Rate Order** (`M-01`), pick **5 stars**, write a short comment, and submit → show **Your Rating** card persists on refresh and Meera's rating updates from `New farmer` to `★ 5.0 (1)`.
4. **(15s) Wrap-Up & Testing:**
   - Mention the automated suite (`node:test` + `supertest` against isolated `farmdirect_test`), `npm run build` excluding `/dev/health`, and standalone MongoDB limitations documented in `README.md`.

---

## Backup Plan (If Something Breaks Live)
- **Slow/lost database:** Restart MongoDB service and run `cd server && npm run seed`.
- **Accidental state change during rehearsal:** Re-run `npm run seed` right before the presentation.
- **No fresh pending order:** Use **Ananya** → **My Orders** → **Pending** (`FD-YYYYMMDD-XXXX` already seeded for Ramesh).
- **No unrated delivered order:** Re-run `npm run seed` (resets Ananya → Meera to delivered & unrated).
- **Image upload fails:** Paste a valid `http(s)` image URL or leave blank to show the category placeholder cleanly.
