import { loadPublicBrandingLogo } from "@/lib/company/branding-public-media.server";

function notFound(): Response {
  return new Response("Not found", { status: 404 });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ tenantId: string }> },
) {
  const { tenantId } = await params;
  const object = await loadPublicBrandingLogo(tenantId);
  if (!object) return notFound();

  const headers: Record<string, string> = {
    "Content-Type": object.contentType,
    "Cache-Control": "public, max-age=300",
    "X-Content-Type-Options": "nosniff",
  };
  if (object.contentType === "image/svg+xml") {
    headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
  }

  return new Response(object.body.stream(), { headers });
}
