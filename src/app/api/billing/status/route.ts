import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getMembership } from "@/lib/billing";
import { PRO_PRICE_LABEL } from "@/lib/creem";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const user = session?.user;
  if (!user) {
    return NextResponse.json({
      authenticated: false,
      plan: "anonymous",
      priceLabel: PRO_PRICE_LABEL,
    });
  }

  const membership = await getMembership(user.id);
  const sub = membership.subscription;
  return NextResponse.json({
    authenticated: true,
    plan: membership.plan,
    confirming: membership.confirming,
    priceLabel: PRO_PRICE_LABEL,
    status: sub?.status ?? null,
    periodEnd: sub?.periodEnd ? sub.periodEnd.toISOString() : null,
    cancelAtPeriodEnd: sub?.cancelAtPeriodEnd === true,
  });
}
