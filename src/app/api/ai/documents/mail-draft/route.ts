import { NextRequest, NextResponse } from "next/server";

import {
  generateDocumentMailDraft,
  type GenerateDocumentMailDraftResult,
} from "@/lib/ai/generate-document-mail-draft";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
): Promise<NextResponse<GenerateDocumentMailDraftResult>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const customerId =
    typeof (body as { customerId?: unknown }).customerId === "string"
      ? (body as { customerId: string }).customerId
      : "";
  const documentId =
    typeof (body as { documentId?: unknown }).documentId === "string"
      ? (body as { documentId: string }).documentId
      : "";
  const documentType = (body as { documentType?: unknown }).documentType;
  const customerName =
    typeof (body as { customerName?: unknown }).customerName === "string"
      ? (body as { customerName: string }).customerName
      : undefined;

  if (!customerId || !documentId) {
    return NextResponse.json({ ok: false, error: "document_required" }, { status: 400 });
  }
  if (documentType !== "invoice" && documentType !== "offer" && documentType !== "order") {
    return NextResponse.json({ ok: false, error: "invalid_document_type" }, { status: 400 });
  }

  const result = await generateDocumentMailDraft({
    customerId,
    documentId,
    documentType,
    customerName,
  });
  if (!result.ok) {
    const status = result.error === "auth" || result.error === "forbidden" ? 403 : 500;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result);
}
