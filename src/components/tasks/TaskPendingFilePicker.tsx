"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { formDialogFieldClass, formDialogFieldLabelClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/useT";

const ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,application/pdf,.pdf,.doc,.docx,.csv,.txt";

type Props = {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
};

export function TaskPendingFilePicker({ files, onChange, disabled }: Props) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);

  function addFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    onChange([...files, ...Array.from(fileList)]);
  }

  function removeAt(index: number) {
    onChange(files.filter((_, i) => i !== index));
  }

  return (
    <div className={cn(formDialogFieldClass, "col-span-full")}>
      <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.form.attachments")}</span>
      <p className="text-xs text-muted-foreground">{t("dashboard.tasks.form.attachmentsHint")}</p>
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
        {t("dashboard.tasks.form.addFiles")}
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
