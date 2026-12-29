# User Personas — Farmer-to-Buyer Marketplace

> [!WARNING]
> **Assumed Personas Disclaimer:** All four personas below are **assumed** personas created for Agile course planning (Sprint 0). They are **not based on real user interviews, surveys, or field studies**. Treat their goals, pain points, and behaviors as hypotheses to validate if your team conducts user feedback sessions during later sprints or usability testing.

**Project (working title):** FarmDirect — Farmer-to-Buyer Marketplace  
**Target Market:** India (INR `₹`, `Asia/Kolkata` timezone, `DD/MM/YYYY` dates, English only)  
**Payment Model:** Cash on Delivery (COD) only  
**Target Users:** Local smallholder/cooperative farmers (`farmer`) and direct buyers (`buyer`)

---

## Summary Table

| ID | Name | Role | Age / Context | Tech Comfort | Primary Goal | Key Stories |
|---|---|---|---|---|---|---|
| **P-F1** | Ramesh Patil | Farmer | 48, Smallholder vegetable farmer (peri-urban) | Basic smartphone user | Sell daily harvest directly without middlemen or complex apps | US-01, US-05, US-06, US-07, US-08, US-19, US-20, US-23 |
| **P-F2** | Meera Devi | Farmer | 34, Organic greens & dairy grower (rural edge) | Moderate smartphone user | Reach repeat local buyers and earn trust via ratings | US-04, US-05, US-09, US-15, US-20, US-23, US-25 |
| **P-B1** | Ananya Sharma | Buyer | 26, Working professional & home cook (urban) | High web/mobile comfort | Quickly find fresh produce at fair prices with safe COD checkout | US-01, US-10, US-11, US-12, US-13, US-16, US-17, US-18a/b, US-21, US-24 |
| **P-B2** | Vikram Nair | Buyer | 41, Small neighborhood café owner (urban) | Moderate web/mobile comfort | Source reliable local produce in medium batches from rated farmers | US-04, US-12, US-13, US-14, US-15, US-18a/b, US-21, US-22, US-24, US-25 |

---

## Farmer Personas (Assumed)

### P-F1 — Ramesh Patil *(Assumed)*

- **Role:** `farmer`
- **Background:** 48-year-old smallholder farmer growing seasonal vegetables (tomatoes, onions, okra, potatoes) on a 3-acre family plot about 15–20 km outside the city. Currently sells most produce through local wholesale intermediaries at low margins.
- **Device & Connectivity:** Entry-level Android smartphone on intermittent 4G; prefers large buttons, short forms, and simple English labels.
- **Tech Comfort:** Basic (uses WhatsApp, phone calls, and YouTube daily; rarely uses complex web dashboards).

**Goals**
- List available produce in under 2 minutes with price per unit (e.g., `kg`, `bundle`) and stock quantity.
- Clearly see new Cash-on-Delivery orders and decide to **Accept** or **Reject** based on actual harvest availability.
- Get paid in cash directly upon handing over the produce—no digital wallet setup or online fees.
- Temporarily mark an item unavailable when the day's stock runs out instead of deleting and re-entering it.

**Pain Points / Frustrations**
- Middlemen take a high commission and delay payment.
- Complicated apps with too many required fields, mandatory photo editing, or banking KYC steps.
- Losing track of verbal phone/WhatsApp orders and accidentally promising stock he does not have.

- **Payment & Delivery:** Buyers enter a street/area delivery address plus a required **6-digit Indian PIN code** and pay strictly in **₹ (INR)** via Cash on Delivery.
- **Representative Scenario**
> Every evening after harvest, Ramesh opens FarmDirect, updates his tomato stock from 10 kg to 30 kg, and adds fresh okra. The next morning he checks incoming orders, rejects one that exceeds his early-morning harvest with a short reason, accepts two others, and updates them to *Out for Delivery* and *Delivered* after collecting cash.

**Key Design Implications**
- Keep the listing creation form minimal (image upload optional with default category placeholder).
- Show clear, high-contrast **Accept** / **Reject** buttons on pending orders.
- Allow quick availability toggling (`isAvailable`) and stock edits directly from the farmer dashboard.

---

### P-F2 — Meera Devi *(Assumed)*

- **Role:** `farmer`
- **Background:** 34-year-old member of a small family/cooperative farm selling leafy greens, seasonal fruits, herbs, and fresh dairy. Manages sales alongside farm work and occasionally uses a shared laptop or mid-range phone.
- **Device & Connectivity:** Mid-range Android smartphone and occasional home browser; reliable 4G/Wi-Fi in the evening.
- **Tech Comfort:** Moderate (comfortable filling online forms, uploading photos, checking order lists).

**Goals**
- Showcase her farm name, locality, and harvest dates so buyers trust the freshness of her produce.
- Upload real photos of produce to stand out from generic listings.
- Build a strong **average rating** and short customer reviews to attract repeat buyers.
- Track orders through clear stages (`accepted` → `out_for_delivery` → `delivered`) without missing commitments.

**Pain Points / Frustrations**
- Hard to differentiate fresh, locally grown produce from mass-market goods.
- Buyers hesitate to buy from unfamiliar farmers when there is no visible track record or review history.
- Confusion when a buyer cancels or when an order contains mixed items from multiple farms.

- **Payment & Delivery:** Buyers enter a street/area delivery address plus a required **6-digit Indian PIN code** and pay strictly in **₹ (INR)** via Cash on Delivery.
- **Representative Scenario**
> Meera adds fresh spinach harvested that morning with a real photo and sets her farm profile locality. After completing several timely deliveries, buyers rate her orders 5 stars, which appear on her public profile and produce listings—bringing her repeat weekend orders.

