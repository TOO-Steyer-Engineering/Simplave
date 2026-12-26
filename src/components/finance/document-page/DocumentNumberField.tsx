"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

/**
 * Belegnummer im Kopf der Belegseite bearbeiten (z. B. nach dem Import eigene, laufende Nummern
 * weiterführen). Speichert beim Verlassen, Enter bestätigt, Esc verwirft.
 */
export function DocumentNumberField({
  initial,
  save,
  savedMessage,
}: {
  initial: string;
  save: (next: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  savedMessage: string;
}) {
  const t = useT();
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  useEffect(() => setValue(initial), [initial]);

  async function commit() {
    const next = value.trim();
    if (next === initial) return;
    setSaving(true);
    const res = await save(next);
    setSaving(false);
    if (!res.ok) {
      appToast.error(t(res.error));
      setValue(initial);
      return;
    }
    appToast.success(savedMessage);
    router.refresh();
  }

  return (
    <input
      value={value}
      disabled={saving}
      aria-label={t("financeDocumentPage.number")}
      title={t("financeDocumentPage.numberHint")}
      data-document-number-input
      maxLength={40}
      size={Math.max(8, value.length + 1)}
      className="-ml-1.5 rounded-[5px] border border-transparent bg-transparent px-1.5 font-mono text-[22px] font-semibold outline-none hover:border-[color:var(--input)] focus-visible:border-[var(--theme-brand-primary)]"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setValue(initial);
      }}
    />
  );
}
