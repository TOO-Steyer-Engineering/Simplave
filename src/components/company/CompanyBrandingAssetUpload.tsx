"use client";

import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import { Building2, ImageIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  getBrandingAssetUrl,
  uploadBrandingAsset,
} from "@/app/(main)/company/branding/actions";
import { mapErrorToMessage } from "@/lib/errors/mapError";
import { useSaveFeedback } from "@/components/save-state";
import { useT } from "@/i18n/useT";

export type BrandingAssetKind = "logo" | "favicon";

type CompanyBrandingAssetUploadProps = {
  assetKind: BrandingAssetKind;
  fileId: string | null;
  canUpload: boolean;
  compact?: boolean;
};

const ACCEPT: Record<BrandingAssetKind, string> = {
  logo: ".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml",
  favicon: ".png,.jpg,.jpeg,.webp,.ico,.svg,image/png,image/jpeg,image/webp,image/x-icon,image/vnd.microsoft.icon,image/svg+xml",
};

export function CompanyBrandingAssetUpload({
  assetKind,
  fileId,
  canUpload,
  compact = false,
}: CompanyBrandingAssetUploadProps) {
  const t = useT();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const titleKey =
    assetKind === "favicon" ? "company.branding.favicon.title" : "company.branding.logo.title";
  const hintKey =
    assetKind === "favicon" ? "company.branding.favicon.hint" : "company.branding.logo.hint";
  const contextKey =
    assetKind === "favicon"
      ? "company.profile.defaults.branding.faviconHint"
      : "company.profile.defaults.branding.logoDocHint";

  useEffect(() => {
    if (!fileId) {
      setPreviewUrl(null);
      return;
    }
    void getBrandingAssetUrl(fileId).then(setPreviewUrl);
  }, [fileId]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !canUpload) return;

    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadBrandingAsset(assetKind, fd);
    setUploading(false);

    if (res.ok) {
      showPersistSuccess();
      router.refresh();
    } else {
      showPersistError(mapErrorToMessage(t, { error_code: res.error_code, error_message: res.error }));
    }
  }

  const previewSize = assetKind === "favicon" ? "size-12" : "size-16";
  const FallbackIcon = assetKind === "favicon" ? ImageIcon : Building2;

  return (
    <div className={compact ? "mt-4 flex flex-wrap items-center gap-4" : "flex flex-wrap items-center gap-4"}>
      <div
        className={`flex aspect-square ${previewSize} shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[color:var(--shell-border-strong)] bg-[var(--color-neutral-100)]`}
      >
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt={t(titleKey)} className="size-full object-contain p-1" />
        ) : (
          <FallbackIcon className="size-6 text-[var(--shell-text-muted)]" aria-hidden="true" />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-medium text-[var(--shell-text-primary)]">{t(titleKey)}</p>
        <p className="text-xs text-[var(--shell-text-muted)]">{t(hintKey)}</p>
        <p className="text-xs text-[var(--shell-text-muted)]">{t(contextKey)}</p>
        {canUpload ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPT[assetKind]}
              className="hidden"
              onChange={(e) => void handleUpload(e)}
            />
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? t("common.loading") : t("common.upload")}
            </Button>
          </>
        ) : (
          <p className="text-xs text-[var(--status-warn-fg)]">
            {t("company.profile.defaults.branding.adminOnlyHint")}
          </p>
        )}
      </div>
    </div>
  );
}