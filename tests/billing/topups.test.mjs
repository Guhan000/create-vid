import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const stubServerModules = [{
  name: "topup-test-stubs",
  setup(build) {
    build.onResolve({ filter: /^server-only$|^@\/lib\/supabase\/admin$|^@\/lib\/analytics\/(keep-alive|server-capture)$/ }, (args) => ({ path: args.path, namespace: "topup-test" }));
    build.onLoad({ filter: /.*/, namespace: "topup-test" }, () => ({
      contents: "export const createAdminClient = () => { throw new Error('no db in tests'); }; export const keepAlive = () => {}; export const captureServerEvents = async () => {};",
    }));
  },
}];

const topup = await loadScriptModule("lib/billing/topup.ts");
const validation = await loadScriptModule("lib/billing/dodo/validation.ts");
const topups = await loadScriptModule("lib/billing/dodo/topups.ts", stubServerModules);

// --- Amounts: $50 steps from $50 to $500 only ---------------------------------
assert.equal(topup.TOPUP_UNIT_CREDITS, 4000);
assert.equal(topup.TOPUP_UNIT_CENTS, 5000);
assert.deepEqual(topup.topupOptions().map((o) => o.amountUsd), [50, 100, 150, 200, 250, 300, 350, 400, 450, 500]);
assert.deepEqual(topup.topupOptions().map((o) => o.credits), [4000, 8000, 12000, 16000, 20000, 24000, 28000, 32000, 36000, 40000]);
for (const [amount, quantity] of [[50, 1], [100, 2], [200, 4], [500, 10]]) {
  assert.equal(topup.quantityForAmount(amount), quantity, `amount ${amount}`);
}
for (const bad of [0, -50, 25, 75, 550, 1000, 50.5, "50", null, undefined, NaN, Infinity, {}]) {
  assert.equal(topup.quantityForAmount(bad), null, `rejects ${String(bad)}`);
}

// --- Payment validation -------------------------------------------------------
const PRODUCT = "pdt_topup";
const CUSTOMER = "cus_1";
const ROW = { id: "6f1c2d3e-4b5a-4c6d-8e7f-901234567890", user_id: "u1", quantity: 2, amount_cents: 10000 };
const expected = { productId: PRODUCT, unitAmount: 5000, customerId: CUSTOMER, maxUnits: 10 };
const payment = (overrides = {}) => ({
  payment_id: "pay_1", status: "succeeded", refund_status: null, subscription_id: null, subscription_ids: [],
  is_update_payment_method: false, is_multi_subscription: false, currency: "USD",
  product_cart: [{ product_id: PRODUCT, quantity: 2 }], total_amount: 10800, tax: 800,
  customer: { customer_id: CUSTOMER }, metadata: { kind: "topup", creatvid_topup_id: ROW.id },
  created_at: "2026-11-24T10:00:00Z", ...overrides,
});

assert.deepEqual(validation.validateTopupPayment(payment(), ROW, expected), { quantity: 2, amountCents: 10000 });
// A partial refund (owner-issued) still grants; full refunds are reversed elsewhere.
assert.deepEqual(validation.validateTopupPayment(payment({ refund_status: "partial" }), ROW, expected), { quantity: 2, amountCents: 10000 });
const rejects = {
  "not succeeded": { status: "processing" },
  "full refund": { refund_status: "full" },
  "subscription payment": { subscription_id: "sub_1" },
  "multi-subscription ids": { subscription_ids: ["sub_1"] },
  "payment method update": { is_update_payment_method: true },
  "wrong product": { product_cart: [{ product_id: "pdt_plan", quantity: 2 }] },
  "two cart items": { product_cart: [{ product_id: PRODUCT, quantity: 1 }, { product_id: PRODUCT, quantity: 1 }] },
  "empty cart": { product_cart: [] },
  "quantity mismatch": { product_cart: [{ product_id: PRODUCT, quantity: 3 }], total_amount: 15800 },
  "quantity over max": { product_cart: [{ product_id: PRODUCT, quantity: 11 }] },
  "fractional quantity": { product_cart: [{ product_id: PRODUCT, quantity: 1.5 }] },
  "underpaid": { total_amount: 9800 },
  "tax inside the price": { total_amount: 10000 },
  "wrong currency": { currency: "EUR" },
  "wrong customer": { customer: { customer_id: "cus_other" } },
  "metadata mismatch": { metadata: { kind: "topup", creatvid_topup_id: "00000000-0000-4000-8000-000000000000" } },
  "no metadata": { metadata: {} },
};
for (const [label, overrides] of Object.entries(rejects)) {
  assert.throws(() => validation.validateTopupPayment(payment(overrides), ROW, expected), /verified credit top-up/, label);
}
// Row amount must match its quantity too (guards a tampered row).
assert.throws(() => validation.validateTopupPayment(payment(), { ...ROW, amount_cents: 5000 }, expected), /verified credit top-up/);

// --- Product validation -------------------------------------------------------
const product = (price = {}) => ({ product_id: PRODUCT, price: { type: "one_time_price", currency: "USD", price: 5000, tax_inclusive: false, pay_what_you_want: false, purchasing_power_parity: false, discount: 0, ...price } });
validation.validateTopupProduct(product(), PRODUCT, 5000);
for (const bad of [{ type: "recurring_price" }, { price: 4000 }, { currency: "INR" }, { tax_inclusive: true }, { pay_what_you_want: true }, { purchasing_power_parity: true }, { discount: 10 }]) {
  assert.throws(() => validation.validateTopupProduct(product(bad), PRODUCT, 5000), /top-up product/, JSON.stringify(bad));
}

// --- Webhook routing: never throws, plan payments never routed to top-ups ------
delete process.env.DODO_PRODUCT_TOPUP;
assert.equal(topups.isTopupPayment(payment({ metadata: {} })), false, "unset product, no marker");
assert.equal(topups.isTopupPayment(payment()), true, "metadata marker");
assert.equal(topups.isTopupPayment(payment({ metadata: { plan_id: "pro" }, product_cart: [{ product_id: "pdt_plan", quantity: 1 }], subscription_id: "sub_1" })), false, "plan payment");
assert.equal(topups.isTopupPayment(payment({ metadata: {}, product_cart: null })), false, "no cart");
process.env.DODO_PRODUCT_TOPUP = PRODUCT;
assert.equal(topups.isTopupPayment(payment({ metadata: {} })), true, "product match");
assert.equal(topups.isTopupPayment(payment({ metadata: {}, product_cart: [{ product_id: "pdt_plan", quantity: 1 }] })), false, "other product");
delete process.env.DODO_PRODUCT_TOPUP;

console.log("billing top-up tests passed");
