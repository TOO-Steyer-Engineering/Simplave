export type GraphNotificationItem = {
  subscriptionId: string;
  clientState: string | null;
  resource: string;
  changeType: string;
};

/** Graph subscription validation handshake query param. */
export function parseGraphValidationToken(url: URL): string | null {
  const token = url.searchParams.get("validationToken");
  if (token == null || token === "") return null;
  return token;
}

/** Parses Microsoft Graph change-notification POST body (`value` array). */
export function parseGraphNotificationBody(body: unknown): GraphNotificationItem[] {
  if (!body || typeof body !== "object") return [];
  const value = (body as { value?: unknown }).value;
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const item = entry as Record<string, unknown>;
    const subscriptionId = String(item.subscriptionId ?? "").trim();
    if (!subscriptionId) return [];

    const rawClientState = item.clientState;
    const clientState =
      rawClientState == null || String(rawClientState).trim() === ""
        ? null
        : String(rawClientState);

    return [
      {
        subscriptionId,
        clientState,
        resource: String(item.resource ?? ""),
        changeType: String(item.changeType ?? ""),
      },
    ];
  });
}

/** Maps Graph resource path to notify-sync reason. */
export function graphNotificationReason(resource: string): "mail" | "calendar" {
  if (/\/Events\//i.test(resource)) return "calendar";
  return "mail";
}
