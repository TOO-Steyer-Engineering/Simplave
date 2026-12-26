"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { saveFilesModuleSettings, type FilesModuleSettingsInput } from "./actions";

export function FilesModuleSettingsClient({ initial }: { initial: FilesModuleSettingsInput }) {
  const { t } = useI18n();
  const router = useRouter();
  const [state, setState] = useState<FilesModuleSettingsInput>(initial);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <form
      className="grid max-w-2xl gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        setMsg(null);
        const r = await saveFilesModuleSettings(state);
        setPending(false);
        setMsg(r.ok ? t("settings.filesModule.saved") : t("settings.filesModule.error"));
        if (r.ok) router.refresh();
      }}
    >
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={state.files_module_enabled}
          onCheckedChange={(checked) =>
            setState((s) => ({ ...s, files_module_enabled: Boolean(checked) }))
          }
        />
        {t("settings.filesModule.fieldModuleEnabled")}
      </label>

      {/* Am gespeicherten Zustand und nicht am angehakten Kaestchen: solange
          nicht gespeichert ist, weist `/dashboard/files` noch ab. */}
      {initial.files_module_enabled && (
        <p className="text-sm">
          <a href={Routes.files.root} className="ui-link">
            {t("settings.filesModule.linkToFiles")}
          </a>
        </p>
      )}

      {msg && <p className="text-sm text-[var(--shell-text-primary)]">{msg}</p>}

      <div>
        <Button type="submit" variant="default" size="sm" disabled={pending}>
          {pending ? t("settings.filesModule.saving") : t("settings.filesModule.save")}
        </Button>
      </div>
    </form>
  );
}
