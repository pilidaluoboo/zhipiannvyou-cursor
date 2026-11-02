import { createPortal } from "@creem_io/better-auth/server";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserBillingProfile } from "@/lib/billing";
import { getCreemConfig } from "@/lib/creem";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const user = session?.user;
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const config = getCreemConfig();
  if (!config.apiKey) {
    return NextResponse.json({ error: "测试支付尚未配置" }, { status: 503 });
  }

  const profile = await getUserBillingProfile(user.id);
  if (!profile.creemCustomerId) {
    return NextResponse.json({ error: "还没有可管理的订阅" }, { status: 404 });
  }

  try {
    const portal = await createPortal(
      { apiKey: config.apiKey, testMode: true },
      profile.creemCustomerId
    );
    return NextResponse.json({ url: portal.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "打开门户失败";
    console.error(`[billing] portal failed: ${message}`);
    return NextResponse.json({ error: "暂时无法打开订阅管理" }, { status: 502 });
  }
}
