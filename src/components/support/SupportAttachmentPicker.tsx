"use client";

import { useRef } from "react";
import { Paperclip } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";

const ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,application/pdf,.pdf,.doc,.docx,.csv,.txt";

type Props = {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  className?: string;
};

export function SupportAttachmentPicker({ files, onChange, disabled, className }: Props) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);

  function addFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    onChange([...files, ...Array.from(fileList)]);
  }

  function removeAt(index: number) {
    onChange(files.filter((_, i) => i !== index));
  }

  return (
    <div className={cn("space-y-2", className)}>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        <Paperclip className="mr-1 size-4" />
        {t("support.tickets.field.attachments")}
        {files.length > 0 ? ` (${files.length})` : ""}
      </Button>
      {files.length > 0 ? (
        <ul className="space-y-1 rounded-lg border border-border bg-muted/30 p-2 text-xs">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2">
              <span className="truncate">{file.name}</span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={disabled}
                className="h-auto px-1 text-destructive hover:text-destructive"
                onClick={() => removeAt(index)}
              >
                {t("common.remove")}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
