import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { createClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";

/**
 * Template Preview PDF Route – minimal implementation for route integrity.
 * Full implementation: use getEffectiveCompanyContext, interpolateTokens per D37.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ templateId: string }> }) {
  const { templateId } = await ctx.params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return new NextResponse("Unauthorized", { status: 401 });

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  page.drawText(`Template Preview: ${templateId.slice(0, 8)}...`, {
    x: 50,
    y: 800,
    size: 12,
    font,
  });
  page.drawText("Preview in development.", { x: 50, y: 780, size: 10, font });

  const pdfBytes = await pdfDoc.save();
  return new NextResponse(Buffer.from(pdfBytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="template-preview.pdf"`,
    },
  });
}
