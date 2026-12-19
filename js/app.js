// KICKFLIP — five-screen shopping flow (Quickeee assignment).
// State lives in one store object, persisted to localStorage, so bag, coupon
// and totals stay in sync on every screen and survive a refresh/restart.
import { PRODUCTS, COUPONS, SIZES, SAVED_ADDRESSES, BANKS, UPI_APPS, SLOTS } from "./data.js";
import {
  computeTotals, couponStatus, couponSaving, bestCoupon, formatINR, discountPct,
  isValidUpiId, validateCard, detectCardNetwork, groupCardNumber, formatExpiryInput,
  formatDate, formatDateTime, COD_LIMIT,
} from "./logic.js";

const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
const STORE_KEY = "kickflip-state-v1";
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const defaultState = () => ({
  bag: [], wishlist: [], couponCode: null,
  addresses: SAVED_ADDRESSES, selectedAddressId: "home",
  slot: SLOTS[1], lastMethod: "upi", order: null,
});
let state = load();
let ui = { query: "", category: "All", sort: "featured", wishlistOnly: false, loading: true };
let checkout = freshCheckout();
let paying = false;
let toastTimer = null;

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return { ...defaultState(), ...JSON.parse(raw) };
  } catch { /* corrupted storage -> start clean */ }
  return defaultState();
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }

function freshCheckout() {
  return {
    method: state.lastMethod || "upi",
    upiApp: "Google Pay", upiId: "", upiError: "",
    useSavedCard: true,
    card: { number: "", expiry: "", cvv: "", name: "" }, cardErrors: {},
    bank: "", showAddressForm: false, addressErrors: {},
    failure: "",
  };
}

const appliedCoupon = () => COUPONS.find((c) => c.code === state.couponCode) || null;
const totals = () => computeTotals(state.bag, byId, appliedCoupon());

// If the bag shrinks below a coupon's minimum (or it expires), drop the coupon
// loudly instead of silently charging a different total than the shopper saw.
function revalidateCoupon() {
  const c = appliedCoupon();
  if (!c) return;
  const selling = computeTotals(state.bag, byId, null).sellingTotal;
  const status = couponStatus(c, selling);
  if (!status.available) {
    state.couponCode = null;
    save();
    toast(`${c.code} removed — ${status.reason.toLowerCase()}`);
  }
}

