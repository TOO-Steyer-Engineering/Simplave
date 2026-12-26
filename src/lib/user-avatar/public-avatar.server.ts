import "server-only";

import { createServiceRoleClient } from "@/lib/database/server";
import {
  USER_AVATARS_BUCKET,
  isAllowedUserAvatarObject,
  isUserAvatarUuid,
  parseUserAvatarStoragePath,
  resolveUserAvatarContentType,
} from "@/lib/user-avatar/public-avatar";

export type PublicUserAvatar = {
  body: Blob;
  contentType: string;
};

export async function loadPublicUserAvatar(userId: string): Promise<PublicUserAvatar | null> {
  if (!isUserAvatarUuid(userId)) return null;
  const service = await createServiceRoleClient();
  const { data } = await service
    .from("profiles")
    .select("avatar_url")
    .eq("id", userId)
    .maybeSingle();
  const avatarUrl = (data as { avatar_url: string | null } | null)?.avatar_url;
  if (!avatarUrl) return null;

  const storagePath = parseUserAvatarStoragePath(avatarUrl, userId);
  if (
    !storagePath ||
    !isAllowedUserAvatarObject({
      bucket: USER_AVATARS_BUCKET,
      storagePath,
      userId,
    })
  ) {
    return null;
  }

  const { data: file, error } = await service.storage.from(USER_AVATARS_BUCKET).download(storagePath);
  if (error || !file) return null;
  return { body: file, contentType: resolveUserAvatarContentType(storagePath) };
}
