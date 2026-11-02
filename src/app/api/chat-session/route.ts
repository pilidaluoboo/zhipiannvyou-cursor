import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { userScopedDeviceId } from "@/lib/auth-device";
import { outboundFetch } from "@/lib/outbound-fetch";

export const maxDuration = 30;

function getStoreConfig() {
  const baseUrl = (
    process.env.CHAT_STORE_URL?.trim() ||
    "https://zhipiannvyou-chat-store.zhipiannvyou.workers.dev"
  ).replace(/\/$/, "");
  const secret = process.env.CHAT_STORE_SECRET?.trim();
  if (!secret) {
    throw new Error("缺少 CHAT_STORE_SECRET");
  }
  return { baseUrl, secret };
}

function storeHeaders(secret: string): HeadersInit {
  return {
    "Content-Type": "application/json",
    "x-chat-store-secret": secret,
  };
}

/**
 * 已登录：强制使用 u_<userId>，忽略客户端伪造的他人 deviceId。
 * 未登录：继续使用客户端匿名 deviceId（演示模式）。
 */
async function resolveDeviceId(
  request: NextRequest,
  clientDeviceId: string
): Promise<{ deviceId: string; userId?: string } | { error: string; status: number }> {
  let userId: string | undefined;
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    userId = session?.user?.id;
  } catch {
    // Neon/Auth DB 不可用：已登录客户端会带 u_* deviceId → 503；纯匿名请求降级继续
    if (clientDeviceId.startsWith("u_")) {
      return { error: "登录状态校验失败，请稍后重试", status: 503 };
    }
  }

  if (userId) {
    return { deviceId: userScopedDeviceId(userId), userId };
  }

  if (!clientDeviceId) {
    return { error: "缺少 deviceId 或 girlfriendId", status: 400 };
  }

  // 匿名不得冒充登录用户命名空间
  if (clientDeviceId.startsWith("u_")) {
    return { error: "无权访问该会话", status: 403 };
  }

  return { deviceId: clientDeviceId };
}

export async function GET(request: NextRequest) {
  try {
    const clientDeviceId =
      request.nextUrl.searchParams.get("deviceId")?.trim() || "";
    const girlfriendId =
      request.nextUrl.searchParams.get("girlfriendId")?.trim() || "";
    if (!girlfriendId) {
      return NextResponse.json(
        { error: "缺少 deviceId 或 girlfriendId" },
        { status: 400 }
      );
    }

    const resolved = await resolveDeviceId(request, clientDeviceId);
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status }
      );
    }

    const { baseUrl, secret } = getStoreConfig();
    const url = new URL(`${baseUrl}/session`);
    url.searchParams.set("deviceId", resolved.deviceId);
    url.searchParams.set("girlfriendId", girlfriendId);

    const upstream = await outboundFetch(url.toString(), {
      method: "GET",
      headers: storeHeaders(secret),
      retries: 2,
    });
    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "加载聊天记录失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const clientDeviceId =
      typeof body.deviceId === "string" ? body.deviceId.trim() : "";
    const girlfriendId =
      typeof body.girlfriendId === "string" ? body.girlfriendId.trim() : "";
    if (!girlfriendId || !body.session) {
      return NextResponse.json({ error: "缺少必要参数" }, { status: 400 });
    }

    const resolved = await resolveDeviceId(request, clientDeviceId);
    if ("error" in resolved) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status }
      );
    }

    const { baseUrl, secret } = getStoreConfig();
    const upstream = await outboundFetch(`${baseUrl}/session`, {
      method: "PUT",
      headers: storeHeaders(secret),
      body: JSON.stringify({
        deviceId: resolved.deviceId,
        girlfriendId,
        session: body.session,
      }),
      retries: 2,
    });
    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "保存聊天记录失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
