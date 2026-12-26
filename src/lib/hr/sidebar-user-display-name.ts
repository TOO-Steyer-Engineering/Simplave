export function sidebarUserDisplayName(input: {
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
  email?: string | null;
}): string {
  const first = input.firstName?.trim() ?? "";
  const last = input.lastName?.trim() ?? "";
  const fromParts = [first, last].filter(Boolean).join(" ");
  if (fromParts) return fromParts;
  const profileName = input.displayName?.trim() ?? "";
  if (profileName) return profileName;
  return displayNameFromEmail(input.email);
}

export function sidebarUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
  }
  if (parts.length === 1) return (parts[0] ?? "").slice(0, 2).toUpperCase();
  return "?";
}

function displayNameFromEmail(email: string | null | undefined): string {
  if (!email) return "Benutzer";
  const local = email.split("@")[0] ?? email;
  return local.replace(/[._-]+/g, " ");
}
