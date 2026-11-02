import { getPool } from "@/lib/db";
import { getCreemConfig } from "@/lib/creem";

export type SubscriptionRow = {
  id: string;
  productId: string;
  referenceId: string;
  creemCustomerId: string | null;
  creemSubscriptionId: string | null;
  creemOrderId: string | null;
  status: string;
  periodStart: Date | null;
  periodEnd: Date | null;
  cancelAtPeriodEnd: boolean | null;
};

const ENTITLED = new Set(["active", "trialing", "paid"]);

export function grantsPro(row: SubscriptionRow, productId: string, now = new Date()): boolean {
  if (!productId || row.productId !== productId) return false;
  const status = row.status.toLowerCase();
  if (ENTITLED.has(status)) return true;
  if (status === "scheduled_cancel" && row.periodEnd && row.periodEnd.getTime() > now.getTime()) {
    return true;
  }
  return false;
}

export async function listUserSubscriptions(userId: string): Promise<SubscriptionRow[]> {
  const result = await getPool().query<SubscriptionRow>(
    `SELECT id, "productId", "referenceId", "creemCustomerId", "creemSubscriptionId",
            "creemOrderId", status, "periodStart", "periodEnd", "cancelAtPeriodEnd"
     FROM creem_subscription
     WHERE "referenceId" = $1
     ORDER BY "periodEnd" DESC NULLS LAST`,
    [userId]
  );
  return result.rows;
}

export async function getUserBillingProfile(userId: string): Promise<{
  creemCustomerId: string | null;
  hadTrial: boolean;
}> {
  const result = await getPool().query<{ creemCustomerId: string | null; hadTrial: boolean | null }>(
    `SELECT "creemCustomerId", "hadTrial" FROM "user" WHERE id = $1`,
    [userId]
  );
  const row = result.rows[0];
  return {
    creemCustomerId: row?.creemCustomerId ?? null,
    hadTrial: row?.hadTrial === true,
  };
}

export async function getMembership(userId: string) {
  const { productId } = getCreemConfig();
  const rows = await listUserSubscriptions(userId);
  const mine = rows.filter((row) => row.productId === productId);
  const pro = mine.find((row) => grantsPro(row, productId)) ?? null;
  const pending = mine.find((row) => row.status.toLowerCase() === "pending") ?? null;
  return {
    productId,
    plan: pro ? ("pro" as const) : ("free" as const),
    subscription: pro ?? pending,
    confirming: !pro && Boolean(pending),
  };
}