function toast(message, actionLabel, onAction) {
  const el = $("#toast");
  el.innerHTML = `<span>${esc(message)}</span>${actionLabel ? `<button type="button" id="toastAction">${esc(actionLabel)}</button>` : ""}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  if (actionLabel) $("#toastAction").onclick = () => { el.hidden = true; onAction?.(); };
  toastTimer = setTimeout(() => { el.hidden = true; }, actionLabel ? 6000 : 3200);
}

function syncHeader() {
  const count = totals().itemCount;
  const badge = $("#bagCount");
  badge.textContent = count;
  const wish = $("#wishlistCount");
  wish.textContent = state.wishlist.length;
  wish.hidden = state.wishlist.length === 0;
  $("#wishlistBtn").classList.toggle("on", ui.wishlistOnly);
  const route = currentRoute();
  const steps = [["shop", "1 Shop"], ["bag", "2 Bag"], ["coupons", "3 Coupons"], ["checkout", "4 Checkout"], ["success", "5 Done"]];
  const idx = steps.findIndex(([r]) => r === route);
  $("#stepsNav").innerHTML = steps.map(([r, label], i) =>
    i < idx ? `<a class="done" href="#/${r}">${label}</a>`
      : `<span class="${i === idx ? "active" : ""}" ${i === idx ? 'aria-current="step"' : ""}>${label}</span>`).join("");
}

function currentRoute() {
  const r = location.hash.replace(/^#\//, "").split("?")[0];
  return ["shop", "bag", "coupons", "checkout", "success"].includes(r) ? r : "shop";
}
const go = (route) => { location.hash = `#/${route}`; };

function breakdownHTML(t, { couponRow = true } = {}) {
  const c = appliedCoupon();
  return `<div class="breakdown" aria-label="Price breakdown">
    <div class="row"><span>Total MRP</span><span>${formatINR(t.mrpTotal)}</span></div>
    <div class="row"><span>Discount on MRP</span><span class="free">− ${formatINR(t.productDiscount)}</span></div>
    ${couponRow && c ? `<div class="row"><span>Coupon ${esc(c.code)}</span><span class="free">− ${formatINR(t.couponDiscount)}</span></div>` : ""}
    <div class="row"><span>Delivery fee</span><span class="${t.deliveryFee === 0 ? "free" : ""}">${t.deliveryFee === 0 ? "FREE" : formatINR(t.deliveryFee)}</span></div>
    <div class="row total"><span>Amount payable</span><span>${formatINR(t.payable)}</span></div>
  </div>`;
}

function couponStripHTML() {
  const c = appliedCoupon();
  if (c) return `<div class="coupon-strip"><span>🎟️ <strong>${esc(c.code)}</strong> applied — you save ${formatINR(totals().couponDiscount)}</span>
    <button type="button" class="link-btn danger" data-action="remove-coupon">Remove</button></div>`;
  return `<div class="coupon-strip"><span>🎟️ Have a coupon?</span><a href="#/coupons">View coupons →</a></div>`;
}

/* ---------------- Screen 1: listing ---------------- */
function visibleProducts() {
  let list = PRODUCTS.filter((p) =>
    (ui.category === "All" || p.category === ui.category) &&
    (!ui.wishlistOnly || state.wishlist.includes(p.id)) &&
    (`${p.brand} ${p.name} ${p.category}`.toLowerCase().includes(ui.query.toLowerCase())));
  if (ui.sort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
  if (ui.sort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
  if (ui.sort === "discount") list = [...list].sort((a, b) => discountPct(b) - discountPct(a));
  return list;
}

function renderShop() {
  const categories = ["All", ...new Set(PRODUCTS.map((p) => p.category))];
  const list = visibleProducts();
  $("#app").innerHTML = `
  <section class="hero">
    <h1>Run<br /><span class="hl">loud.</span></h1>
    <p>Sneakers with main-character energy. Pick a pair, pick a size, and we will handle the boring bits — coupons, totals, checkout, done.</p>
  </section>
  <div class="toolbar">
    <label class="search">🔍 <input id="searchInput" type="text" placeholder="Search sneakers, brands…" value="${esc(ui.query)}" aria-label="Search products" /></label>
    <div class="chips" role="group" aria-label="Filter by category">
      ${categories.map((c) => `<button type="button" class="chip ${ui.category === c ? "on" : ""}" data-category="${esc(c)}" aria-pressed="${ui.category === c}">${esc(c)}</button>`).join("")}
    </div>
    <label class="select-wrap">Sort
      <select id="sortSelect" aria-label="Sort products">
        <option value="featured" ${ui.sort === "featured" ? "selected" : ""}>Featured</option>
        <option value="price-asc" ${ui.sort === "price-asc" ? "selected" : ""}>Price: low to high</option>
        <option value="price-desc" ${ui.sort === "price-desc" ? "selected" : ""}>Price: high to low</option>
        <option value="discount" ${ui.sort === "discount" ? "selected" : ""}>Discount</option>
      </select>
    </label>
  </div>
  <p class="result-count">${ui.wishlistOnly ? "Your wishlist · " : ""}${list.length} product${list.length === 1 ? "" : "s"}${ui.query ? ` for “${esc(ui.query)}”` : ""}</p>
  ${ui.loading ? `<div class="grid" aria-label="Loading products">${"<div class='skeleton'><div class='sk-img'></div><div class='sk-line'></div><div class='sk-line' style='width:55%'></div></div>".repeat(8)}</div>`
    : list.length === 0 ? `<div class="empty"><p class="big">Nothing here.</p>
        <p class="muted">${ui.wishlistOnly ? "Your wishlist is empty — tap the heart on any pair you like." : "No sneakers match that search. Try a different word or category."}</p>
        <button type="button" class="btn" data-action="clear-filters">Clear filters</button></div>`
    : `<div class="grid">${list.map(cardHTML).join("")}</div>`}`;

  $("#searchInput").addEventListener("input", (e) => {
    ui.query = e.target.value;
    const pos = e.target.selectionStart;
    renderShop(); syncHeader();
    const input = $("#searchInput"); input.focus(); input.setSelectionRange(pos, pos);
  });
  $("#sortSelect").addEventListener("change", (e) => { ui.sort = e.target.value; renderShop(); });
  document.querySelectorAll("[data-category]").forEach((b) => b.onclick = () => { ui.category = b.dataset.category; renderShop(); });
}

function cardHTML(p) {
  const wished = state.wishlist.includes(p.id);
  return `<article class="card">
    <div class="card-img">
      <img src="${p.image}" alt="${esc(p.brand)} ${esc(p.name)} sneaker" loading="lazy" />
      ${p.tag ? `<span class="badge">${esc(p.tag)}</span>` : ""}
      <span class="off-badge">${discountPct(p)}% OFF</span>
      <button type="button" class="heart ${wished ? "on" : ""}" data-wishlist="${p.id}" aria-label="${wished ? "Remove" : "Add"} ${esc(p.name)} ${wished ? "from" : "to"} wishlist" aria-pressed="${wished}">${wished ? "♥" : "♡"}</button>
    </div>
    <div class="card-body">
      <span class="brand">${esc(p.brand)} · ${esc(p.category)}</span>
      <h3>${esc(p.name)}</h3>
      <span class="rating">★ ${p.rating.toFixed(1)} · Free delivery above ₹999</span>
      <div class="price-row"><span class="price">${formatINR(p.price)}</span><span class="mrp">${formatINR(p.mrp)}</span></div>
      <button type="button" class="add-btn" data-add="${p.id}">ADD TO BAG +</button>
    </div>
  </article>`;
}

/* size sheet */
let sheetProduct = null, sheetSize = null;
function openSizeSheet(productId) {
  sheetProduct = byId.get(productId); sheetSize = null;
  const sheet = $("#sizeSheet");
  sheet.innerHTML = `
    <span class="brand">${esc(sheetProduct.brand)}</span>
    <h2 id="sheetTitle">${esc(sheetProduct.name)}</h2>
    <p class="muted">${formatINR(sheetProduct.price)} <span class="mrp">${formatINR(sheetProduct.mrp)}</span> · ${discountPct(sheetProduct)}% off</p>
    <p><strong>Select size (Indian)</strong></p>
    <div class="size-grid" role="group" aria-label="Choose a size">
      ${SIZES.map((s) => {
        const out = sheetProduct.soldOut.includes(s);
        return `<button type="button" class="size-btn" data-size="${s}" ${out ? "disabled" : ""} aria-label="IN ${s}${out ? ", sold out" : ""}">IN ${s}${out ? " · out" : ""}</button>`;
      }).join("")}
    </div>
    <button type="button" class="btn wide" id="confirmAdd" disabled>Select a size first</button>
    <button type="button" class="link-btn wide" id="closeSheet">Cancel</button>`;
  $("#sheetBackdrop").hidden = false; sheet.hidden = false;
  sheet.querySelectorAll("[data-size]").forEach((b) => b.onclick = () => {
    sheetSize = Number(b.dataset.size);
    sheet.querySelectorAll(".size-btn").forEach((x) => x.classList.toggle("on", x === b));
    const btn = $("#confirmAdd");
    btn.disabled = false; btn.textContent = `Add IN ${sheetSize} to bag · ${formatINR(sheetProduct.price)}`;
  });
  $("#confirmAdd").onclick = () => { addToBag(sheetProduct.id, sheetSize); closeSheet(); };
  $("#closeSheet").onclick = closeSheet;
  sheet.querySelector(".size-btn:not(:disabled)")?.focus();
}
function closeSheet() { $("#sheetBackdrop").hidden = true; $("#sizeSheet").hidden = true; }

function addToBag(id, size) {
  const line = state.bag.find((l) => l.id === id && l.size === size);
  if (line) line.qty = Math.min(5, line.qty + 1);
  else state.bag.push({ id, size, qty: 1 });
  save(); syncHeader();
  const badge = $("#bagCount"); badge.classList.remove("bump"); void badge.offsetWidth; badge.classList.add("bump");
  toast(`${byId.get(id).name} (IN ${size}) added to bag`, "View bag", () => go("bag"));
}

/* ---------------- Screen 2: bag ---------------- */
function renderBag() {
  const t = totals();
  if (state.bag.length === 0) {
    $("#app").innerHTML = `<div class="page-head"><h1>Your bag</h1></div>
      <div class="empty"><p class="big">Bag's empty.</p>
      <p class="muted">Your feet deserve better. Go find a pair worth shouting about.</p>
      <a class="btn" href="#/shop">Start shopping →</a></div>`;
    return;
  }
  const pct = Math.min(100, Math.round(((999 - t.freeDeliveryShortBy) / 999) * 100));
  $("#app").innerHTML = `
  <div class="page-head"><h1>Your bag</h1><p>${t.itemCount} item${t.itemCount === 1 ? "" : "s"} · totals update live, everywhere.</p></div>
  <div class="layout">
    <section class="panel" aria-label="Bag items">
      ${state.bag.map((line, i) => {
        const p = byId.get(line.id);
        return `<div class="bag-line">
          <img src="${p.image}" alt="${esc(p.name)}" />
          <div style="flex:1">
            <span class="brand">${esc(p.brand)}</span>
            <h3>${esc(p.name)}</h3>
            <div class="price-row" style="padding:0"><span class="price">${formatINR(p.price * line.qty)}</span>
              <span class="mrp">${formatINR(p.mrp * line.qty)}</span><span class="off-badge" style="position:static">${discountPct(p)}% OFF</span></div>
            <div class="line-actions">
              <label>Size <select class="size-select" data-size-change="${i}" aria-label="Change size for ${esc(p.name)}">
                ${SIZES.map((s) => `<option value="${s}" ${s === line.size ? "selected" : ""} ${p.soldOut.includes(s) ? "disabled" : ""}>IN ${s}${p.soldOut.includes(s) ? " (out)" : ""}</option>`).join("")}
              </select></label>
              <span class="stepper">
                <button type="button" data-qty="${i}:-1" aria-label="Decrease quantity" ${line.qty <= 1 ? "disabled" : ""}>−</button>
                <output aria-label="Quantity">${line.qty}</output>
                <button type="button" data-qty="${i}:1" aria-label="Increase quantity" ${line.qty >= 5 ? "disabled" : ""}>+</button>
              </span>
              <button type="button" class="link-btn" data-move-wishlist="${i}">Move to wishlist</button>
              <button type="button" class="link-btn danger" data-remove="${i}">Remove</button>
            </div>
          </div>
        </div>`;
      }).join("")}
    </section>
    <aside class="panel sticky" aria-label="Price details">
      <div class="saving-banner">🎉 You're saving ${formatINR(t.totalSaving)} on this order</div>
      ${t.freeDeliveryShortBy > 0
        ? `<p><strong>Add ${formatINR(t.freeDeliveryShortBy)} more for FREE delivery</strong></p>
           <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress to free delivery"><i style="width:${pct}%"></i></div>
           <p class="muted" style="font-size:13px">Free delivery above ₹999 · otherwise ₹49</p>`
        : `<p><strong>✅ You've unlocked FREE delivery</strong></p>`}
      ${couponStripHTML()}
      <h2>Price breakdown</h2>
      ${breakdownHTML(t)}
      <a class="btn wide" href="#/checkout" style="margin-top:18px">Proceed to checkout →</a>
      <a class="link-btn wide" href="#/shop" style="display:block;text-align:center">Continue shopping</a>
    </aside>
  </div>`;

  document.querySelectorAll("[data-qty]").forEach((b) => b.onclick = () => {
    const [i, d] = b.dataset.qty.split(":").map(Number);
    state.bag[i].qty = Math.max(1, Math.min(5, state.bag[i].qty + d));
    save(); revalidateCoupon(); renderBag(); syncHeader();
  });
  document.querySelectorAll("[data-size-change]").forEach((sel) => sel.onchange = () => {
    const i = Number(sel.dataset.sizeChange), size = Number(sel.value), line = state.bag[i];
    const dupe = state.bag.findIndex((l, j) => j !== i && l.id === line.id && l.size === size);
    if (dupe >= 0) { state.bag[dupe].qty = Math.min(5, state.bag[dupe].qty + line.qty); state.bag.splice(i, 1); }
    else line.size = size;
    save(); renderBag(); syncHeader(); toast(`Size changed to IN ${size}`);
  });
  document.querySelectorAll("[data-remove]").forEach((b) => b.onclick = () => {
    const [removed] = state.bag.splice(Number(b.dataset.remove), 1);
    save(); revalidateCoupon(); renderBag(); syncHeader();
    toast(`${byId.get(removed.id).name} removed`, "Undo", () => {
      state.bag.push(removed); save(); renderBag(); syncHeader();
    });
  });
  document.querySelectorAll("[data-move-wishlist]").forEach((b) => b.onclick = () => {
    const [line] = state.bag.splice(Number(b.dataset.moveWishlist), 1);
    if (!state.wishlist.includes(line.id)) state.wishlist.push(line.id);
    save(); revalidateCoupon(); renderBag(); syncHeader();
    toast("Moved to wishlist ♡");
  });
}

/* ---------------- Screen 3: coupons ---------------- */
function renderCoupons(error = "") {
  const selling = computeTotals(state.bag, byId, null).sellingTotal;
  const best = bestCoupon(COUPONS, selling);
  const cards = COUPONS.map((c) => ({ c, status: couponStatus(c, selling), saving: couponSaving(c, selling) }));
  const available = cards.filter((x) => x.status.available);
  const unavailable = cards.filter((x) => !x.status.available);
  const card = ({ c, status, saving }) => `
    <article class="coupon-card ${status.available ? "" : "unavailable"} ${best?.coupon.code === c.code ? "best" : ""}">
      ${best?.coupon.code === c.code ? `<span class="best-tag">★ Best offer</span>` : ""}
      <div style="flex:1">
        <span class="coupon-code">${esc(c.code)}</span>
        <h3 style="margin:4px 0">${esc(c.title)}</h3>
        <p class="muted" style="margin:0">${esc(c.description)} · Min. order ${formatINR(c.minOrder)} · Expires ${formatDate(new Date(`${c.expiry}T00:00:00`))}</p>
        ${status.available ? `<p style="color:var(--green);font-weight:700;margin:8px 0 0">You save ${formatINR(saving)} with this coupon</p>`
          : `<p class="reason" style="margin:8px 0 0">${esc(status.reason)}</p>`}
        <details><summary>Terms</summary><p class="muted">${esc(c.terms)}</p></details>
      </div>
      <div style="display:grid;gap:8px;align-content:start">
        <button type="button" class="btn ${state.couponCode === c.code ? "secondary" : ""}" data-apply-coupon="${esc(c.code)}" ${status.available ? "" : "disabled"}>
          ${state.couponCode === c.code ? "Applied ✓" : "Apply"}</button>
        <button type="button" class="link-btn" data-copy="${esc(c.code)}">Copy code</button>
      </div>
    </article>`;

  $("#app").innerHTML = `
  <div class="page-head"><h1>Coupons</h1>
    <p>Bag total ${formatINR(selling)} · one coupon at a time · applying takes you back to your bag.</p></div>
  <form class="manual" id="manualForm">
    <input id="manualCode" type="text" placeholder="Enter coupon code" aria-label="Enter coupon code" autocomplete="off" />
    <button type="submit" class="btn">Apply code</button>
  </form>
  ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ""}
  ${state.bag.length === 0 ? `<div class="empty"><p class="big">Bag first.</p><p class="muted">Add something to your bag and the deals unlock themselves.</p><a class="btn" href="#/shop">Browse sneakers →</a></div>` : `
  <p class="section-label">Available (${available.length})</p>
  ${available.length ? available.map(card).join("") : `<p class="muted">No coupons unlock at this bag total yet — check what's close below.</p>`}
  <p class="section-label">Unavailable (${unavailable.length})</p>
  ${unavailable.map(card).join("")}`}`;

  document.querySelectorAll("[data-apply-coupon]").forEach((b) => b.onclick = () => applyCoupon(b.dataset.applyCoupon));
  document.querySelectorAll("[data-copy]").forEach((b) => b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast(`Code ${b.dataset.copy} copied`); }
    catch { toast(`Code: ${b.dataset.copy}`); }
  });
  $("#manualForm").onsubmit = (e) => {
    e.preventDefault();
    const code = $("#manualCode").value.trim().toUpperCase();
    if (!code) return renderCoupons("Type a code first — the box is feeling ignored.");
    const c = COUPONS.find((x) => x.code === code);
    if (!c) return renderCoupons(`“${code}” isn't a real coupon. Check the spelling and try again.`);
    const status = couponStatus(c, selling);
    if (!status.available) return renderCoupons(`${code} can't be applied yet: ${status.reason}.`);
    applyCoupon(code);
  };
}

function applyCoupon(code) {
  state.couponCode = code; save(); syncHeader();
  toast(`${code} applied — totals updated`);
  go("bag");
}

/* ---------------- Screen 4: checkout ---------------- */
function paymentValid(t) {
  if (checkout.method === "upi") return isValidUpiId(checkout.upiId);
  if (checkout.method === "card") return checkout.useSavedCard || Object.keys(validateCard(checkout.card)).length === 0;
  if (checkout.method === "netbanking") return Boolean(checkout.bank);
  if (checkout.method === "cod") return t.payable < COD_LIMIT;
  return false;
}
function methodLabel() {
  if (checkout.method === "upi") return `UPI (${checkout.upiApp} · ${checkout.upiId.trim()})`;
  if (checkout.method === "card") return checkout.useSavedCard ? "Card (Visa •••• 4242)" : `Card (${detectCardNetwork(checkout.card.number.replace(/\D/g, "")) || "Card"} •••• ${checkout.card.number.replace(/\D/g, "").slice(-4)})`;
  if (checkout.method === "netbanking") return `Net banking (${checkout.bank})`;
  return "Cash on delivery";
}

function renderCheckout() {
  const t = totals();
  if (state.bag.length === 0) {
    $("#app").innerHTML = `<div class="page-head"><h1>Checkout</h1></div>
      <div class="empty"><p class="big">Nothing to pay for.</p><p class="muted">Your bag is empty — add a pair first.</p>
      <a class="btn" href="#/shop">Browse sneakers →</a></div>`;
    return;
  }
  const codBlocked = t.payable >= COD_LIMIT;
  if (codBlocked && checkout.method === "cod") checkout.method = "upi";
  const network = detectCardNetwork(checkout.card.number.replace(/\D/g, ""));
  const addr = state.addresses.find((a) => a.id === state.selectedAddressId) || state.addresses[0];

  $("#app").innerHTML = `
  <div class="page-head"><h1>Checkout</h1><p>Calm, secure, mocked. No real payment gateway, no real card details stored.</p></div>
  ${checkout.failure ? `<div class="saving-banner" style="background:#FFD9D0" role="alert">⚠️ ${esc(checkout.failure)}</div>` : ""}
  <div class="layout">
    <div>
      <section class="panel" aria-label="Delivery address" style="margin-bottom:20px">
        <h2>📦 Delivery address</h2>
        ${state.addresses.map((a) => `
          <label class="address-card ${a.id === addr.id ? "selected" : ""}">
            <input type="radio" name="address" value="${esc(a.id)}" ${a.id === addr.id ? "checked" : ""} />
            <span><strong>${esc(a.label)} — ${esc(a.name)}</strong><br />${esc(a.line)}, ${esc(a.city)} — ${esc(a.pin)}<br /><span class="muted">${esc(a.phone)}</span></span>
          </label>`).join("")}
        <button type="button" class="link-btn" data-action="toggle-address-form">${checkout.showAddressForm ? "Cancel" : "+ Add a new address"}</button>
        ${checkout.showAddressForm ? addressFormHTML() : ""}
        <div class="field" style="margin-top:14px"><label for="slotSelect">Delivery slot</label>
          <select id="slotSelect">${SLOTS.map((s) => `<option ${state.slot === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
        </div>
      </section>

      <section class="panel" aria-label="Payment methods">
        <h2>🔒 Payment</h2>
        ${payMethodHTML("upi", "UPI", `
          <div class="pill-row" role="group" aria-label="Choose UPI app">
            ${UPI_APPS.map((app) => `<button type="button" class="pill ${checkout.upiApp === app ? "on" : ""}" data-upi-app="${esc(app)}" aria-pressed="${checkout.upiApp === app}">${esc(app)}</button>`).join("")}
          </div>
          <div class="field"><label for="upiId">Your UPI ID</label>
            <input id="upiId" type="text" placeholder="yourname@okhdfc" value="${esc(checkout.upiId)}" autocomplete="off" />
            ${checkout.upiError ? `<p class="error" role="alert">${esc(checkout.upiError)}</p>` : `<p class="muted" style="font-size:13px;margin:0">Demo tip: <span class="mono">fail@upi</span> shows the failure + retry path.</p>`}
          </div>`)}
        ${payMethodHTML("card", "Card", `
          <label class="address-card ${checkout.useSavedCard ? "selected" : ""}">
            <input type="radio" name="cardChoice" value="saved" ${checkout.useSavedCard ? "checked" : ""} />
            <span><strong>Visa •••• 4242</strong> <span class="muted">(saved card, mocked)</span><br /><span class="muted">Expires 12/28 · K. Sasikumar Yadav</span></span>
          </label>
          <label class="address-card ${!checkout.useSavedCard ? "selected" : ""}">
            <input type="radio" name="cardChoice" value="new" ${!checkout.useSavedCard ? "checked" : ""} />
            <span><strong>Use a new card</strong></span>
          </label>
          ${!checkout.useSavedCard ? `
          <div class="field"><label for="cardNumber">Card number ${network ? `<span class="badge" style="position:static">${network}</span>` : ""}</label>
            <input id="cardNumber" type="text" inputmode="numeric" placeholder="4242 4242 4242 4242" value="${esc(checkout.card.number)}" autocomplete="off" />
            ${checkout.cardErrors.number ? `<p class="error" role="alert">${esc(checkout.cardErrors.number)}</p>` : ""}</div>
          <div class="two-col">
            <div class="field"><label for="cardExpiry">Expiry (MM/YY)</label>
              <input id="cardExpiry" type="text" inputmode="numeric" placeholder="12/28" value="${esc(checkout.card.expiry)}" autocomplete="off" />
              ${checkout.cardErrors.expiry ? `<p class="error" role="alert">${esc(checkout.cardErrors.expiry)}</p>` : ""}</div>
            <div class="field"><label for="cardCvv">CVV</label>
              <input id="cardCvv" type="text" inputmode="numeric" placeholder="123" maxlength="3" value="${esc(checkout.card.cvv)}" autocomplete="off" />
              ${checkout.cardErrors.cvv ? `<p class="error" role="alert">${esc(checkout.cardErrors.cvv)}</p>` : ""}</div>
          </div>
          <div class="field"><label for="cardName">Name on card</label>
            <input id="cardName" type="text" placeholder="K. Sasikumar Yadav" value="${esc(checkout.card.name)}" autocomplete="off" />
            ${checkout.cardErrors.name ? `<p class="error" role="alert">${esc(checkout.cardErrors.name)}</p>` : ""}</div>` : ""}`)}
        ${payMethodHTML("netbanking", "Net banking", `
          <div class="pill-row" role="group" aria-label="Popular banks">
            ${BANKS.slice(0, 5).map((b) => `<button type="button" class="pill ${checkout.bank === b ? "on" : ""}" data-bank="${esc(b)}" aria-pressed="${checkout.bank === b}">${esc(b)}</button>`).join("")}
          </div>
          <div class="field"><label for="bankSelect">All banks</label>
            <select id="bankSelect"><option value="">Select your bank…</option>
              ${BANKS.map((b) => `<option ${checkout.bank === b ? "selected" : ""}>${esc(b)}</option>`).join("")}</select></div>`)}
        ${payMethodHTML("cod", "Cash on delivery", `
          <p class="muted" style="margin:0">${codBlocked
            ? `COD is available only for orders under ${formatINR(COD_LIMIT)}. Your order is ${formatINR(t.payable)} — pick UPI, card or net banking.`
            : `Pay ${formatINR(t.payable)} in cash/UPI when your sneakers arrive.`}</p>`, codBlocked)}
        <p class="secure-note">🔐 Mock checkout for the Quickeee assignment. Nothing is charged and no card details leave this page.</p>
      </section>
    </div>

    <aside class="panel sticky" aria-label="Order summary">
      <h2>Order summary</h2>
      <div class="summary-items">
        ${state.bag.map((line) => { const p = byId.get(line.id); return `<div class="row"><span>${esc(p.name)} · IN ${line.size} × ${line.qty}</span><span class="mono">${formatINR(p.price * line.qty)}</span></div>`; }).join("")}
      </div>
      ${couponStripHTML()}
      ${breakdownHTML(t)}
      <button type="button" class="btn wide" id="payBtn" style="margin-top:18px" ${paymentValid(t) && !paying ? "" : "disabled"}>
        ${checkout.method === "cod" ? `Place order · ${formatINR(t.payable)}` : `Pay ${formatINR(t.payable)}`}</button>
      ${!paymentValid(t) ? `<p class="muted" style="font-size:13px;text-align:center">Complete the payment details above to enable Pay.</p>` : ""}
    </aside>
  </div>
  <div class="mobile-paybar"><span><span class="muted" style="font-size:12px;display:block">Payable</span><span class="amount">${formatINR(t.payable)}</span></span>
    <button type="button" class="btn" id="payBtnMobile" ${paymentValid(t) && !paying ? "" : "disabled"}>${checkout.method === "cod" ? "Place order" : `Pay ${formatINR(t.payable)}`}</button></div>`;

  bindCheckout(t);
}

function payMethodHTML(id, label, body, disabled = false) {
  const open = checkout.method === id;
  return `<div class="pay-method ${open ? "open" : ""} ${disabled ? "disabled" : ""}">
    <label><input type="radio" name="payMethod" value="${id}" ${open ? "checked" : ""} ${disabled ? "disabled" : ""} /> ${label}
    ${disabled ? `<span class="muted" style="font-weight:400;font-size:13px">(under ${formatINR(COD_LIMIT)} only)</span>` : ""}</label>
    <div class="pay-body">${body}</div></div>`;
}

function addressFormHTML() {
  const e = checkout.addressErrors;
  return `<form id="addressForm" novalidate>
    <div class="two-col">
      <div class="field"><label for="addrName">Full name</label><input id="addrName" type="text" placeholder="K. Sasikumar Yadav" />${e.name ? `<p class="error">${esc(e.name)}</p>` : ""}</div>
      <div class="field"><label for="addrPhone">Phone</label><input id="addrPhone" type="tel" placeholder="8985037606" />${e.phone ? `<p class="error">${esc(e.phone)}</p>` : ""}</div>
    </div>
    <div class="field"><label for="addrLine">Address line</label><input id="addrLine" type="text" placeholder="Flat, street, area" />${e.line ? `<p class="error">${esc(e.line)}</p>` : ""}</div>
    <div class="two-col">
      <div class="field"><label for="addrCity">City</label><input id="addrCity" type="text" placeholder="Bengaluru" />${e.city ? `<p class="error">${esc(e.city)}</p>` : ""}</div>
      <div class="field"><label for="addrPin">PIN code</label><input id="addrPin" type="text" inputmode="numeric" maxlength="6" placeholder="560037" />${e.pin ? `<p class="error">${esc(e.pin)}</p>` : ""}</div>
    </div>
    <button type="submit" class="btn secondary">Save address</button>
  </form>`;
}

function bindCheckout(t) {
  document.querySelectorAll('input[name="address"]').forEach((r) => r.onchange = () => {
    state.selectedAddressId = r.value; save(); renderCheckout();
  });
  $("#slotSelect").onchange = (e) => { state.slot = e.target.value; save(); toast(`Delivery slot: ${state.slot}`); };
  document.querySelectorAll('input[name="payMethod"]').forEach((r) => r.onchange = () => {
    checkout.method = r.value; checkout.failure = "";
    state.lastMethod = r.value; save(); renderCheckout();
  });
  document.querySelectorAll("[data-upi-app]").forEach((b) => b.onclick = () => { checkout.upiApp = b.dataset.upiApp; renderCheckout(); });
  const upi = $("#upiId");
  if (upi) upi.addEventListener("input", () => {
    checkout.upiId = upi.value;
    checkout.upiError = upi.value && !isValidUpiId(upi.value) ? "That UPI ID doesn't look right — try name@bank." : "";
    refreshPayButtons(t);
    const err = upi.parentElement.querySelector(".error");
    if (checkout.upiError && !err) renderCheckout(), $("#upiId")?.focus();
    if (!checkout.upiError && err) renderCheckout(), $("#upiId")?.focus();
  });
  document.querySelectorAll('input[name="cardChoice"]').forEach((r) => r.onchange = () => {
    checkout.useSavedCard = r.value === "saved"; renderCheckout();
  });
  const bindCard = (id, key, format) => {
    const el = $(id); if (!el) return;
    el.addEventListener("input", () => {
      checkout.card[key] = format ? format(el.value) : el.value;
      if (format) el.value = checkout.card[key];
      checkout.cardErrors = validateCard(checkout.card);
      refreshPayButtons(t);
    });
    el.addEventListener("blur", () => renderCheckout());
  };
  bindCard("#cardNumber", "number", groupCardNumber);
  bindCard("#cardExpiry", "expiry", formatExpiryInput);
  bindCard("#cardCvv", "cvv", (v) => v.replace(/\D/g, "").slice(0, 3));
  bindCard("#cardName", "name");
  document.querySelectorAll("[data-bank]").forEach((b) => b.onclick = () => { checkout.bank = b.dataset.bank; renderCheckout(); });
  const bankSelect = $("#bankSelect");
  if (bankSelect) bankSelect.onchange = () => { checkout.bank = bankSelect.value; renderCheckout(); };
  const form = $("#addressForm");
  if (form) form.onsubmit = (e) => {
    e.preventDefault();
    const v = (id) => $(id).value.trim();
    const errors = {};
    if (v("#addrName").length < 3) errors.name = "Enter your full name";
    if (!/^[6-9]\d{9}$/.test(v("#addrPhone").replace(/\D/g, "").slice(-10))) errors.phone = "Enter a valid 10-digit mobile number";
    if (v("#addrLine").length < 6) errors.line = "Enter flat / street / area";
    if (v("#addrCity").length < 2) errors.city = "Enter your city";
    if (!/^\d{6}$/.test(v("#addrPin"))) errors.pin = "PIN code is 6 digits";
    checkout.addressErrors = errors;
    if (Object.keys(errors).length) return renderCheckout();
    const id = `addr-${Date.now()}`;
    state.addresses.push({ id, label: "Saved", name: v("#addrName"), line: v("#addrLine"), city: v("#addrCity"), pin: v("#addrPin"), phone: `+91 ${v("#addrPhone").replace(/\D/g, "").slice(-10)}` });
    state.selectedAddressId = id; checkout.showAddressForm = false; checkout.addressErrors = {};
    save(); renderCheckout(); toast("Address saved ✓");
  };
  $("#payBtn").onclick = () => pay(t);
  const mobile = $("#payBtnMobile");
  if (mobile) mobile.onclick = () => pay(t);
}

function refreshPayButtons(t) {
  const valid = paymentValid(t) && !paying;
  ["#payBtn", "#payBtnMobile"].forEach((sel) => { const b = $(sel); if (b) b.disabled = !valid; });
}

function pay(t) {
  if (paying || !paymentValid(t)) return; // double-tap guard
  paying = true;
  $("#processing").hidden = false;
  refreshPayButtons(t);
  const willFail = checkout.method === "upi" && checkout.upiId.trim().toLowerCase() === "fail@upi";
  setTimeout(() => {
    paying = false;
    $("#processing").hidden = true;
    if (willFail) {
      checkout.failure = "Payment failed — your UPI app declined the request (mock). No money was deducted. Check the UPI ID or pick another method and retry.";
      renderCheckout();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const now = new Date();
    const eta = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);
    state.order = {
      id: `QKE-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      amount: t.payable, method: methodLabel(), placedAt: now.toISOString(), eta: eta.toISOString(),
      slot: state.slot,
      items: state.bag.map((line) => { const p = byId.get(line.id); return { name: `${p.brand} ${p.name}`, size: line.size, qty: line.qty, price: p.price }; }),
      totals: { mrpTotal: t.mrpTotal, productDiscount: t.productDiscount, couponDiscount: t.couponDiscount, deliveryFee: t.deliveryFee, couponCode: state.couponCode },
    };
    save();
    go("success");
  }, 1800);
}

