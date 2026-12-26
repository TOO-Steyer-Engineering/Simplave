import "server-only";

import fs from "node:fs/promises";
import path from "node:path";
import {
  getBrandingAssetUrl,
  loadBranding,
} from "@/app/(main)/company/branding/actions";

const DEFAULT_ICON_RELATIVE = "/FavIcon.svg";

export async function serveN8nBrandIconResponse(): Promise<Response> {
  const { branding } = await loadBranding();
  if (branding?.favicon_file_id) {
    const signedUrl = await getBrandingAssetUrl(branding.favicon_file_id);
    if (signedUrl) {
      try {
        const upstream = await fetch(signedUrl, { cache: "no-store" });
        if (upstream.ok && upstream.body) {
          const contentType = upstream.headers.get("content-type") ?? "image/png";
          return new Response(upstream.body, {
            headers: {
              "content-type": contentType,
              "cache-control": "private, max-age=3600",
            },
          });
        }
      } catch {
        // Fallback auf integriertes App-Favicon.
      }
    }
  }

  const filePath = path.join(process.cwd(), "public", DEFAULT_ICON_RELATIVE.replace(/^\//u, ""));
  const buffer = await fs.readFile(filePath);
  const contentType = filePath.endsWith(".svg") ? "image/svg+xml" : "image/png";
  return new Response(buffer, {
    headers: {
      "content-type": contentType,
      "cache-control": "public, max-age=86400",
    },
  });
}
