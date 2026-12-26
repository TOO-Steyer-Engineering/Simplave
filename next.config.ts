import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type { NextConfig } from "next";

function resolveProjectRootForTurbopack(): string {
  const fromConfigFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
  const nextPkg = path.join(fromConfigFile, "node_modules", "next", "package.json");
  if (fs.existsSync(nextPkg)) {
    return fromConfigFile;
  }
  const fromCwd = path.resolve(process.cwd());
  if (fs.existsSync(path.join(fromCwd, "node_modules", "next", "package.json"))) {
    return fromCwd;
  }
  return fromConfigFile;
}

// Turbopack must resolve `next` from the repo root; inference can wrongly use `src/app` (App Router dir).
const projectRoot = resolveProjectRootForTurbopack();

function designbookFrameOrigin(): string {
  const raw = process.env.DESIGNBOOK_PUBLIC_URL?.trim();
  if (!raw) return "";
  try {
    const origin = new URL(raw).origin;
    if (!origin || origin === "null") return "";
    return ` ${origin}`;
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  trailingSlash: false,
  serverExternalPackages: ["pg", "@e-invoice-eu/core", "takumi-pdf", "@takumi-rs/helpers", "jsdom"],
  transpilePackages: ["@excalidraw/excalidraw"],
  // Same effective root as `turbopack.root` in dev (see hot-reloader-turbopack: rootPath chain).
  outputFileTracingRoot: projectRoot,
  turbopack: {
    root: projectRoot,
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-icons",
      "date-fns",
      "recharts",
    ],
    serverActions: {
      // Standard ist 1 MB: Bestellungen (oft Scans) und Anhänge sind größer. Dialoge begrenzen
      // Dateien selbst auf 15 MB.
      bodySizeLimit: "25mb",
      // Marketing-Demo-Proxy (:8036) leitet Server Actions an die CRM weiter.
      allowedOrigins: ["localhost:8036", "127.0.0.1:8036"],
    },
  },
  async headers() {
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' http: https: ws: wss: stun: turn:",
      "worker-src 'self' blob:",
      `frame-src 'self' blob:${designbookFrameOrigin()}`,
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      // 'self' statt 'none': das Office-Modul bettet die GenOffice-Editoren
      // unter /genoffice/ als Iframe gleicher Herkunft ein (siehe
      // GenOfficeEditor.tsx). Fremde Seiten bleiben ausgeschlossen, der
      // Klickjacking-Schutz gilt also unverändert.
      "frame-ancestors 'self'",
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value:
              "microphone=(self), camera=(self), display-capture=(self), geolocation=()",
          },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/heute",
        destination: "/today",
        permanent: false,
      },
      {
        source: "/:path+/",
        destination: "/:path+",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    // GoTrue v2 emitiert Recovery-/Invite-Links als SITE_URL/verify (nicht
    // API_EXTERNAL_URL). Ohne Rewrite landet der Klick auf Next.js-404.
    return [
      {
        source: "/favicon.ico",
        destination: "/FavIcon.svg",
      },
      {
        source: "/apple-touch-icon.png",
        destination: "/AppIcon.svg",
      },
      {
        source: "/apple-touch-icon-precomposed.png",
        destination: "/AppIcon.svg",
      },
      {
        source: "/verify",
        destination: "/api/database/auth/v1/verify",
      },
      {
        source: "/auth/v1/:path*",
        destination: "/api/database/auth/v1/:path*",
      },
    ];
  },
};

export default nextConfig;
