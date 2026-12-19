// Pure money / coupon / validation logic. No DOM here, so it is unit-testable
// in Node (tests/logic.test.js) and shared by every screen — totals can never
// drift between bag, coupons and checkout because they all call computeTotals.

export const FREE_DELIVERY_ABOVE = 999;
export const DELIVERY_FEE = 49;
export const COD_LIMIT = 5000;

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
export const formatINR = (n) => `₹${inr.format(Math.round(n))}`;
export const discountPct = (p) => Math.round(((p.mrp - p.price) / p.mrp) * 100);

export function couponSaving(coupon, sellingTotal) {
  if (!coupon || sellingTotal < coupon.minOrder) return 0;
  const raw = coupon.type === "flat" ? coupon.value : Math.floor((sellingTotal * coupon.value) / 100);
  return Math.min(raw, coupon.cap, sellingTotal);
}

export function couponStatus(coupon, sellingTotal, today = new Date()) {
  const expiry = new Date(`${coupon.expiry}T23:59:59`);
  if (today > expiry) return { available: false, reason: `Expired on ${formatDate(expiry)}` };
  if (sellingTotal < coupon.minOrder) {
    return { available: false, reason: `Add ${formatINR(coupon.minOrder - sellingTotal)} more to unlock` };
  }
  return { available: true, reason: "" };
}

export function bestCoupon(coupons, sellingTotal, today = new Date()) {
  let best = null;
  for (const c of coupons) {
    if (!couponStatus(c, sellingTotal, today).available) continue;
    const saving = couponSaving(c, sellingTotal);
    if (!best || saving > best.saving) best = { coupon: c, saving };
  }
  return best;
}

// bag: [{id, size, qty}] · productsById: Map · coupon: coupon object or null
export function computeTotals(bag, productsById, coupon) {
  let mrpTotal = 0, sellingTotal = 0, itemCount = 0;
  for (const line of bag) {
    const p = productsById.get(line.id);
    if (!p) continue;
    mrpTotal += p.mrp * line.qty;
    sellingTotal += p.price * line.qty;
    itemCount += line.qty;
  }
  const productDiscount = mrpTotal - sellingTotal;
  const couponDiscount = couponSaving(coupon, sellingTotal);
  const afterCoupon = sellingTotal - couponDiscount;
  const deliveryFee = bag.length === 0 || afterCoupon >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
  const payable = afterCoupon + deliveryFee;
  return {
    itemCount, mrpTotal, sellingTotal, productDiscount, couponDiscount,
    deliveryFee, payable,
    totalSaving: productDiscount + couponDiscount,
    freeDeliveryShortBy: Math.max(0, FREE_DELIVERY_ABOVE - afterCoupon),
  };
}

// ---- payment validation ----
export const isValidUpiId = (v) => /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test((v || "").trim());

export function detectCardNetwork(digits) {
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^(60|65|81|82|508)/.test(digits)) return "RuPay";
  return "";
}

export function luhnOk(digits) {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    sum += d; alt = !alt;
  }
  return sum % 10 === 0;
}

export function validateCard({ number, expiry, cvv, name }, today = new Date()) {
  const digits = (number || "").replace(/\D/g, "");
  const errors = {};
  if (!luhnOk(digits)) errors.number = "Enter a valid card number";
  const m = /^(\d{2})\/(\d{2})$/.exec((expiry || "").trim());
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) errors.expiry = "Use MM/YY";
  else {
    const exp = new Date(2000 + Number(m[2]), Number(m[1]), 0, 23, 59, 59);
    if (exp < today) errors.expiry = "This card has expired";
  }
  if (!/^\d{3}$/.test(cvv || "")) errors.cvv = "3 digits";
  if ((name || "").trim().length < 3) errors.name = "Enter the name on the card";
  return errors;
}

export const groupCardNumber = (v) => (v || "").replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
export const formatExpiryInput = (v) => {
  const d = (v || "").replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export function formatDate(d) {
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
export function formatDateTime(d) {
  return `${formatDate(d)}, ${d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`;
}
