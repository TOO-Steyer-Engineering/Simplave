import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { lookupGraphSubscription } from "@/lib/mail/graph-subscription-lookup.server";
import {
  graphNotificationReason,
  parseGraphNotificationBody,
  parseGraphValidationToken,
} from "@/lib/mail/graph-notification";
import { mailServiceNotifySync } from "@/lib/mail/mail-service-client";

export const dynamic = "force-dynamic";

function graphClientStatesMatch(expected: string, actual: string | null): boolean {
  if (!actual) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(actual, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function handleValidationHandshake(request: NextRequest): Promise<NextResponse | null> {
  const token = parseGraphValidationToken(request.nextUrl);
  if (token == null) return null;
  return new NextResponse(token, {
    status: 200,
    headers: { "content-type": "text/plain" },
  });
}

async function processNotifications(request: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const items = parseGraphNotificationBody(body);
  if (items.length === 0) {
    return NextResponse.json({ error: "no_notifications" }, { status: 400 });
  }

  const syncTargets = new Set<string>();
  let validCount = 0;

  for (const item of items) {
    const lookup = await lookupGraphSubscription(item.subscriptionId);
    if (!lookup) continue;
    if (!graphClientStatesMatch(lookup.clientState, item.clientState)) continue;

    validCount += 1;
    const reason = graphNotificationReason(item.resource);
    syncTargets.add(`${lookup.tenantId}:${lookup.accountId}:${reason}`);
  }

  if (validCount === 0) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  for (const key of syncTargets) {
    const [tenantId, accountId, reason] = key.split(":");
    if (reason !== "mail" && reason !== "calendar") continue;
    try {
      await mailServiceNotifySync({
        tenantId,
        accountId,
        reason,
      });
    } catch (error) {
      console.error("mailServiceNotifySync failed", { tenantId, accountId, reason, error });
    }
  }

  return NextResponse.json({ ok: true }, { status: 202 });
}

export async function GET(request: NextRequest) {
  const handshake = await handleValidationHandshake(request);
  if (handshake) return handshake;
  return NextResponse.json({ error: "method_not_allowed" }, { status: 405 });
}

export async function POST(request: NextRequest) {
  const handshake = await handleValidationHandshake(request);
  if (handshake) return handshake;
  return processNotifications(request);
}
