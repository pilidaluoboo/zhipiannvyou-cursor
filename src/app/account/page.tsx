"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type BillingStatus = {
  authenticated: boolean;
  plan: "anonymous" | "free" | "pro";
  confirming?: boolean;
  priceLabel: string;
  status?: string | null;
  periodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
};

const STATUS_LABEL: Record<string, string> = {
  active: "生效中",
  trialing: "试用中",
  paid: "已支付",
  pending: "确认中",
  scheduled_cancel: "已取消自动续费",
  canceled: "已结束",
  expired: "已到期",
  past_due: "扣款失败",
  unpaid: "未支付",
  paused: "已暂停",
};

export default function AccountPage() {
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"checkout" | "portal" | "cancel" | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/billing/status", { cache: "no-store" });
    const data = (await res.json()) as BillingStatus;
    setStatus(data);
  }, []);

  useEffect(() => {
    void load().catch(() => setError("暂时无法读取会员状态"));
  }, [load]);

  const upgrade = async () => {
    setError("");
    setBusy("checkout");
    try {
      const res = await fetch("/api/billing/checkout", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "无法创建支付");
        return;
      }
      if (typeof data.url === "string") {
        window.location.assign(data.url);
      }
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setBusy(null);
    }
  };

  const openPortal = async () => {
    setError("");
    setBusy("portal");
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "无法打开订阅管理");
        return;
      }
      if (typeof data.url === "string") {
        window.location.assign(data.url);
      }
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setBusy(null);
    }
  };

  const cancelRenewal = async () => {
    setError("");
    setBusy("cancel");
    try {
      const res = await fetch("/api/billing/cancel", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "取消失败");
        return;
      }
      setError(data.message || "已提交，等待确认");
      await load();
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setBusy(null);
    }
  };

  const periodText = status?.periodEnd
    ? new Date(status.periodEnd).toLocaleString("zh-CN", { hour12: false })
    : "—";

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-amber-50 to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white/80 backdrop-blur border border-white shadow-sm p-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">会员</h1>
        <p className="text-sm text-gray-500 mb-5">
          测试模式，不会真实扣款。Pro 目前只表示订阅身份，聊天和自拍权益与免费用户相同。
        </p>

        {!status ? (
          <p className="text-sm text-gray-400">正在读取会员状态…</p>
        ) : !status.authenticated ? (
          <div className="space-y-3 text-sm text-gray-600">
            <p>登录后才能升级 Pro。</p>
            <div className="flex gap-3">
              <Link href="/login" className="rounded-lg bg-gray-800 px-3 py-2 text-white">
                登录
              </Link>
              <Link href="/register" className="rounded-lg border border-gray-200 px-3 py-2">
                注册
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-gray-700">
            <div className="flex items-center justify-between">
              <span>当前身份</span>
              <span className="rounded-full bg-gray-900 px-3 py-1 text-xs text-white">
                {status.plan === "pro" ? "Pro" : "Free"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>测试价格</span>
              <span>{status.priceLabel}</span>
            </div>
            {status.confirming ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
                支付结果确认中。在收到 Creem 签名通知前，不会显示为 Pro。
              </p>
            ) : null}
            {status.plan === "pro" || status.status ? (
              <>
                <div className="flex items-center justify-between">
                  <span>订阅状态</span>
                  <span>{STATUS_LABEL[status.status || ""] || status.status || "—"}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span>本周期结束</span>
                  <span className="text-right">{periodText}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>取消自动续费</span>
                  <span>{status.cancelAtPeriodEnd ? "是，周期结束后恢复 Free" : "否"}</span>
                </div>
              </>
            ) : (
              <p className="text-gray-500">尚未订阅。升级后仍可使用现有的四位角色、聊天、亲密度和自拍。</p>
            )}

            {status.plan !== "pro" ? (
              <button
                type="button"
                onClick={() => void upgrade()}
                disabled={busy !== null}
                className="w-full rounded-lg bg-gray-800 px-3 py-2 text-white disabled:opacity-50"
              >
                {busy === "checkout" ? "正在前往支付…" : `升级 Pro（${status.priceLabel}）`}
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void openPortal()}
                  disabled={busy !== null}
                  className="flex-1 rounded-lg bg-gray-800 px-3 py-2 text-white disabled:opacity-50"
                >
                  {busy === "portal" ? "打开中…" : "管理订阅"}
                </button>
                <button
                  type="button"
                  onClick={() => void cancelRenewal()}
                  disabled={busy !== null || status.cancelAtPeriodEnd}
                  className="flex-1 rounded-lg border border-gray-200 px-3 py-2 disabled:opacity-50"
                >
                  {busy === "cancel" ? "提交中…" : "取消自动续费"}
                </button>
              </div>
            )}
          </div>
        )}

        {error ? <p className="mt-4 text-sm text-rose-600">{error}</p> : null}
        <p className="mt-6 text-sm">
          <Link href="/" className="text-gray-500 hover:text-gray-800">
            返回首页
          </Link>
        </p>
      </div>
    </div>
  );
}
