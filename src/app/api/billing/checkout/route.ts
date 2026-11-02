import { createCheckout } from "@creem_io/better-auth/server";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getMembership, getUserBillingProfile } from "@/lib/billing";
import { getCreemConfig } from "@/lib/creem";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const user = session?.user;
  if (!user) {
    return NextResponse.json({ error: "请先登录后再升级" }, { status: 401 });
  }

  const config = getCreemConfig();
  if (!config.checkoutReady) {
    return NextResponse.json(
      { error: "测试支付尚未配置，请在服务端设置 CREEM_API_KEY 与 CREEM_PRODUCT_ID" },
      { status: 503 }
    );
  }

  const membership = await getMembership(user.id);
  if (membership.plan === "pro") {
    return NextResponse.json(
      { error: "当前账号已是 Pro，无需重复订阅" },
      { status: 409 }
    );
  }

  const profile = await getUserBillingProfile(user.id);
  const origin = process.env.BETTER_AUTH_URL?.trim() || new URL(request.url).origin;

  try {
    const checkout = await createCheckout(
      { apiKey: config.apiKey, testMode: true },
      {
        productId: config.productId,
        requestId: `pro:${user.id}`,
        customer: { email: user.email },
        successUrl: `${origin}/billing/success`,
        metadata: { referenceId: user.id },
        skipTrial: profile.hadTrial,
      }
    );
    return NextResponse.json({ url: checkout.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "创建支付失败";
    console.error(`[billing] checkout failed: ${message}`);
    return NextResponse.json({ error: "创建测试支付失败，请稍后重试" }, { status: 502 });
  }
}
