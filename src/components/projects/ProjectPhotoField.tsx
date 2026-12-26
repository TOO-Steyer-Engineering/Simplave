"use client";

import { useEffect, useRef, useState } from "react";
import { FolderKanban, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";

function projectInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

type Props = {
  projectId: string;
  photoUrl: string | null;
  name: string;
  canWrite: boolean;
};

export function ProjectPhotoField({ projectId, photoUrl, name, canWrite }: Props) {
  const t = useT();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentUrl, setCurrentUrl] = useState<string | null>(photoUrl);
  useEffect(() => {
    setCurrentUrl(photoUrl);
  }, [photoUrl]);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = uploading || removing;
  const uploadLabel = t("projects.photo.upload");

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !canWrite) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError(t("projects.photo.invalidType"));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError(t("projects.photo.fileTooLarge"));
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      const res = await fetch(`/dashboard/projects/${projectId}/photo`, {
        method: "POST",
        body: formData,
      });
      const result = (await res.json()) as { success?: boolean; photo_url?: string; error?: string };
      if (res.ok && result.success && result.photo_url) {
        setCurrentUrl(result.photo_url);
        router.refresh();
      } else {
        setError(result.error || t("projects.photo.uploadFailed"));
      }
    } catch {
      setError(t("projects.photo.uploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove() {
    if (!canWrite || !currentUrl) return;
    setError(null);
    setRemoving(true);
    try {
      const res = await fetch(`/dashboard/projects/${projectId}/photo`, { method: "DELETE" });
      const result = (await res.json()) as { success?: boolean; error?: string };
      if (res.ok && result.success) {
        setCurrentUrl(null);
        router.refresh();
      } else {
        setError(result.error || t("projects.photo.removeFailed"));
      }
    } catch {
      setError(t("projects.photo.removeFailed"));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="flex w-10 shrink-0 flex-col items-center gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => void handleFileChange(event)}
      />
      {canWrite ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "group/avatar-btn relative shrink-0 overflow-hidden rounded-full border-0 bg-transparent p-0",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          )}
          aria-label={uploadLabel}
          title={uploadLabel}
        >
          <Avatar size="lg">
            {currentUrl ? <AvatarImage src={currentUrl} alt="" /> : null}
            <AvatarFallback>{projectInitials(name) || <FolderKanban className="size-4" />}</AvatarFallback>
          </Avatar>
          <span
            className={cn(
              "absolute inset-0 flex items-center justify-center rounded-full bg-black/45 opacity-0 transition-opacity",
              "group-hover/avatar-btn:opacity-100 group-focus-visible/avatar-btn:opacity-100",
              busy && "opacity-100",
            )}
          >
            {busy ? (
              <Spinner className="size-4 text-white" />
            ) : (
              <Upload className="size-4 text-white" aria-hidden="true" />
            )}
          </span>
        </button>
      ) : (
        <Avatar size="lg">
          {currentUrl ? <AvatarImage src={currentUrl} alt="" /> : null}
          <AvatarFallback>{projectInitials(name) || <FolderKanban className="size-4" />}</AvatarFallback>
        </Avatar>
      )}
      {canWrite && currentUrl ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="size-7 p-0 text-muted-foreground"
          disabled={busy}
          onClick={() => void handleRemove()}
          aria-label={t("projects.photo.remove")}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      ) : null}
      {error ? (
        <p className="max-w-[8rem] text-center text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
