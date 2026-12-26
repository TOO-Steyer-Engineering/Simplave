import { headers } from "next/headers";

export type SupportTicketDiagnostics = Record<string, unknown>;

export async function buildSupportTicketDiagnostics(
  tenantId: string,
  userEmail: string | null,
): Promise<SupportTicketDiagnostics> {
  const h = await headers();
  return {
    tenant_id: tenantId,
    user_email: userEmail,
    environment: process.env.NODE_ENV ?? "production",
    app_version: process.env.NEXT_PUBLIC_APP_VERSION ?? process.env.npm_package_version ?? "—",
    build_id: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? process.env.GIT_COMMIT ?? "—",
    host_mode: process.env.EASYERP_HOST_MODE ?? "managed",
    user_agent: h.get("user-agent") ?? "—",
    forwarded_host: h.get("x-forwarded-host") ?? h.get("host") ?? "—",
    timezone: "Europe/Berlin",
    captured_at: new Date().toISOString(),
  };
}
