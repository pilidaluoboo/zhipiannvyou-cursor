"use client";

import Link from "next/link";
import { useSession, signOut } from "@/lib/auth-client";

export function AuthBar() {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return (
      <div className="absolute top-4 right-4 text-xs text-gray-400">
        登录状态检查中…
      </div>
    );
  }

  if (session?.user) {
    return (
      <div className="absolute top-4 right-4 flex items-center gap-3 text-sm">
        <span className="text-gray-600 max-w-[160px] truncate" title={session.user.email}>
          {session.user.name || session.user.email}
        </span>
        <Link href="/account" className="text-gray-700 hover:text-gray-900">
          会员
        </Link>
        <button
          type="button"
          className="rounded-lg border border-gray-200 bg-white/80 px-3 py-1.5 text-gray-700 hover:bg-white"
          onClick={() => {
            void signOut();
          }}
        >
          退出
        </button>
      </div>
    );
  }

  return (
    <div className="absolute top-4 right-4 flex items-center gap-2 text-sm">
      <Link href="/account" className="text-gray-600 hover:text-gray-900">
        会员
      </Link>
      <Link
        href="/login"
        className="rounded-lg border border-gray-200 bg-white/80 px-3 py-1.5 text-gray-700 hover:bg-white"
      >
        登录
      </Link>
      <Link
        href="/register"
        className="rounded-lg bg-gray-800 px-3 py-1.5 text-white hover:bg-gray-700"
      >
        注册
      </Link>
    </div>
  );
}
