/**
 * Eine Adressstelle fuer `/api/files/*` im Browser.
 *
 * `GET` und `DELETE` ueber die Abfragezeichenkette, `POST` und `PATCH` ueber
 * den JSON-Koerper. Ein `fetch`, das nicht zustande kommt, ist derselbe Code
 * wie ein nicht erreichbarer Dienst.
 */

export const FILES_OFFLINE_CODE = "ocis_unavailable";
export const FILES_UNKNOWN_CODE = "unknown";

export type FilesResult<T> = { ok: true; data: T } | { ok: false; code: string };

export async function filesRequest<T>(input: string, init?: RequestInit): Promise<FilesResult<T>> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch {
    return { ok: false, code: FILES_OFFLINE_CODE };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const code = (payload as { error?: unknown } | null)?.error;
    return { ok: false, code: typeof code === "string" ? code : FILES_UNKNOWN_CODE };
  }
  return { ok: true, data: payload as T };
}

export function targetQuery(driveId: string, path: string): string {
  return `driveId=${encodeURIComponent(driveId)}&path=${encodeURIComponent(path)}`;
}

export const jsonInit = (method: "POST" | "PATCH", body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
