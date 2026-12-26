/**
 * Interpolates {{token}} placeholders in input string.
 * Allows company.*, template.*, customer.*, vendor.*, document.*, employee.*, timesheet.*, brand.*, user.*, and personal.* keys.
 * Unknown keys -> empty string.
 */
export function interpolateTokens(
  input: string,
  resolver: (key: string) => string
): string {
  const TOKEN_RE = /\{\{([^}]+)\}\}/g;
  return input.replace(TOKEN_RE, (_, key: string) => {
    const k = String(key).trim();
    if (
      k.startsWith("company.") ||
      k.startsWith("template.") ||
      k.startsWith("customer.") ||
      k.startsWith("vendor.") ||
      k.startsWith("document.") ||
      k.startsWith("employee.") ||
      k.startsWith("timesheet.") ||
      k.startsWith("brand.") ||
      k.startsWith("user.") ||
      k.startsWith("personal.")
    ) {
      return resolver(k);
    }
    return "";
  });
}
