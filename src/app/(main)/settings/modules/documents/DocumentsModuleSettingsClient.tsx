"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/i18n/I18nProvider";
import { saveDocumentsModuleSettings, type DocumentsModuleSettingsInput } from "./actions";

export function DocumentsModuleSettingsClient({ initial }: { initial: DocumentsModuleSettingsInput }) {
  const { t } = useI18n();
  const router = useRouter();
  const [state, setState] = useState<DocumentsModuleSettingsInput>(initial);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <form
      className="grid max-w-2xl gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        setMsg(null);
        const r = await saveDocumentsModuleSettings({
          ...state,
          documents_hub_sidebar_enabled: false,
        });
        setPending(false);
        setMsg(r.ok ? t("settings.documentsModule.saved") : t("settings.documentsModule.error"));
        if (r.ok) router.refresh();
      }}
    >
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={state.documents_module_enabled}
          onCheckedChange={(checked) =>
            setState((s) => ({ ...s, documents_module_enabled: Boolean(checked) }))
          }
        />
        {t("settings.documentsModule.fieldModuleEnabled")}
      </label>

      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={state.documents_ingress_manual_upload_enabled}
          onCheckedChange={(checked) =>
            setState((s) => ({
              ...s,
              documents_ingress_manual_upload_enabled: Boolean(checked),
            }))
          }
        />
        {t("settings.documentsModule.fieldManualUpload")}
      </label>

      {msg && <p className="text-sm text-[var(--shell-text-primary)]">{msg}</p>}

      <div>
        <Button type="submit" variant="default" size="sm" disabled={pending}>
          {pending ? t("settings.documentsModule.saving") : t("settings.documentsModule.save")}
        </Button>
      </div>
    </form>
  );
}
