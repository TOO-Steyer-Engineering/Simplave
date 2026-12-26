"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/I18nProvider";
import type { ProjectFolderTemplateEntry } from "@/lib/files/project-folder-template";
import { applyProjectFolderTemplate, saveProjectFolderTemplate } from "./actions";

function errorMessage(t: (key: string) => string, error: string): string {
  if (error === "duplicate") return t("settings.projectFolderTemplateDuplicate");
  if (error === "files_write") return t("settings.projectFolderTemplateApplyNeedFiles");
  if (error === "forbidden" || error === "auth") return t("common.accessDenied");
  return t("settings.projectFolderTemplateInvalid");
}

export function ProjectFolderTemplateClient({
  initialEntries,
}: {
  initialEntries: ProjectFolderTemplateEntry[];
}) {
  const { t } = useI18n();
  const [entries, setEntries] = useState<ProjectFolderTemplateEntry[]>(initialEntries);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgKind, setMsgKind] = useState<"ok" | "err">("ok");

  const move = (index: number, delta: number) => {
    setEntries((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  return (
    <form
      className="grid min-w-0 max-w-2xl gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setMsg(null);
        const result = await saveProjectFolderTemplate(entries);
        setPending(false);
        if (!result.ok) {
          setMsgKind("err");
          setMsg(errorMessage(t, result.error));
          return;
        }
        setMsgKind("ok");
        setMsg(t("common.saved"));
      }}
    >
      <p className="text-sm text-muted-foreground">{t("settings.projectFolderTemplateHelp")}</p>
      <p className="text-sm text-muted-foreground">{t("settings.projectFolderTemplateMailHint")}</p>

      <ul className="grid gap-2">
        {entries.map((entry, index) => (
          <li
            key={`${entry.key}-${index}`}
            className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <Input
              className="min-w-0 w-full"
              value={entry.key}
              disabled={entry.system || pending}
              onChange={(event) => {
                const value = event.target.value;
                setEntries((current) =>
                  current.map((item, i) => (i === index ? { ...item, key: value } : item)),
                );
              }}
            />
            <div className="flex shrink-0 items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={pending || index === 0}
                onClick={() => move(index, -1)}
                aria-label={t("common.moveUp")}
              >
                <ChevronUp className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={pending || index === entries.length - 1}
                onClick={() => move(index, 1)}
                aria-label={t("common.moveDown")}
              >
                <ChevronDown className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={pending || entry.system}
                onClick={() => setEntries((current) => current.filter((_, i) => i !== index))}
                aria-label={t("common.delete")}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <Input
          className="min-w-0 w-full"
          value={draft}
          disabled={pending}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={t("settings.projectFolderTemplateAdd")}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 justify-self-end sm:justify-self-auto"
          disabled={pending || draft.trim() === ""}
          onClick={() => {
            const key = draft.trim();
            setEntries((current) => [...current, { key, system: false }]);
            setDraft("");
          }}
        >
          <Plus className="size-4" />
          {t("settings.projectFolderTemplateAdd")}
        </Button>
      </div>

      {msg ? (
        <p className={msgKind === "err" ? "text-sm text-destructive" : "text-sm"}>{msg}</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="default" size="sm" disabled={pending}>
          {pending ? t("common.saving") : t("common.save")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            setMsg(null);
            const saved = await saveProjectFolderTemplate(entries);
            if (!saved.ok) {
              setPending(false);
              setMsgKind("err");
              setMsg(errorMessage(t, saved.error));
              return;
            }
            const applied = await applyProjectFolderTemplate();
            setPending(false);
            if (!applied.ok) {
              setMsgKind("err");
              setMsg(errorMessage(t, applied.error));
              return;
            }
            setMsgKind("ok");
            setMsg(t("common.success"));
          }}
        >
          {t("settings.projectFolderTemplateApply")}
        </Button>
      </div>
    </form>
  );
}
