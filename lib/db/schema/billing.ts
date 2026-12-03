import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, unique, foreignKey } from "drizzle-orm/sqlite-core";
import { createdAt, isoNow, updatedAt, uuidPk } from "./_shared";
import { user } from "./auth";

/**
 * Credits and billing, ported 1:1 from Supabase (same columns, same keys).
 * Plan ids are checked in TypeScript (`lib/billing`), not in SQL, so the new
 * Studio plans need no migration. Writes to credit tables go through the
 * CreditLedger Durable Object only (M3).
 */
const userRef = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });
const interval = (name: string) => text(name);
const intervalCheck = (n: string, col: unknown) => check(n, sql`${col} is null or ${col} in ('monthly', 'yearly')`);

export const billingPaidTerms = sqliteTable(
  "billing_paid_terms",
  {
    id: uuidPk(),
    userId: userRef(),
    provider: text("provider").notNull(),
    paymentReference: text("payment_reference").notNull(),
    planId: text("plan_id").notNull(),
    billingInterval: interval("billing_interval").notNull(),
    startsAt: text("starts_at").notNull(),
    endsAt: text("ends_at").notNull(),
    monthlyCredits: integer("monthly_credits").notNull(),
    creditSchedule: text("credit_schedule").notNull().default("monthly"),
    revokedAt: text("revoked_at"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("billing_paid_terms_ref_unique").on(t.provider, t.paymentReference),
    intervalCheck("billing_paid_terms_interval_check", t.billingInterval),
    check("billing_paid_terms_range_check", sql`${t.endsAt} > ${t.startsAt}`),
    check("billing_paid_terms_credits_check", sql`${t.monthlyCredits} > 0`),
    check("billing_paid_terms_schedule_check", sql`${t.creditSchedule} in ('monthly', 'upfront')`),
    index("billing_paid_terms_user_idx").on(t.userId),
  ],
);

export const creditPeriods = sqliteTable(
  "credit_periods",
  {
    id: uuidPk(),
    userId: userRef(),
    termId: text("term_id").notNull().references(() => billingPaidTerms.id),
    startsAt: text("starts_at").notNull(),
    endsAt: text("ends_at").notNull(),
    allowance: integer("allowance").notNull(),
    grantedAt: text("granted_at"),
  },
  (t) => [
    unique("credit_periods_term_start_unique").on(t.termId, t.startsAt),
    check("credit_periods_range_check", sql`${t.endsAt} > ${t.startsAt}`),
    check("credit_periods_allowance_check", sql`${t.allowance} > 0`),
    index("credit_periods_user_idx").on(t.userId),
  ],
);

export const creditAccounts = sqliteTable(
  "credit_accounts",
  {
    userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
    balance: integer("balance").notNull().default(0),
    subscriptionBalance: integer("subscription_balance").notNull().default(0),
    planId: text("plan_id"),
    billingInterval: interval("billing_interval"),
    currentPeriodStartedAt: text("current_period_started_at"),
    currentPeriodEndsAt: text("current_period_ends_at"),
    creditPeriodId: text("credit_period_id").references(() => creditPeriods.id),
    /** Optimistic lock: every ledger batch swaps it, so concurrent writers retry (lib/credits). */
    opToken: text("op_token"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("credit_accounts_balance_check", sql`${t.balance} >= 0`),
    check("credit_accounts_sub_balance_check", sql`${t.subscriptionBalance} >= 0 and ${t.subscriptionBalance} <= ${t.balance}`),
    intervalCheck("credit_accounts_interval_check", t.billingInterval),
  ],
);

export const creditTransactions = sqliteTable(
  "credit_transactions",
  {
    id: uuidPk(),
    userId: userRef(),
    amount: integer("amount").notNull(),
    balanceAfter: integer("balance_after").notNull(),
    type: text("type").notNull(),
    source: text("source").notNull(),
    referenceId: text("reference_id"),
    chargeState: text("charge_state"),
    description: text("description").notNull().default(""),
    metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    createdAt: createdAt(),
  },
  (t) => [
    check("credit_transactions_balance_check", sql`${t.balanceAfter} >= 0`),
    check("credit_transactions_type_check", sql`${t.type} in ('grant', 'debit', 'refund', 'adjustment')`),
    check("credit_transactions_charge_check", sql`${t.chargeState} is null or ${t.chargeState} in ('reserved', 'settled', 'refunded')`),
    index("credit_transactions_user_idx").on(t.userId, t.createdAt),
    index("credit_transactions_ref_idx").on(t.referenceId),
  ],
);

export const billingCustomers = sqliteTable(
  "billing_customers",
  {
    provider: text("provider").notNull(),
    userId: userRef(),
    customerId: text("customer_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.provider, t.userId] }),
    unique("billing_customers_customer_unique").on(t.provider, t.customerId),
    unique("billing_customers_triple_unique").on(t.provider, t.userId, t.customerId),
  ],
);

export const billingCheckoutAttempts = sqliteTable(
  "billing_checkout_attempts",
  {
    provider: text("provider").notNull(),
    userId: userRef(),
    requestId: text("request_id").notNull().$defaultFn(() => crypto.randomUUID()),
    productId: text("product_id").notNull(),
    sessionId: text("session_id"),
    checkoutUrl: text("checkout_url"),
    expiresAt: text("expires_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.provider, t.userId] })],
);

export const billingSubscriptions = sqliteTable(
  "billing_subscriptions",
  {
    provider: text("provider").notNull(),
    subscriptionId: text("subscription_id").notNull(),
    userId: userRef(),
    customerId: text("customer_id").notNull(),
    productId: text("product_id").notNull(),
    planId: text("plan_id"),
    billingInterval: interval("billing_interval"),
    status: text("status").notNull(),
    cancelAtPeriodEnd: integer("cancel_at_period_end", { mode: "boolean" }).notNull().default(false),
    periodStart: text("period_start").notNull(),
    periodEnd: text("period_end").notNull(),
    lastPaidAt: text("last_paid_at"),
    lastFailedAt: text("last_failed_at"),
    observedAt: text("observed_at").notNull().default(isoNow),
  },
  (t) => [
    primaryKey({ columns: [t.provider, t.subscriptionId] }),
    foreignKey({ columns: [t.provider, t.userId, t.customerId], foreignColumns: [billingCustomers.provider, billingCustomers.userId, billingCustomers.customerId] }),
    intervalCheck("billing_subscriptions_interval_check", t.billingInterval),
    index("billing_subscriptions_user_idx").on(t.userId),
  ],
);

export const billingWebhookEvents = sqliteTable(
  "billing_webhook_events",
  {
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    eventType: text("event_type").notNull(),
    processedAt: text("processed_at").notNull().default(isoNow),
  },
  (t) => [primaryKey({ columns: [t.provider, t.eventId] })],
);

export const billingPaymentReversals = sqliteTable(
  "billing_payment_reversals",
  {
    provider: text("provider").notNull(),
    paymentId: text("payment_id").notNull(),
    reason: text("reason").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.provider, t.paymentId] })],
);

export const billingPlanChanges = sqliteTable(
  "billing_plan_changes",
  {
    id: uuidPk(),
    provider: text("provider").notNull(),
    subscriptionId: text("subscription_id").notNull(),
    userId: userRef(),
    termId: text("term_id").notNull().references(() => billingPaidTerms.id),
    fromPlanId: text("from_plan_id").notNull(),
    toPlanId: text("to_plan_id").notNull(),
    productId: text("product_id").notNull(),
    billingInterval: interval("billing_interval").notNull(),
    amount: integer("amount").notNull(),
    status: text("status").notNull().default("pending"),
    paymentId: text("payment_id"),
    paymentUrl: text("payment_url"),
    providerPeriodStart: text("provider_period_start"),
    providerPeriodEnd: text("provider_period_end"),
    expiresAt: text("expires_at").notNull(),
    createdAt: createdAt(),
    appliedAt: text("applied_at"),
  },
  (t) => [
    unique("billing_plan_changes_payment_unique").on(t.provider, t.paymentId),
    foreignKey({ columns: [t.provider, t.subscriptionId], foreignColumns: [billingSubscriptions.provider, billingSubscriptions.subscriptionId] }),
    intervalCheck("billing_plan_changes_interval_check", t.billingInterval),
    check("billing_plan_changes_amount_check", sql`${t.amount} > 0`),
    check("billing_plan_changes_status_check", sql`${t.status} in ('pending', 'applied', 'closed')`),
  ],
);

export const billingTopups = sqliteTable(
  "billing_topups",
  {
    id: uuidPk(),
    provider: text("provider").notNull(),
    userId: userRef(),
    quantity: integer("quantity").notNull(),
    credits: integer("credits").notNull(),
    amountCents: integer("amount_cents").notNull(),
    status: text("status").notNull().default("pending"),
    sessionId: text("session_id"),
    checkoutUrl: text("checkout_url"),
    paymentId: text("payment_id"),
    clawedBack: integer("clawed_back"),
    createdAt: createdAt(),
    expiresAt: text("expires_at").notNull(),
    grantedAt: text("granted_at"),
    reversedAt: text("reversed_at"),
  },
  (t) => [
    unique("billing_topups_payment_unique").on(t.provider, t.paymentId),
    unique("billing_topups_session_unique").on(t.provider, t.sessionId),
    check("billing_topups_quantity_check", sql`${t.quantity} between 1 and 10`),
    check("billing_topups_credits_check", sql`${t.credits} = ${t.quantity} * 4000`),
    check("billing_topups_amount_check", sql`${t.amountCents} = ${t.quantity} * 5000`),
    check("billing_topups_status_check", sql`${t.status} in ('pending', 'superseded', 'closed', 'granted', 'reversed')`),
    check("billing_topups_clawback_check", sql`${t.clawedBack} is null or ${t.clawedBack} >= 0`),
  ],
);

export const referralAttributions = sqliteTable(
  "referral_attributions",
  {
    userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("affonso"),
    referralId: text("referral_id").notNull(),
    source: text("source").notNull(),
    capturedAt: text("captured_at").notNull().default(isoNow),
    signupReportedAt: text("signup_reported_at"),
  },
  (t) => [
    check("referral_attributions_provider_check", sql`${t.provider} in ('affonso')`),
    check("referral_attributions_source_check", sql`${t.source} in ('signup', 'checkout')`),
    check("referral_attributions_id_check", sql`length(${t.referralId}) between 1 and 128`),
  ],
);
