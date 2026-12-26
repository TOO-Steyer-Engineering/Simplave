/**
 * Nutzerfreundliche Texte für Schema-/DB-Installationsfehler.
 * Rohe Node-/libpq-Codes (ECONNRESET, …) dürfen nicht in der UI landen.
 */

const DEFAULT_MESSAGE =
  "Die Schema-Installation ist fehlgeschlagen. Bitte erneut versuchen.";

const TRANSIENT_INTERRUPT_MESSAGE =
  "Die Verbindung zur Datenbank wurde unterbrochen. Bitte kurz warten und die Schema-Installation erneut starten.";

const TRANSIENT_SERVER_MESSAGE =
  "Die Verbindung zum Server wurde unterbrochen. Bitte die Seite aktualisieren und den Status prüfen — die Installation kann im Hintergrund weitergelaufen sein.";

function extractRawMessage(error: unknown): string {
  if (error instanceof Error) return error.message || "";
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message?: unknown }).message ?? "");
  }
  return String(error ?? "");
}

function extractCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    return String((error as { code?: unknown }).code ?? "");
  }
  return "";
}

function buildHaystack(error: unknown): string {
  const rawMessage = extractRawMessage(error).trim();
  const code = extractCode(error);
  return `${code} ${rawMessage}`.toLowerCase();
}

/**
 * Kurzzeitige Netz-/Socket-Fehler, bei denen ein Retry oder Weiterpoll sinnvoll ist.
 * Die Hintergrundinstallation kann trotz dieser Fehler noch erfolgreich durchlaufen.
 */
export function isTransientSchemaInstallError(error: unknown): boolean {
  const haystack = buildHaystack(error);
  if (!haystack.trim()) return false;

  return (
    haystack.includes("econnreset") ||
    haystack.includes("econnrefused") ||
    haystack.includes("etimedout") ||
    haystack.includes("epipe") ||
    haystack.includes("socket hang up") ||
    haystack.includes("connection terminated") ||
    haystack.includes("connection reset") ||
    haystack.includes("server closed the connection") ||
    haystack.includes("could not connect") ||
    haystack.includes("connect econn") ||
    haystack.includes("failed to fetch") ||
    haystack.includes("networkerror") ||
    haystack.includes("load failed") ||
    haystack.includes("fetch failed") ||
    haystack.includes("unterbroch") ||
    /\bread econn/i.test(extractRawMessage(error))
  );
}

/** Erkennung anhand bereits formatierter UI-/Status-Texte (Polling). */
export function isTransientSchemaInstallErrorMessage(message: string | null | undefined): boolean {
  if (!message) return false;
  return isTransientSchemaInstallError(message);
}

/**
 * Wandelt technische Verbindungs-/Installationsfehler in lesbare DE-Meldungen um.
 * Bereits übersetzte Texte (ohne typische Node-Codes) bleiben unverändert.
 */
export function formatSchemaInstallErrorMessage(error: unknown): string {
  const rawMessage = extractRawMessage(error).trim();
  const code = extractCode(error);
  const haystack = `${code} ${rawMessage}`.toLowerCase();

  if (!rawMessage && !code) {
    return DEFAULT_MESSAGE;
  }

  if (rawMessage.includes("ENOTFOUND") && rawMessage.includes(".supabase.co")) {
    return "Die direkte Cloud-Datenbankadresse konnte in dieser Umgebung nicht aufgelöst werden. Bitte den Session Pooler auf Port 5432 verwenden.";
  }

  if (
    haystack.includes("self-signed certificate") ||
    haystack.includes("self_signed_cert") ||
    haystack.includes("unable_to_verify_leaf_signature")
  ) {
    return "SSL-Zertifikat wird nicht vertraut. Bitte „Selbstsignierte TLS-Zertifikate zulassen“ aktivieren.";
  }

  if (
    haystack.includes("econnreset") ||
    haystack.includes("econnrefused") ||
    haystack.includes("etimedout") ||
    haystack.includes("epipe") ||
    haystack.includes("socket hang up") ||
    haystack.includes("connection terminated") ||
    haystack.includes("connection reset") ||
    haystack.includes("server closed the connection") ||
    haystack.includes("could not connect") ||
    haystack.includes("connect econn") ||
    /\bread econn/i.test(rawMessage)
  ) {
    return TRANSIENT_INTERRUPT_MESSAGE;
  }

  if (
    haystack.includes("failed to fetch") ||
    haystack.includes("networkerror") ||
    haystack.includes("load failed") ||
    haystack.includes("fetch failed")
  ) {
    return TRANSIENT_SERVER_MESSAGE;
  }

  if (haystack.includes("password authentication failed")) {
    return "Anmeldung an der Datenbank fehlgeschlagen. Bitte das Datenbank-Passwort prüfen.";
  }

  if (haystack.includes("timeout") || haystack.includes("timed out")) {
    return "Zeitüberschreitung bei der Datenbankverbindung. Bitte erneut versuchen.";
  }

  // Rohe errno-/syscall-Muster nicht unverändert durchreichen
  if (
    /^(read|write|connect)\s+e[a-z]+$/i.test(rawMessage) ||
    /^e[a-z]+$/i.test(rawMessage) ||
    /^error:\s*connect/i.test(rawMessage)
  ) {
    return DEFAULT_MESSAGE;
  }

  return rawMessage || DEFAULT_MESSAGE;
}
