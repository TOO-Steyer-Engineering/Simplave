"use client";

import { useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { MailTag, MailTagColor } from "@/lib/mail/types";
import {
  MAIL_TAG_COLORS,
  MAIL_TAG_NAME_MAX_LENGTH,
  mailTagDotClass,
  normalizeMailTagName,
} from "@/lib/mail/tags";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Check, Tag01 } from "@/components/icons/duotone";

/**
 * Tag-Auswahl einer Nachricht (Outlook-Kategorien). Katalog kommt vom
 * Mandanten; neue Tags lassen sich direkt hier anlegen. Der Standard-Tag
 * (Nachverfolgung) ist nicht loeschbar.
 */

export function MailTagPicker({
  tags,
  selected,
  onToggle,
  onCreate,
  onDelete,
}: {
  tags: MailTag[];
  selected: string[];
  onToggle: (tagName: string) => void;
  onCreate: (name: string, color: MailTagColor) => Promise<void>;
  onDelete: (tagId: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<MailTagColor>("amber");
  const [busy, setBusy] = useState(false);

  const submitNew = async () => {
    const name = normalizeMailTagName(newName);
    if (!name || busy) return;
    setBusy(true);
    try {
      await onCreate(name, newColor);
      setNewName("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button variant="ghost" size="icon-sm" aria-label={t("mail.tags.title")}>
                  <Tag01 className="size-4" />
                </Button>
              }
            />
          }
        />
        <TooltipContent>{t("mail.tags.title")}</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-72 p-0">
        <div className="max-h-56 overflow-y-auto p-1">
          {tags.length === 0 ? (
            <p className="p-3 text-center text-xs text-muted-foreground">{t("mail.tags.none")}</p>
          ) : (
            <ul>
              {tags.map((tag) => {
                const active = selected.includes(tag.name);
                return (
                  <li key={tag.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggle(tag.name)}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                    >
                      <span className={cn("size-2.5 shrink-0 rounded-full", mailTagDotClass(tag.color))} />
                      <span className="min-w-0 flex-1 truncate">{tag.name}</span>
                      {active ? <Check className="size-4 shrink-0 text-[var(--theme-link)]" /> : null}
                    </button>
                    {tag.is_system ? null : (
                      <button
                        type="button"
                        title={t("mail.tags.delete")}
                        aria-label={t("mail.tags.delete")}
                        disabled={busy}
                        onClick={() => {
                          if (!window.confirm(t("mail.tags.deleteConfirm"))) return;
                          setBusy(true);
                          void onDelete(tag.id).finally(() => setBusy(false));
                        }}
                        className="shrink-0 rounded-md px-1.5 py-1 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        ×
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="space-y-2 border-t p-2">
          <div className="flex items-center gap-1.5">
            {MAIL_TAG_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={color}
                onClick={() => setNewColor(color)}
                className={cn(
                  "size-4 rounded-full ring-offset-2 ring-offset-background",
                  mailTagDotClass(color),
                  newColor === color && "ring-2 ring-ring",
                )}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void submitNew();
                }
              }}
              maxLength={MAIL_TAG_NAME_MAX_LENGTH}
              placeholder={t("mail.tags.namePlaceholder")}
              className="h-8"
            />
            <Button
              size="sm"
              variant="outline"
              disabled={busy || !normalizeMailTagName(newName)}
              onClick={() => void submitNew()}
            >
              {t("mail.tags.create")}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
