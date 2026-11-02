import { getPool } from "@/lib/db";

type BillingEvent = {
  webhookId?: string;
  webhookEventType?: string;
  metadata?: { referenceId?: string | number | null };
};

/** 记录退款/争议等插件不会落库的事件。重复 webhookId 不新增行。 */
export async function recordCreemBillingEvent(data: BillingEvent): Promise<void> {
  if (!data.webhookId || !data.webhookEventType) return;
  const referenceId =
    typeof data.metadata?.referenceId === "string" ? data.metadata.referenceId : null;
  try {
    await getPool().query(
      `INSERT INTO creem_billing_event (id, "eventType", "referenceId", "createdAt")
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (id) DO NOTHING`,
      [data.webhookId, data.webhookEventType, referenceId]
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[creem] 记录账单事件失败: ${message}`);
  }
}
