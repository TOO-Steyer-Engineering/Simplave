"use server";

import { revalidatePath } from "next/cache";
import type { ErrorCode } from "@/lib/errors/codes";
import { AVATAR_ALLOWED_MIME, AVATAR_MAX_BYTES } from "@/lib/user-avatar/limits";
import { toRelativePublicUrl, USER_AVATARS_BUCKET } from "@/lib/user-avatar/public-avatar";
import { createClient } from "@/lib/database/server";

const BUCKET = USER_AVATARS_BUCKET;
const ALLOWED = AVATAR_ALLOWED_MIME;
const MAX_BYTES = AVATAR_MAX_BYTES;

type AvatarUploadError = { ok: false; error_code: ErrorCode; error_message?: string };

export async function uploadUserAvatar(
  formData: FormData,
): Promise<{ ok: true; avatarUrl: string } | AvatarUploadError> {
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user) {
      return { ok: false, error_code: "UNAUTHENTICATED" };
    }

    const file = formData.get("avatar") as File | null;
    if (!file || file.size === 0) {
      return { ok: false, error_code: "NO_FILE_PROVIDED" };
    }
    if (!ALLOWED.includes(file.type as (typeof ALLOWED)[number])) {
      return { ok: false, error_code: "INVALID_FILE_TYPE" };
    }
    if (file.size > MAX_BYTES) {
      return { ok: false, error_code: "FILE_TOO_LARGE" };
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const storagePath = `${auth.user.id}/avatar.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, file, { contentType: file.type, upsert: true });

    if (uploadError) {
      return { ok: false, error_code: "UPLOAD_FAILED", error_message: uploadError.message };
    }

    const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
    const avatarUrl = toRelativePublicUrl(urlData.publicUrl);

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
      .eq("id", auth.user.id);

    if (updateError) {
      return { ok: false, error_code: "UPLOAD_FAILED", error_message: updateError.message };
    }

    revalidatePath("/", "layout");
    return { ok: true, avatarUrl };
  } catch (err) {
    const message = err instanceof Error ? err.message : undefined;
    return { ok: false, error_code: "UPLOAD_FAILED", error_message: message };
  }
}
