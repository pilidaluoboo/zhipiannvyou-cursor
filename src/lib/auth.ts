import { creem } from "@creem_io/better-auth";
import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { assertCreemTestOnly } from "@/lib/creem";
import { recordCreemBillingEvent } from "@/lib/creem-events";

/**
 * Better Auth（学习/内部测试）
 * - 本阶段：邮箱+密码
 * - 预留：后续可在 socialProviders 增加 google 等 OAuth
 */
function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`缺少 ${name}，请在 .env.local 中配置`);
  }
  return value;
}

const connectionString = requireEnv("DATABASE_URL");

function resolveBaseURL(): string {
  return (
    process.env.BETTER_AUTH_URL?.trim() ||
    process.env.COZE_PROJECT_DOMAIN_DEFAULT?.trim() ||
    "http://localhost:3000"
  );
}

/** 本地 + BETTER_AUTH_URL + 当前 Vercel 部署域名，避免 CSRF/Origin 403 */
function buildTrustedOrigins(baseURL: string): string[] {
  const origins = new Set<string>([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ]);
  try {
    origins.add(new URL(baseURL).origin);
  } catch {
    // ignore invalid BETTER_AUTH_URL
  }
  const vercelHost = process.env.VERCEL_URL?.trim();
  if (vercelHost) {
    origins.add(
      vercelHost.startsWith("http") ? vercelHost : `https://${vercelHost}`
    );
  }
  return [...origins];
}

const baseURL = resolveBaseURL();

assertCreemTestOnly();

const creemApiKey = process.env.CREEM_API_KEY?.trim() || "";
const creemWebhookSecret = process.env.CREEM_WEBHOOK_SECRET?.trim() || "";

export const auth = betterAuth({
  database: new Pool({
    connectionString,
    // Serverless：避免连接堆积；Neon pooler 已在 DATABASE_URL 中
    max: 1,
  }),
  secret: requireEnv("BETTER_AUTH_SECRET"),
  baseURL,
  trustedOrigins: buildTrustedOrigins(baseURL),
  advanced: {
    // Vercel 反向代理下信任 X-Forwarded-*（仅部署在可信平台时开启）
    trustedProxyHeaders: true,
  },
  emailAndPassword: {
    enabled: true,
    // 内部测试阶段：不要求邮箱验证；正式开放前需开启并接邮件服务
    requireEmailVerification: false,
  },
  plugins: [
    creem({
      apiKey: creemApiKey,
      webhookSecret: creemWebhookSecret || undefined,
      // 显式测试模式，禁止用 NODE_ENV 推断正式扣款
      testMode: true,
      persistSubscriptions: true,
      defaultSuccessUrl: "/billing/success",
      onCheckoutCompleted: async (data) => {
        const product = data.product;
        const productId =
          product && typeof product === "object" && "id" in product
            ? String(product.id)
            : "";
        const expected = process.env.CREEM_PRODUCT_ID?.trim() || "";
        const mode = "mode" in data ? String(data.mode) : "";
        if (mode === "prod" || (expected && productId && productId !== expected)) {
          await recordCreemBillingEvent({
            webhookId: data.webhookId ? `${data.webhookId}:rejected` : undefined,
            webhookEventType: mode === "prod" ? "live_mode_event" : "product_mismatch",
            metadata:
              data.metadata && typeof data.metadata === "object"
                ? { referenceId: data.metadata.referenceId }
                : undefined,
          });
        }
      },
      onRefundCreated: async (data) => {
        await recordCreemBillingEvent(data);
      },
      onDisputeCreated: async (data) => {
        await recordCreemBillingEvent(data);
      },
    }),
  ],
  // 预留 Google 等 OAuth：取消注释并配置环境变量即可
  // socialProviders: {
  //   google: {
  //     clientId: process.env.GOOGLE_CLIENT_ID as string,
  //     clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
  //   },
  // },
});

export type Session = typeof auth.$Infer.Session;
