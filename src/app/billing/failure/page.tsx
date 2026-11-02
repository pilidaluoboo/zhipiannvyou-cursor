import Link from "next/link";

export default function BillingFailurePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-amber-50 to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white/80 backdrop-blur border border-white shadow-sm p-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-3">付款未完成</h1>
        <p className="text-sm text-gray-600">
          付款失败、放弃或仍在处理时，都不会开通 Pro。会员身份只根据已验证的订阅状态更新。
        </p>
        <div className="mt-5 flex gap-3 text-sm">
          <Link href="/account" className="rounded-lg bg-gray-800 px-3 py-2 text-white">
            返回会员页
          </Link>
          <Link href="/" className="rounded-lg border border-gray-200 px-3 py-2 text-gray-700">
            返回首页
          </Link>
        </div>
      </div>
    </div>
  );
}
