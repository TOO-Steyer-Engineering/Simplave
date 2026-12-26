/** Anzeigetext fuer ?mailError=… nach OAuth-Rueckleitung. */
export function formatMailOAuthReturnError(
  mailError: string,
  t: (key: string) => string,
): string {
  switch (mailError) {
    case "not_configured":
      return t("mail.settings.oauthNotConfigured");
    case "forbidden":
      return t("mail.settings.oauthForbidden");
    case "invalid_request":
      return t("mail.settings.oauthErrorInvalidRequest");
    case "access_denied":
      return t("mail.settings.oauthErrorAccessDenied");
    case "state_expired":
    case "state_mismatch":
      return t("mail.settings.oauthErrorStateExpired");
    case "microsoft_tenant_mismatch":
      return t("mail.settings.oauthErrorTenantMismatch");
    case "microsoft_invalid_secret":
      return t("mail.settings.oauthErrorInvalidSecret");
    case "microsoft_redirect_mismatch":
      return t("mail.settings.oauthErrorRedirectMismatch");
    case "mail_service_unavailable":
      return t("mail.settings.oauthErrorMailServiceUnavailable");
    case "userinfo_failed":
      return t("mail.settings.oauthErrorUserinfoFailed");
    default:
      return mailError;
  }
}

/** Fehler, bei denen die OAuth-App-Konfiguration (Client-ID/Secret/Tenant) erneut bearbeitet werden muss. */
export function isMailOAuthReconfigureError(mailError: string | null | undefined): boolean {
  if (!mailError) return false;
  return (
    mailError === "microsoft_tenant_mismatch" ||
    mailError === "microsoft_invalid_secret" ||
    mailError === "microsoft_redirect_mismatch" ||
    mailError === "userinfo_failed" ||
    mailError === "not_configured"
  );
}
