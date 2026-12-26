"use client";
import { getErrorMessage } from "@/lib/errors/message";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateProfileLocale } from "./actions";
import { useT } from "@/i18n/useT";
import { LOCALE_LABEL_KEYS } from "@/i18n/localeLabels";
import { NativeSelect } from "@/components/ui/native-select";

const LOCALE_CODES = Object.keys(LOCALE_LABEL_KEYS);
export default function LocaleSettingsClient(props: { currentLocale: string }) {
 const t = useT();
 const router = useRouter();
 const [value, setValue] = useState(props.currentLocale || "de-AT");
 const [pendingLocale, setPendingLocale] = useState<string | null>(null);
 const [isPending, startTransition] = useTransition();
 const [error, setError] = useState<string | null>(null);
 const [ok, setOk] = useState<string | null>(null);
 useEffect(() => {
 const server = props.currentLocale || "de-AT";
 if (pendingLocale) {
 if (server === pendingLocale) {
 setPendingLocale(null);
 setValue(server);
 }
 return;
 }
 setValue(server);
 }, [props.currentLocale, pendingLocale]);
 return (
 <div className="max-w-xl rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <h2 className="text-lg font-semibold">{t("localePage.title")}</h2>
 <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">{t("localePage.hint")}</p>
 <form
 action={async (formData) => {
 setError(null);
 setOk(null);
 const next = String(formData.get("locale") || "").trim();
 if (!next) return;
 setValue(next);
 setPendingLocale(next);
 startTransition(async () => {
 try {
 await updateProfileLocale(formData);
 router.refresh();
 setOk(t("localePage.saved"));
 } catch (e: unknown) {
 setPendingLocale(null);
 setValue(props.currentLocale || "de-AT");
 setError(getErrorMessage(e) || t("localePage.error"));
}
 });
 }}
 className="mt-4 space-y-3"
 >
 <label className="block text-sm text-[var(--shell-text-secondary)]">{t("localePage.label")}</label>
 <NativeSelect
 name="locale"
 className="h-10 w-full"
 value={value}
 onChange={(e) => setValue(e.target.value)}
 disabled={isPending}
 >
 {LOCALE_CODES.map((code) => (
 <option key={code} value={code}>
 {t(LOCALE_LABEL_KEYS[code])} — {code}
 </option>
 ))}
 </NativeSelect>
 <div className="flex items-center gap-2">
 <button type="submit" className="h-10 rounded-lg border px-3 text-sm font-medium" disabled={isPending}>
 {t("localePage.save")}
 </button>
 {isPending ? <span className="text-sm text-[var(--shell-text-muted)]">{t("localePage.saving")}</span> : null}
 </div>
 {ok ? <div className="text-sm text-[var(--status-ok-fg)]">{ok}</div> : null}
 {error ? <div className="text-sm text-[var(--status-bad-fg)]">{error}</div> : null}
 </form>
 </div>
 );
}
