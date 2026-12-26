"use client";
import { Input } from "@/components/ui/input";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { useT } from "@/i18n/useT";
import { buttonClasses } from "@/components/ui/button-classes";
import { initialSaveDatabaseConfigState } from "@/app/configure/database/action-state";
import { savePostgresConfigAction } from "@/app/configure/database/postgres-actions";

type PostgresConfigFormProps = {
  initialDatabaseUrl: string;
  initialDatabaseApiUrl: string;
  onSuccess?: () => void;
};

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useT();

  return (
    <button
      type="submit"
      disabled={pending}
      className={buttonClasses({ variant: "primary" })}
    >
      {pending ? t("configureDatabase.form.submitting") : t("configureDatabase.form.submit")}
    </button>
  );
}

export function PostgresConfigForm({
  initialDatabaseUrl,
  initialDatabaseApiUrl,
  onSuccess,
}: PostgresConfigFormProps) {
  const t = useT();
  const router = useRouter();
  const [state, formAction] = useActionState(
    savePostgresConfigAction,
    initialSaveDatabaseConfigState,
  );
  const [databaseUrl, setDatabaseUrl] = useState(initialDatabaseUrl);

  useEffect(() => {
    if (state.savedConfig) {
      router.refresh();
      if (state.status === "success") {
        onSuccess?.();
      }
    }
  }, [router, state.savedConfig, state.status, onSuccess]);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4">
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-[var(--shell-text-primary)]">
            {t("configureDatabase.postgres.databaseUrl")}
          </span>
          <input
            name="databaseUrl"
            type="password"
            value={databaseUrl}
            onChange={(event) => setDatabaseUrl(event.target.value)}
            placeholder={t("configureDatabase.postgres.databaseUrlPlaceholder")}
            className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-4 py-3 text-[var(--shell-text-primary)] outline-none ring-0 transition placeholder:text-[var(--shell-text-muted)] focus:border-[var(--theme-brand-primary)] focus:bg-white"
            required
          />
          <span className="text-xs leading-6 text-[var(--shell-text-secondary)]">
            {t("configureDatabase.postgres.databaseUrlHelp")}
          </span>
        </label>

        <details className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/60 p-4 text-sm">
          <summary className="cursor-pointer font-medium text-[var(--shell-text-primary)]">
            {t("configureDatabase.postgres.supabaseUrl")}
          </summary>
          <div className="mt-4 space-y-4">
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-[var(--shell-text-primary)]">
                {t("configureDatabase.form.url")}
              </span>
              <Input
                name="url"
                type="url"
                defaultValue={initialDatabaseApiUrl}
                placeholder={t("configureDatabase.form.urlPlaceholder")} className="border-[var(--shell-border-subtle)] py-3 text-[var(--shell-text-primary)] outline-none transition placeholder:text-[var(--shell-text-muted)] focus:border-[var(--theme-brand-primary)]"
               />
              <span className="text-xs leading-6 text-[var(--shell-text-secondary)]">
                {t("configureDatabase.postgres.supabaseUrlHelp")}
              </span>
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-[var(--shell-text-primary)]">
                {t("configureDatabase.form.anonKey")}
              </span>
              <Input
                name="anonKey"
                type="password"
                placeholder={t("configureDatabase.form.anonKeyPlaceholder")} className="border-[var(--shell-border-subtle)] py-3 text-[var(--shell-text-primary)] outline-none transition placeholder:text-[var(--shell-text-muted)] focus:border-[var(--theme-brand-primary)]"
               />
              <span className="text-xs leading-6 text-[var(--shell-text-secondary)]">
                {t("configureDatabase.postgres.anonKeyHelp")}
              </span>
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-[var(--shell-text-primary)]">
                {t("configureDatabase.form.serviceRoleKey")}
              </span>
              <Input
                name="serviceRoleKey"
                type="password"
                placeholder={t("configureDatabase.form.serviceRoleKeyPlaceholder")} className="border-[var(--shell-border-subtle)] py-3 text-[var(--shell-text-primary)] outline-none transition placeholder:text-[var(--shell-text-muted)] focus:border-[var(--theme-brand-primary)]"
               />
            </label>
          </div>
        </details>

        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            name="allowSelfSignedTls"
            type="checkbox"
            value="1"
            className="h-4 w-4 rounded border-[var(--shell-border-subtle)]"
          />
          <span className="text-[var(--shell-text-secondary)]">
            {t("configureDatabase.form.allowSelfSigned")}
          </span>
        </label>
      </div>

      {state.message ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            state.status === "error"
              ? "ui-status ui-status--bad"
              : state.status === "warning"
                ? "ui-status ui-status--warn"
                : "ui-status ui-status--ok"
          }`}
        >
          {state.message}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SubmitButton />
        <span className="text-xs leading-6 text-[var(--shell-text-secondary)]">
          {t("configureDatabase.form.saveNotice")}
        </span>
      </div>
    </form>
  );
}
