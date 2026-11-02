import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * 官方插件这些端点允许客户端传入 customerId / subscriptionId / productId，
 * 不能证明资源属于当前登录用户。统一关闭，改走 /api/billing/*。
 * Webhook 与 has-access-granted 保留。
 */
const BLOCKED_CREEM_ENDPOINTS = new Set([
  "/api/auth/creem/create-checkout",
  "/api/auth/creem/create-portal",
  "/api/auth/creem/cancel-subscription",
  "/api/auth/creem/retrieve-subscription",
  "/api/auth/creem/search-transactions",
]);

export function middleware(request: NextRequest) {
  if (BLOCKED_CREEM_ENDPOINTS.has(request.nextUrl.pathname)) {
    return NextResponse.json(
      { error: "该支付端点已关闭，请使用站内会员接口" },
      { status: 403 }
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/auth/creem/:path*"],
};
