"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import type { ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import {
  resolveManagedUserErrorMessage,
  useManagedUserActionRunner,
} from "@/lib/settings/use-managed-user-action-runner";
import { AVATAR_ALLOWED_MIME, AVATAR_MAX_BYTES } from "@/lib/user-avatar/limits";
import { resolveAvatarUploadError } from "@/lib/user-avatar/resolve-avatar-upload-error";
import { cn } from "@/lib/utils";
import { appToast } from "@/lib/ui/app-toast";
import { uploadManagedUserAvatar } from "./actions";

function initials(user: ManagedUserDetail) {
  const source = user.displayName?.trim() || user.email?.trim() || user.id;
  return (
    source
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

export function AccessUserAvatarField({ user }: { user: ManagedUserDetail }) {
  const t = useT();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const errorMessage = (code: string) => resolveManagedUserErrorMessage(t, code);
  const { runManagedUserAction } = useManagedUserActionRunner();
  const uploadLabel = t("settings.access.account.uploadAvatar");

  async function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!AVATAR_ALLOWED_MIME.includes(file.type as (typeof AVATAR_ALLOWED_MIME)[number])) {
      appToast.error(resolveAvatarUploadError(t, "INVALID_FILE_TYPE"));
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      appToast.error(resolveAvatarUploadError(t, "FILE_TOO_LARGE"));
      return;
    }

    const formData = new FormData();
    formData.append("avatar", file);
    setAvatarUploading(true);
    try {
      await runManagedUserAction(() => uploadManagedUserAvatar(user.id, formData), {
        successMessage: t("settings.access.account.avatarSaved"),
        errorMessage,
      });
    } finally {
      setAvatarUploading(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => void handleAvatarChange(event)}
      />
      <button
        type="button"
        disabled={avatarUploading}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          "group/avatar-btn relative shrink-0 overflow-hidden rounded-full border-0 bg-transparent p-0",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        )}
        aria-label={uploadLabel}
        title={uploadLabel}
      >
        <Avatar size="lg">
          {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" /> : null}
          <AvatarFallback>{initials(user)}</AvatarFallback>
        </Avatar>
        <span
          className={cn(
            "absolute inset-0 flex items-center justify-center rounded-full bg-black/45 opacity-0 transition-opacity",
            "group-hover/avatar-btn:opacity-100 group-focus-visible/avatar-btn:opacity-100",
            avatarUploading && "opacity-100",
          )}
        >
          {avatarUploading ? (
            <Spinner className="size-4 text-white" />
          ) : (
            <Upload className="size-4 text-white" aria-hidden="true" />
          )}
        </span>
      </button>
    </div>
  );
}
