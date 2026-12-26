const TICKET_PATH = /^\/support\/tickets\/([^/]+)$/;

export function parseSupportTicketHref(href: string | null | undefined): string | null {
  if (!href) return null;
  try {
    const path = href.startsWith("http://") || href.startsWith("https://")
      ? new URL(href).pathname
      : href.split("?")[0].split("#")[0];
    const match = path.match(TICKET_PATH);
    const id = match?.[1];
    if (!id || id === "new") return null;
    return id;
  } catch {
    return null;
  }
}
