# KICKFLIP® — Run Loud

A five-screen sneaker shopping flow built for the **Quickeee Software Development
Intern engineering assignment**: product listing → bag → coupons → checkout →
payment success. Everything is mocked — no backend, no real payment gateway,
no real card details collected or stored.

**Live:** https://kmsasikumar.github.io/quickeee-shopping-flow/

## Run it

No build step and no dependencies. Any static server works:

```bash
git clone https://github.com/KmSasikumar/quickeee-shopping-flow.git
cd quickeee-shopping-flow
python3 -m http.server 8000
# open http://localhost:8000
```

Run the unit tests (Node 18+):

```bash
node --test tests/logic.test.js
```

## Stack choice

Plain HTML, CSS and vanilla JavaScript with ES modules — deliberately.
The assignment is about the last five screens before "order placed", and a
framework would have hidden exactly the things being reviewed: state sync,
totals, validation and edge cases. With zero dependencies the whole flow is
auditable in four files, deploys anywhere static, and loads instantly.

```
index.html        shell: header, step nav, size sheet, toast, footer
css/styles.css    design system (cream/ink/orange/lime, neo-brutalist cards)
js/data.js        catalogue (14 sneakers), coupons, addresses, banks
js/logic.js       pure money/coupon/validation logic — no DOM, unit-tested
js/app.js         store + persistence + the five screens + router
tests/            node:test coverage for totals, coupons, UPI/card validation
screenshots/      all five screens, desktop + mobile
demo.webm         1-minute screen recording of the full flow
```

## What's implemented

**01 Listing** — 14 products with image, brand, name, price, struck MRP and
discount %; search; category filter; sort by price (both ways) and discount;
wishlist hearts + wishlist view; size-picker sheet (with sold-out sizes);
live bag count in the header; skeleton loaders; empty state with a way out.

**02 Bag** — quantity steppers, size change (merges duplicate lines), remove
with **undo**, move to wishlist, "You're saving ₹X" banner, full price
breakdown (MRP total, discount, coupon discount, delivery, payable),
free delivery above ₹999 else ₹49 with an "Add ₹X more" progress bar,
applied-coupon strip with remove, empty state.

**03 Coupons** — 7 coupons (flat + percentage with caps), split into
Available / Unavailable with human reasons ("Add ₹999 more to unlock",
"Expired on 30 Nov 2026"), **best-offer highlight** computed from the actual
bag, terms expand/collapse, copy code, manual code entry with specific error
messages, one coupon at a time, applying returns to the bag with new totals.

**04 Checkout** — saved addresses with change + add-new (validated), delivery
slot picker, order summary always in view (sticky side panel on desktop,
sticky pay bar on mobile), and four payment methods:
UPI (Google Pay / PhonePe / Paytm + UPI ID format validation),
card (saved masked card, or new card with 4-group formatting, MM/YY expiry,
CVV, name, Visa/Mastercard/RuPay detection and Luhn check),
net banking (popular banks + full list), and COD only under ₹5,000.
The Pay button shows the exact amount and stays disabled until the chosen
method is valid; processing state blocks double taps; last used method is
remembered. **Try `fail@upi`** for the mocked failure + retry path.

**05 Success** — animated confirmation, order ID, amount paid, payment
method, date/time, item summary, estimated delivery date, download/share
receipt, and "Continue shopping" which clears the bag.

**Across the app** — one store object persisted to `localStorage`, so bag,
coupon and totals stay in sync on every screen and survive refresh/restart;
Indian money formatting everywhere (₹1,299 / ₹12,499); responsive from 360px
to desktop; labels, visible focus, aria-live toasts and 44px+ tap targets.

## Thought process

**Design direction.** Most assignment submissions look like the same dashboard.
KICKFLIP goes the other way: a loud streetwear sneaker store — cream paper
background, ink-black borders with hard offset shadows, electric lime and
safety orange, Archivo Black display type against Space Mono prices. The
checkout screen deliberately calms down (same system, less shouting) because
that screen has to earn trust.

**Key decisions**

- *One totals function.* Every screen calls `computeTotals()` from
  `logic.js`. Bag, coupons and checkout literally cannot disagree, and the
  function is unit-tested in Node without a browser.
- *Coupons revalidate on every bag change.* If you remove an item and drop
  below a coupon's minimum order, the coupon is removed with a toast saying
  why — instead of silently charging a different total than the one you saw.
- *Free-delivery threshold is checked after the coupon*, and the "add ₹X
  more" nudge uses the same number, so the progress bar never lies.
- *Failure is a first-class path.* `fail@upi` fails with a clear message,
  keeps your bag and details intact, and lets you retry or switch method —
  because that's the moment real shoppers abandon.
- *Persistence over cleverness.* The bag, wishlist, coupon, addresses and
  last payment method survive a refresh; the order survives on the success
  screen. Card numbers are never persisted.

**Trade-offs**

- Vanilla JS means hand-rolled rendering per screen. Fine at five screens;
  past that I'd reach for React + a router.
- Product artwork is generated SVG colourways (`tools/generate-assets.mjs`),
  self-hosted so an image can never break on a third-party CDN. Real product
  photography would be the production move.
- Sizes are the only variant. Colour variants would need per-variant stock
  and imagery, which the brief's time box didn't justify.

**With more time** — colour variants with image swipe, address PIN-code
city/state autofill, coupon auto-apply suggestion in the bag ("KICK15 saves
you ₹300 — apply?"), order tracking screen, and Playwright end-to-end tests
for the full flow.

## Demo script (for the video)

1. Listing: search "nike", sort by discount, wishlist a pair, add to bag with a size.
2. Bag: change size/quantity, remove an item and undo it, watch totals move.
3. Coupons: see best offer, try a wrong manual code, apply KICK15.
4. Checkout: add an address, pay with `fail@upi` (failure + retry), then a valid UPI ID.
5. Success: download the receipt, continue shopping — bag is cleared.
6. Refresh mid-flow anywhere: bag and coupon are still there.

---

Made with ❤️ by Sasi Kumar Yadav
