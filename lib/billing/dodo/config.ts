import "server-only";
import DodoPayments from "dodopayments";
import { BILLING_PLANS, type BillingInterval, type BillingPlanId } from "../credits";

export class BillingConfigurationError extends Error {}
export function dodoConfig() {
  const environment = process.env.DODO_PAYMENTS_ENVIRONMENT ?? "test_mode";
  if (environment !== "test_mode" && environment !== "live_mode") throw new BillingConfigurationError("Invalid Dodo environment.");
  const bearerToken = process.env.DODO_PAYMENTS_API_KEY;
  const webhookKey = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  const siteUrl = process.env.APP_URL;
  if (!bearerToken || !webhookKey || !siteUrl) throw new BillingConfigurationError("Dodo checkout has not been configured.");
  const url = new URL(siteUrl);
  if (url.username || url.password || (url.protocol !== "https:" && !(environment === "test_mode" && url.protocol === "http:" && url.hostname === "localhost"))) {
    throw new BillingConfigurationError("APP_URL must be your HTTPS site URL.");
  }
  return { environment: environment as "test_mode" | "live_mode", bearerToken, webhookKey, origin: url.origin, provider: `dodo:${environment}` };
}
export function dodoClient() {
  const { environment, bearerToken, webhookKey } = dodoConfig();
  return new DodoPayments({ environment, bearerToken, webhookKey, timeout: 6_000, maxRetries: 0 });
}
export function dodoProducts() {
  const products = BILLING_PLANS.flatMap(plan => (["monthly", "yearly"] as const).map(interval => ({
    planId: plan.id, interval,
    productId: process.env[`DODO_PRODUCT_${plan.id.toUpperCase()}_${interval.toUpperCase()}`]?.trim(),
    amount: Math.round((interval === "monthly" ? plan.monthlyPrice : plan.annualMonthlyPrice * 12) * 100),
  })));
  const ids = products.flatMap(p => p.productId ? [p.productId] : []);
  if (new Set(ids).size !== ids.length) throw new BillingConfigurationError("Dodo product IDs must be unique for each plan and interval.");
  return products;
}
export function dodoProduct(planId: BillingPlanId, interval: BillingInterval) {
  const product = dodoProducts().find(p => p.planId === planId && p.interval === interval);
  if (!product?.productId) throw new BillingConfigurationError("This Dodo product has not been configured.");
  return { ...product, productId: product.productId };
}
