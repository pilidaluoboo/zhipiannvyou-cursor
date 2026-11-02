"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { signUp } from "@/lib/auth-client";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await signUp.email({
        name: name.trim() || email.trim().split("@")[0] || "用户",
        email: email.trim(),
        password,
      });
      if (res.error) {
        setError(res.error.message || "注册失败");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-amber-50 to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white/80 backdrop-blur border border-white shadow-sm p-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">注册</h1>
        <p className="text-sm text-gray-500 mb-6">
          仅供受保护环境内部测试。暂不发送验证邮件；正式开放前需补齐验证与防滥用。
        </p>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">昵称</label>
            <input
              type="text"
              autoComplete="nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-rose-300"
              placeholder="可选"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">邮箱</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-rose-300"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">密码</label>
            <input
              type="password"
              required
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-rose-300"
              placeholder="至少 8 位"
            />
          </div>
          {error ? <p className="text-sm text-red-500">{error}</p> : null}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-gray-800 py-2.5 text-sm text-white hover:bg-gray-700 disabled:opacity-50"
          >
            {loading ? "注册中…" : "注册并登录"}
          </button>
        </form>
        <p className="mt-4 text-sm text-gray-500">
          已有账号？{" "}
          <Link href="/login" className="text-rose-600 hover:underline">
            登录
          </Link>
          {" · "}
          <Link href="/" className="text-gray-600 hover:underline">
            返回首页
          </Link>
        </p>
      </div>
    </div>
  );
}