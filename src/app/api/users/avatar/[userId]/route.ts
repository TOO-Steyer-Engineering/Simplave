import { loadPublicUserAvatar } from "@/lib/user-avatar/public-avatar.server";

function notFound(): Response {
  return new Response("Not found", { status: 404 });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  const { userId } = await params;
  const object = await loadPublicUserAvatar(userId);
  if (!object) return notFound();

  return new Response(object.body.stream(), {
    headers: {
      "Content-Type": object.contentType,
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
