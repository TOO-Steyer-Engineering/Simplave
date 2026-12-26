export const USER_AVATARS_BUCKET = "user-avatars";

/** Absolute Storage-URLs auf einen origin-unabhängigen Pfad kürzen. */
export function toRelativePublicUrl(url: string): string {
  if (!/^https?:\/\//i.test(url)) return url;
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AVATAR_FILE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/avatar\.(jpe?g|png|webp)$/i;

export function isUserAvatarUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function userAvatarPublicPath(userId: string): string {
  return `/api/users/avatar/${userId}`;
}

/**
 * Extrahiert `{userId}/avatar.{ext}` aus Storage-URL oder relativem Pfad.
 * Alles andere (fremde User, andere Dateien, Traversal) wird abgelehnt.
 */
export function parseUserAvatarStoragePath(avatarUrl: string, userId: string): string | null {
  if (!isUserAvatarUuid(userId)) return null;
  const raw = avatarUrl.trim();
  if (!raw) return null;

  let path = raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      path = new URL(raw).pathname;
    } catch {
      return null;
    }
  }

  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return null;
  }

  const marker = `/${USER_AVATARS_BUCKET}/`;
  const idx = decoded.toLowerCase().indexOf(marker);
  const rest = (idx >= 0 ? decoded.slice(idx + marker.length) : decoded.replace(/^\/+/, "")).trim();
  if (!AVATAR_FILE_RE.test(rest)) return null;
  if (!rest.toLowerCase().startsWith(`${userId.toLowerCase()}/avatar.`)) return null;

  const ext = rest.slice(rest.lastIndexOf(".") + 1).toLowerCase();
  return `${userId}/avatar.${ext}`;
}

export function isAllowedUserAvatarObject(input: {
  bucket: string;
  storagePath: string;
  userId: string;
}): boolean {
  return (
    input.bucket === USER_AVATARS_BUCKET &&
    parseUserAvatarStoragePath(input.storagePath, input.userId) !== null
  );
}

export function resolveUserAvatarContentType(storagePath: string): string {
  const ext = storagePath.slice(storagePath.lastIndexOf(".") + 1).toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return "image/jpeg";
}
