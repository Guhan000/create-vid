import type { DbClient, DbMaybe, DbRpc, Row, RpcArgs } from "./client";

// credit_accounts and the credit functions (reserve, refund, refresh).

export async function refreshCreditAccount(db: DbClient, args: RpcArgs<"refresh_credit_account">): Promise<DbRpc<"refresh_credit_account">> {
  return db.rpc("refresh_credit_account", args);
}

export async function refreshDueCreditAccounts(
  db: DbClient, args: RpcArgs<"refresh_due_credit_accounts">, options: { signal?: AbortSignal } = {},
): Promise<DbRpc<"refresh_due_credit_accounts">> {
  const query = db.rpc("refresh_due_credit_accounts", args);
  return options.signal ? query.abortSignal(options.signal) : query;
}

export async function getCreditAccountOwner(db: DbClient, userId: string): Promise<DbMaybe<Pick<Row<"credit_accounts">, "user_id">>> {
  return db.from("credit_accounts").select("user_id").eq("user_id", userId).maybeSingle();
}

export async function getCreditAccount(db: DbClient, userId: string): Promise<DbMaybe<Row<"credit_accounts">>> {
  return db.from("credit_accounts").select("*").eq("user_id", userId).maybeSingle();
}

export async function createGenerationWithCredits(
  db: DbClient, args: RpcArgs<"create_generation_with_credits">,
): Promise<DbRpc<"create_generation_with_credits">> {
  return db.rpc("create_generation_with_credits", args);
}

export async function refundGenerationCredits(db: DbClient, args: RpcArgs<"refund_generation_credits">): Promise<DbRpc<"refund_generation_credits">> {
  return db.rpc("refund_generation_credits", args);
}
