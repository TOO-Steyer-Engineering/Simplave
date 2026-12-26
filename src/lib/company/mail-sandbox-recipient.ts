/** QA sandbox: rewrite outbound document recipients so real customers are not mailed. */
export function rewriteMailRecipientForSandbox(
  recipientEmail: string | null | undefined,
  sandboxRedirect: string | null | undefined,
): string | null {
  const redirect = sandboxRedirect?.trim() ?? "";
  if (redirect) return redirect;
  const original = recipientEmail?.trim() ?? "";
  return original || null;
}

export function sandboxMailRedirectFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  return env.ERP_MAIL_SANDBOX_REDIRECT?.trim() || null;
}
