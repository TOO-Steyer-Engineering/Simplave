"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { appToast } from "@/lib/ui/app-toast";

import type { ManagedUserActionResult } from "@/lib/settings/managed-user-admin.types";

type TranslateFn = (key: string, vars?: Record<string, string | number>) => string;

export type ManagedUserPartialFailure = {
  code: string;
  message: string;
};

export type RunManagedUserActionOptions = {
  successMessage: string;
  errorMessage: (code: string) => string;
  /** Wenn gesetzt: überschreibt successMessage, sobald `recoveryLink` im ok-Result ist. */
  recoveryLinkSuccessMessage?: string;
};

/**
 * Fallback order: `settings.access.errors.<code>`, then the generic
 * `managed_user_action_failed` copy, so an unmapped server error code never
 * leaks a raw i18n key to the user.
 */
export function resolveManagedUserErrorMessage(t: TranslateFn, code: string): string {
  const key = `settings.access.errors.${code}`;
  const message = t(key);
  if (message !== key) return message;
  const fallbackKey = "settings.access.errors.managed_user_action_failed";
  const fallback = t(fallbackKey);
  return fallback === fallbackKey ? code : fallback;
}

/**
 * Shared client-side runner for `ManagedUserActionResult`-returning server
 * actions: routes `ok` to a success toast, `error` to an error toast, and
 * `changed_audit_failed` to a persistent alert (surfaced via `partialFailure`)
 * because the underlying mutation already happened even though auditing did
 * not. `router.refresh()` only runs for `ok`/`changed_audit_failed` so a hard
 * validation error never discards the user's unsaved input.
 */
export function useManagedUserActionRunner() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [partialFailure, setPartialFailure] = useState<ManagedUserPartialFailure | null>(null);

  const runManagedUserAction = useCallback(
    async (
      action: () => Promise<ManagedUserActionResult>,
      options: RunManagedUserActionOptions,
    ): Promise<ManagedUserActionResult> => {
      setPending(true);
      try {
        const result = await action();
        if (result.status === "ok") {
          const successMessage =
            result.recoveryLink && options.recoveryLinkSuccessMessage
              ? options.recoveryLinkSuccessMessage
              : options.successMessage;
          appToast.success(successMessage);
          router.refresh();
        } else if (result.status === "changed_audit_failed") {
          setPartialFailure({ code: result.code, message: options.errorMessage(result.code) });
          router.refresh();
        } else {
          appToast.error(options.errorMessage(result.code));
        }
        return result;
      } finally {
        setPending(false);
      }
    },
    [router],
  );

  const dismissPartialFailure = useCallback(() => setPartialFailure(null), []);

  return { runManagedUserAction, pending, partialFailure, dismissPartialFailure };
}
