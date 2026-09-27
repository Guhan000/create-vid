export type BillingAccess = {
  blocked: boolean;
  message?: string | null;
  subscriptionId?: string;
  status?: string;
  planId?: string | null;
  interval?: "monthly" | "yearly" | null;
  renewalAt?: string;
  cancelAtPeriodEnd?: boolean;
};
