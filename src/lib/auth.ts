import { betterAuth } from "better-auth";
import { Pool } from "pg";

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

export const auth = betterAuth({
  database: new Pool({
    connectionString,
  }),
  secret: requireEnv("BETTER_AUTH_SECRET"),
  baseURL:
    process.env.BETTER_AUTH_URL?.trim() ||
    process.env.COZE_PROJECT_DOMAIN_DEFAULT?.trim() ||
    "http://localhost:3000",
  trustedOrigins: [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ],
  emailAndPassword: {
    enabled: true,
    // 内部测试阶段：不要求邮箱验证；正式开放前需开启并接邮件服务
    requireEmailVerification: false,
  },
  // 预留 Google 等 OAuth：取消注释并配置环境变量即可
  // socialProviders: {
  //   google: {
  //     clientId: process.env.GOOGLE_CLIENT_ID as string,
  //     clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
  //   },
  // },
});

export type Session = typeof auth.$Infer.Session;
