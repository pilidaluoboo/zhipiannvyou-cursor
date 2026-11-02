"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Phase = "checking" | "pro" | "waiting";

export default function BillingSuccessPage() {
  const [phase, setPhase] = useState<Phase>("checking");

  useEffect(() => {
    let stopped = false;
    let attempts = 0;

    const tick = async () => {
      attempts += 1;
      try {
        const res = await fetch("/api/billing/status", { cache: "no-store" });
        const data = await res.json();
        if (stopped) return;
        if (data.plan === "pro") {
          setPhase("pro");
          return;
        }
      } catch {
        // 继续等待签名通知
      }
      if (attempts >= 8) {
        if (!stopped) setPhase("waiting");
        return;
      }
      window.setTimeout(() => {
        void tick();
      }, 2000);
    };

    void tick();
    return () => {
      stopped = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-amber-50 to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white/80 backdrop-blur border border-white shadow-sm p-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-3">支付回跳</h1>
        {phase === "checking" ? (
          <p className="text-sm text-amber-800">确认中。正在等待 Creem 的签名通知，这还不是付款成功。</p>
        ) : null}
        {phase === "waiting" ? (
          <p className="text-sm text-amber-800">
            仍在确认中。打开这个页面本身不会开通 Pro。请稍后到会员页刷新；如果已放弃付款，身份会保持 Free。
          </p>
        ) : null}
        {phase === "pro" ? (
          <p className="text-sm text-gray-700">已收到签名通知，当前账号是 Pro。</p>
        ) : null}
        <div className="mt-5 flex gap-3 text-sm">
          <Link href="/account" className="rounded-lg bg-gray-800 px-3 py-2 text-white">
            查看会员
          </Link>
          <Link href="/" className="rounded-lg border border-gray-200 px-3 py-2 text-gray-700">
            返回首页
          </Link>
        </div>
      </div>
    </div>
  );
}
