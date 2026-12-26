import { loadPublicBrandingMedia } from "@/lib/company/branding-public-media.server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await params;
  const object = await loadPublicBrandingMedia(fileId);
  if (!object) return new Response("Not found", { status: 404 });

  return new Response(object.body.stream(), {
    headers: {
      "Content-Type": object.contentType,
      "Cache-Control": "public, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