**Key Design Implications**
- Include optional `harvestDate`, `description`, and image upload (with size/type validation).
- Provide a public Farmer Profile page showing farm info, average rating, reviews, and active listings.
- Split multi-farmer carts into separate orders per farmer so Meera only manages her own items and status updates.

---

## Buyer Personas (Assumed)

### P-B1 — Ananya Sharma *(Assumed)*

- **Role:** `buyer`
- **Background:** 26-year-old software/office professional living in an apartment and cooking at home 4–5 times a week. Wants fresher produce than supermarket shelves and likes supporting local farmers directly.
- **Device & Connectivity:** Modern smartphone and laptop with reliable broadband/5G.
- **Tech Comfort:** High (regularly uses e-commerce carts, filters, ratings, and order tracking UIs).

**Goals**
- Search produce quickly by name (e.g., "tomato", "spinach") and filter by category, price range, or locality.
- Add produce from more than one farmer into a single cart and complete checkout in a few steps.
- Pay strictly via **Cash on Delivery** after seeing the produce at her doorstep.
- Track whether each farmer accepted her order, when it is out for delivery, and leave a rating afterward.

**Pain Points / Frustrations**
- Worries about paying online upfront for perishable items that might be out of stock or poor quality.
- Unclear stock limits causing checkout errors after adding items to the cart.
- Not knowing whether a farmer actually saw or confirmed an order.

- **Payment & Delivery:** Buyers enter a street/area delivery address plus a required **6-digit Indian PIN code** and pay strictly in **₹ (INR)** via Cash on Delivery.
- **Representative Scenario**
> On Saturday morning, Ananya searches for organic vegetables, filters to her locality, and adds tomatoes from Ramesh and spinach from Meera to her cart. At checkout she sees two clearly grouped COD orders (one per farmer), confirms her delivery address, and places the order. Once delivered and paid in cash, she rates each order.

**Key Design Implications**
- Group cart items visually by farmer and clearly explain that checkout creates one COD order per farmer.
- Enforce available-stock validation in the cart and at checkout.
- Provide a clear step-by-step order status timeline (`pending` → `accepted` → `out_for_delivery` → `delivered`) and an easy rating prompt after delivery.

---

### P-B2 — Vikram Nair *(Assumed)*

- **Role:** `buyer`
- **Background:** 41-year-old owner of a small neighborhood café/juice bar ordering fresh fruits, herbs, onions, and dairy twice a week directly from local suppliers to cut costs and keep menus fresh.
- **Device & Connectivity:** Laptop at the café counter and Android phone while commuting.
- **Tech Comfort:** Moderate (familiar with web spreadsheets, online ordering portals, and basic filtering).

**Goals**
- Quickly spot reliable, highly rated farmers with enough available stock for medium-sized orders (e.g., 5–15 kg).
- Compare prices per unit cleanly across listings (`pricePerUnit` + `unit`).
- Cancel a `pending` order if café menu plans change before the farmer accepts it.
- Keep a clear order history so he can review past quantities, prices, and farmer reliability.

**Pain Points / Frustrations**
- Running out of key ingredients because a supplier didn't disclose low stock or didn't accept promptly.
- No centralized history of past orders, unit prices, or which farmer delivered reliably.
- Having to negotiate repeatedly over phone calls just to place a repeat-style order.

- **Payment & Delivery:** Buyers enter a street/area delivery address plus a required **6-digit Indian PIN code** and pay strictly in **₹ (INR)** via Cash on Delivery.
- **Representative Scenario**
> Vikram logs in on his laptop, searches "lemon" and "mint", compares farmer ratings and available stock quantities, and places a COD order for 5 kg of lemons. Later he notices a change in his café schedule while the order is still `pending`, cancels it with one click, and reorders a smaller quantity from the farmer's profile.

**Key Design Implications**
- Show `quantityAvailable`, `unit`, `pricePerUnit`, and farmer rating clearly on catalog cards and detail pages.
- Provide a **Cancel Order** option for buyers while status is `pending` (automatically restoring stock).
- Display historical unit-price snapshots inside Order History so past totals stay accurate even if farmers later edit listing prices.

---

## Assumptions

- **Single role per account:** Each user registers as either `farmer` or `buyer`. A farmer who also wants to buy registers a separate account with a different email.
2. **Assumed interviews not yet done:** These personas reflect typical student-project assumptions about local produce marketplaces; real-world nuances (regional languages, voice input, credit/pay-later arrangements, farm pickup vs. delivery) are out of MVP scope.
3. **Target market — India, English-only UI:** Built for India using **₹ (INR)** currency, 10-digit Indian mobile numbers starting with `6–9`, required **6-digit PIN codes** for delivery addresses, dates displayed as **`DD/MM/YYYY`**, and timezone **`Asia/Kolkata`**. The MVP UI stays in simple, plain English.
4. **Delivery coordination is offline/simple:** Farmers handle their own local delivery or handoff using the buyer's submitted delivery address, 6-digit PIN code, and phone/note; no third-party logistics or live GPS tracking is modeled.
5. **COD only:** No persona requires online payment, digital wallets, or refund workflows.
6. **Whole-number produce quantities:** Buyers and farmers work with whole-number units (`kg`, `dozen`, `piece`, `bundle`, `litre`).