/* ---------------- Screen 5: success ---------------- */
function renderSuccess() {
  const o = state.order;
  if (!o) {
    $("#app").innerHTML = `<div class="page-head"><h1>Order</h1></div>
      <div class="empty"><p class="big">No order yet.</p><p class="muted">Place an order and this screen will do the confetti bit.</p>
      <a class="btn" href="#/shop">Browse sneakers →</a></div>`;
    return;
  }
  $("#app").innerHTML = `
  <section class="success-wrap">
    <div class="success-badge" aria-hidden="true">✓</div>
    <h1>Order placed!</h1>
    <p class="muted">Payment successful (mocked). Your sneakers are being laced up.</p>
    <div class="panel receipt" aria-label="Order receipt">
      <div class="row"><span>Order ID</span><span>${esc(o.id)}</span></div>
      <div class="row"><span>Amount paid</span><span>${formatINR(o.amount)}</span></div>
      <div class="row"><span>Payment method</span><span>${esc(o.method)}</span></div>
      <div class="row"><span>Date &amp; time</span><span>${formatDateTime(new Date(o.placedAt))}</span></div>
      <div class="row"><span>Estimated delivery</span><span>${formatDate(new Date(o.eta))} · ${esc(o.slot)}</span></div>
      ${o.items.map((i) => `<div class="row"><span>${esc(i.name)} · IN ${i.size} × ${i.qty}</span><span>${formatINR(i.price * i.qty)}</span></div>`).join("")}
      ${o.totals.couponCode ? `<div class="row"><span>Coupon ${esc(o.totals.couponCode)}</span><span>− ${formatINR(o.totals.couponDiscount)}</span></div>` : ""}
      <div class="row"><span>Delivery fee</span><span>${o.totals.deliveryFee === 0 ? "FREE" : formatINR(o.totals.deliveryFee)}</span></div>
    </div>
    <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
      <button type="button" class="btn" data-action="continue-shopping">Continue shopping →</button>
      <button type="button" class="btn secondary" data-action="download-receipt">Download receipt</button>
      <button type="button" class="btn secondary" data-action="share-receipt">Share</button>
    </div>
  </section>`;
}

