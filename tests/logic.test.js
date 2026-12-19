import { test } from "node:test";
import assert from "node:assert/strict";
import { PRODUCTS, COUPONS } from "../js/data.js";
import {
  computeTotals, couponSaving, couponStatus, bestCoupon,
  isValidUpiId, validateCard, detectCardNetwork, formatINR,
} from "../js/logic.js";

const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
const coupon = (code) => COUPONS.find((c) => c.code === code);
const today = new Date("2026-12-19T12:00:00");

test("INR uses Indian grouping", () => {
  assert.equal(formatINR(1299), "₹1,299");
  assert.equal(formatINR(12499), "₹12,499");
  assert.equal(formatINR(100000), "₹1,00,000");
});

test("totals: discount, delivery fee under ₹999", () => {
  const t = computeTotals([{ id: "daily-flex", size: 9, qty: 1 }], byId, null);
  assert.equal(t.mrpTotal, 5499);
  assert.equal(t.sellingTotal, 2999);
  assert.equal(t.deliveryFee, 0); // above 999
  const small = computeTotals([{ id: "daily-flex", size: 9, qty: 1 }], byId, coupon("BIG30"));
  assert.equal(small.couponDiscount, 0); // min order not met -> caller must not apply; saving capped by min check elsewhere
});

test("delivery fee ₹49 below threshold, free at/above ₹999 after coupon", () => {
  const cheap = new Map([["x", { id: "x", price: 500, mrp: 1000 }]]);
  assert.equal(computeTotals([{ id: "x", size: 9, qty: 1 }], cheap, null).payable, 549);
  assert.equal(computeTotals([{ id: "x", size: 9, qty: 2 }], cheap, null).deliveryFee, 0);
  assert.equal(computeTotals([], cheap, null).payable, 0);
});

test("percent coupon respects cap, flat coupon respects value", () => {
  assert.equal(couponSaving(coupon("KICK15"), 10000), 300);
  assert.equal(couponSaving(coupon("KICK15"), 1000), 150);
  assert.equal(couponSaving(coupon("RUN500"), 10000), 500);
});

test("coupon availability reasons: min order and expiry", () => {
  assert.match(couponStatus(coupon("RUN500"), 3000, today).reason, /Add ₹999 more/);
  assert.match(couponStatus(coupon("OLD50"), 5000, today).reason, /Expired/);
  assert.equal(couponStatus(coupon("KICK15"), 1500, today).available, true);
});

test("best coupon picks the largest saving", () => {
  assert.equal(bestCoupon(COUPONS, 6000, today).coupon.code, "BIG30");
  assert.equal(bestCoupon(COUPONS, 1200, today).coupon.code, "KICK15");
});

test("UPI validation", () => {
  assert.equal(isValidUpiId("sasi@okhdfc"), true);
  assert.equal(isValidUpiId("fail@upi"), true); // valid format, mocked failure path
  assert.equal(isValidUpiId("not-an-upi"), false);
  assert.equal(isValidUpiId("a@b"), false);
});

test("card validation + network detection", () => {
  assert.equal(detectCardNetwork("4242424242424242"), "Visa");
  assert.equal(detectCardNetwork("5555555555554444"), "Mastercard");
  assert.equal(detectCardNetwork("6070000000000002"), "RuPay");
  const ok = validateCard({ number: "4242 4242 4242 4242", expiry: "12/28", cvv: "123", name: "Sasi Kumar" }, today);
  assert.deepEqual(ok, {});
  const bad = validateCard({ number: "4242 4242 4242 4241", expiry: "01/20", cvv: "12", name: "" }, today);
  assert.ok(bad.number && bad.expiry && bad.cvv && bad.name);
});
