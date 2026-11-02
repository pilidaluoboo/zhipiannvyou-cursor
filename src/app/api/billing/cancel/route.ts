import { cancelSubscription } from "@creem_io/better-auth/server";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getMembership } from "@/lib/billing";
import { getCreemConfig } from "@/lib/creem";

export const runtime = "nodejs";

/**
 * 只取消当前登录用户、当前测试产品的订阅。
 * 忽略客户端传入的任何 subscription id。
 * 本地状态仍以随后的签名 Webhook 为准。
 */
export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const user = session?.user;
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const membership = await getMembership(user.id);
  const subscriptionId = membership.subscription?.creemSubscriptionId;
  if (membership.plan !== "pro" || !subscriptionId) {
    return NextResponse.json({ error: "没有可取消的 Pro 订阅" }, { status: 404 });
  }

  const config = getCreemConfig();
  if (!config.apiKey) {
    return NextResponse.json({ error: "测试支付尚未配置" }, { status: 503 });
  }
  if (membership.subscription?.cancelAtPeriodEnd) {
    return NextResponse.json({ error: "已安排在当前周期结束后取消" }, { status: 409 });
  }

  try {
    await cancelSubscription({ apiKey: config.apiKey, testMode: true }, subscriptionId);
    return NextResponse.json({
      pendingConfirmation: true,
      message: "已向 Creem 提交取消自动续费，状态以签名 Webhook 确认为准",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "取消失败";
    console.error(`[billing] cancel failed: ${message}`);
    return NextResponse.json({ error: "取消请求失败，请稍后重试" }, { status: 502 });
  }
}
