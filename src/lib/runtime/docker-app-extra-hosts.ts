/**
 * Docker-Container auf dem Host erreichen die oeffentliche HTTPS-URL oft nicht:
 * /etc/hosts mappt die Domain auf 127.0.1.1, das im Container kein Caddy hat.
 * host-gateway zeigt auf die Docker-Bridge; Caddy lauscht dort auf :443.
 */
export function dockerPublicAppExtraHosts(publicAppUrl: string | null | undefined): string[] {
  const flags = ["--add-host=host.docker.internal:host-gateway"];
  const raw = (publicAppUrl ?? "").trim();
  if (!raw) return flags;
  try {
    const hostname = new URL(raw).hostname.toLowerCase();
    if (!hostname || hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
      return flags;
    }
    flags.push(`--add-host=${hostname}:host-gateway`);
  } catch {
    return flags;
  }
  return flags;
}
