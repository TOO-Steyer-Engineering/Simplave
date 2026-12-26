"use client";

import { useRef, useState } from "react";

import { uploadBrandingEmbed } from "@/app/(main)/company/branding/actions";
import { Button } from "@/components/ui/button";
import { useSaveFeedback } from "@/components/save-state";
import { useT } from "@/i18n/useT";
import { mapErrorToMessage } from "@/lib/errors/mapError";
import {
  buildAvatarImgTag,
  buildLogoImgTag,
  buildMediaImgTag,
  type LogoImgPlaceholder,
} from "@/lib/company/branding-html-image";

type Props = {
  hasLogo: boolean;
  logoPlaceholder: LogoImgPlaceholder;
  disabled?: boolean;
  /** Nur in der Mail-Signatur: Avatar des jeweiligen Benutzers. */
  showAvatar?: boolean;
  onInsert: (html: string) => void;
};

export function BrandingHtmlImageToolbar({
  hasLogo,
  logoPlaceholder,
  disabled = false,
  showAvatar = false,
  onInsert,
}: Props) {
  const t = useT();
  const { showPersistError } = useSaveFeedback();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadBrandingEmbed(fd);
    setUploading(false);
    if (!res.ok) {
      showPersistError(mapErrorToMessage(t, { error_code: res.error_code, error_message: res.error }));
      return;
    }
    onInsert(buildMediaImgTag(res.url));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || !hasLogo}
        title={!hasLogo ? t("company.branding.htmlImage.noLogo") : undefined}
        onClick={() => onInsert(buildLogoImgTag(logoPlaceholder))}
      >
        {t("company.branding.htmlImage.insertLogo")}
      </Button>
      {showAvatar ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => onInsert(buildAvatarImgTag())}
        >
          {t("company.branding.htmlImage.insertAvatar")}
        </Button>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        accept=".png,.jpg,.jpeg,image/png,image/jpeg"
        className="hidden"
        disabled={disabled || uploading}
        onChange={(e) => void handleUpload(e)}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? t("common.loading") : t("company.branding.htmlImage.insertImage")}
      </Button>
      {!hasLogo ? (
        <span className="text-xs text-[var(--shell-text-muted)]">
          {t("company.branding.htmlImage.noLogo")}
        </span>
      ) : null}
    </div>
  );
}
