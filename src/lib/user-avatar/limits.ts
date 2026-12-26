/** Shared avatar upload limits (aligned with Next.js Server Actions body size default). */
export const AVATAR_ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const AVATAR_MAX_BYTES = 1 * 1024 * 1024;
