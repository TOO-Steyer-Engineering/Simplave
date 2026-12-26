import { NextRequest, NextResponse } from "next/server";

import {
  resolveDunningCustomer,
  type ResolveDunningCustomerResult,
} from "@/lib/ai/resolve-dunning-customer.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest): Promise<NextResponse<ResolveDunningCustomerResult>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "name_required" }, { status: 400 });
  }

  const customerName =
    typeof (body as { customerName?: unknown }).customerName === "string"
      ? (body as { customerName: string }).customerName
      : "";

  const result = await resolveDunningCustomer(customerName);
  if (!result.ok) {
    const status =
      result.error === "auth"
        ? 401
        : result.error === "forbidden"
          ? 403
          : result.error === "no_tenant"
            ? 400
            : 200;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result);
}
