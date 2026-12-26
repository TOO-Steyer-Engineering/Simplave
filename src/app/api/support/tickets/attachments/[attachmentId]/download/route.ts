import { NextRequest, NextResponse } from "next/server";

import { loadHubConfig } from "@/lib/support/hub-client.server";
import { getSupportAttachmentDownloadUrl } from "@/lib/support/support-tickets.server";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ attachmentId: string }> },
) {
  const { attachmentId } = await context.params;
  const inline = req.nextUrl.searchParams.get("inline") === "1";

  const url = await getSupportAttachmentDownloadUrl(attachmentId);
  if (!url) return NextResponse.json({ error: "not_found" }, { status: 404 });

  if (url.includes("/api/v1/attachments/")) {
    const hubConfig = await loadHubConfig();
    if (!hubConfig) return NextResponse.json({ error: "hub_not_configured" }, { status: 503 });

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${hubConfig.instanceKey}` },
    });
    if (!res.ok) return NextResponse.json({ error: "hub_fetch_failed" }, { status: 502 });

    const buffer = await res.arrayBuffer();
    const contentType = res.headers.get("content-type") ?? "application/octet-stream";
    const contentDisposition = inline
      ? "inline"
      : (res.headers.get("content-disposition") ?? "attachment");
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": contentDisposition,
      },
    });
  }

  return NextResponse.redirect(url);
}