function receiptText(o) {
  return [
    "KICKFLIP — Order receipt (mock)", `Order ID: ${o.id}`,
    `Amount paid: ${formatINR(o.amount)}`, `Payment: ${o.method}`,
    `Placed: ${formatDateTime(new Date(o.placedAt))}`,
    `Estimated delivery: ${formatDate(new Date(o.eta))} (${o.slot})`, "",
    ...o.items.map((i) => `- ${i.name} · IN ${i.size} x ${i.qty} · ${formatINR(i.price * i.qty)}`),
  ].join("\n");
}

/* ---------------- router + global actions ---------------- */
function render() {
  revalidateCoupon();
  const route = currentRoute();
  ({ shop: renderShop, bag: renderBag, coupons: () => renderCoupons(), checkout: renderCheckout, success: renderSuccess })[route]();
  syncHeader();
  window.scrollTo({ top: 0 });
}

document.addEventListener("click", (e) => {
  const add = e.target.closest("[data-add]");
  if (add) return openSizeSheet(add.dataset.add);
  const wish = e.target.closest("[data-wishlist]");
  if (wish) {
    const id = wish.dataset.wishlist;
    state.wishlist = state.wishlist.includes(id) ? state.wishlist.filter((x) => x !== id) : [...state.wishlist, id];
    save(); renderShop(); syncHeader();
    toast(state.wishlist.includes(id) ? "Saved to wishlist ♡" : "Removed from wishlist");
    return;
  }
  const action = e.target.closest("[data-action]")?.dataset.action;
  if (action === "clear-filters") { ui = { ...ui, query: "", category: "All", wishlistOnly: false }; renderShop(); syncHeader(); }
  if (action === "remove-coupon") { state.couponCode = null; save(); render(); toast("Coupon removed"); }
  if (action === "toggle-address-form") { checkout.showAddressForm = !checkout.showAddressForm; renderCheckout(); }
  if (action === "continue-shopping") {
    state.bag = []; state.couponCode = null; checkout = freshCheckout(); save(); go("shop");
  }
  if (action === "download-receipt" && state.order) {
    const blob = new Blob([receiptText(state.order)], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `${state.order.id}-receipt.txt`; a.click();
    URL.revokeObjectURL(a.href);
  }
  if (action === "share-receipt" && state.order) {
    const text = receiptText(state.order);
    if (navigator.share) navigator.share({ title: "Kickflip order", text }).catch(() => {});
    else navigator.clipboard?.writeText(text).then(() => toast("Receipt copied to clipboard"));
  }
});
$("#sheetBackdrop").addEventListener("click", closeSheet);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });
$("#wishlistBtn").addEventListener("click", () => {
  ui.wishlistOnly = !ui.wishlistOnly;
  if (currentRoute() !== "shop") go("shop"); else { renderShop(); syncHeader(); }
});
window.addEventListener("hashchange", render);

const marqueeItems = ["Free delivery above ₹999", "COD under ₹5,000", "Easy size exchange", "New drops every Friday", "Run loud"];
$("#marqueeTrack").innerHTML = [...marqueeItems, ...marqueeItems].map((s) => `<span>✦ ${esc(s)}</span>`).join("");

render();
setTimeout(() => { ui.loading = false; if (currentRoute() === "shop") renderShop(); }, 650);
