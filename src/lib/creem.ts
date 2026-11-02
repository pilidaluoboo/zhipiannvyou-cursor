/**
 * 本阶段强制 Creem Test Mode。
 * 不根据 NODE_ENV 切换；CREEM_ENV=live 直接拒绝，避免生产部署误开真实扣款。
 */
export function assertCreemTestOnly(): void {
  const env = process.env.CREEM_ENV?.trim();
  if (env === "live") {
    throw new Error("本阶段禁止 CREEM_ENV=live，不会连接 Creem 正式 API");
  }
  const apiKey = process.env.CREEM_API_KEY?.trim();
  if (apiKey && !apiKey.startsWith("creem_test_")) {
    throw new Error("仅允许 creem_test_ 开头的测试 API Key");
  }
}

export function getCreemConfig() {
  assertCreemTestOnly();
  const apiKey = process.env.CREEM_API_KEY?.trim() || "";
  const productId = process.env.CREEM_PRODUCT_ID?.trim() || "";
  const webhookSecret = process.env.CREEM_WEBHOOK_SECRET?.trim() || "";
  return {
    apiKey,
    productId,
    webhookSecret,
    testMode: true as const,
    checkoutReady: Boolean(apiKey && productId),
  };
}

export const PRO_PRICE_LABEL = "$9.90/月";
