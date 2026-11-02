import { validateWebhookSignature } from "@creem_io/better-auth/server";
import { toNextJsHandler } from "better-auth/next-js";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

const handler = toNextJsHandler(auth);

/**
 * 官方插件会拒绝错误签名，但在当前 Better Auth 版本里错误响应仍是 HTTP 200。
 * 先在更具体的路由上返回 400，通过后再交给插件做验签和持久化。
 */
export async function POST(request: NextRequest) {
  const payload = await request.text();
  const signature = request.headers.get("creem-signature");
  const secret = process.env.CREEM_WEBHOOK_SECRET?.trim();
  const valid = Boolean(
    secret && (await validateWebhookSignature(payload, signature, secret))
  );
  if (!valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const replay = new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: payload,
  });
  return handler.POST(replay);
}
