import { NextResponse } from "next/server";
import { Routes } from "@/lib/routes";

export const dynamic = "force-dynamic";

/**
 * Post-Closure 03b: Alias für JSON-Export-Pfad gemäß Doku/JSON-Bezeichner
 * `/dashboard/finance/vendor-payment-runs/[runId]/export.json` → kanonische Route.
 */
export async function GET(req: Request, ctx: { params: Promise<{ runId: string }> }) {
  const { runId } = await ctx.params;
  const target = new URL(req.url);
  target.pathname = `${Routes.finance.vendorPaymentRun(runId)}/export.json`;
  return NextResponse.redirect(target, 308);
}
