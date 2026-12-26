"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/I18nProvider";
import {
  buildMailCleanupFolderTree,
  flattenVisibleCleanupFolders,
} from "@/lib/mail/cleanup-folder-tree";
import type { MailAccount, MailFolder } from "@/lib/mail/types";
import { cn } from "@/lib/utils";

type BulkRun = {
  id: string;
  status: string;
  processed_count: number;
  auto_applied_count: number;
  pending_review_count: number;
  failed_count: number;
  total_count: number;
};

type PendingSuggestion = {
  id: string;
  message_id: string;
  reason?: string | null;
};

const ACTIVE_STATUSES = new Set(["pending", "running"]);
const TERMINAL_STATUSES = new Set(["done", "cancelled", "failed"]);
const POLL_MS = 3000;

function shortenMessageId(id: string): string {
  if (id.length <= 12) return id;
  return `${id.slice(0, 8)}…`;
}

function accountLabel(account: MailAccount): string {
  const name = account.display_name?.trim();
  if (name) return `${name} (${account.email_address})`;
  return account.email_address;
}

/**
 * Bulk-Aufräumen: Ordner wählen, KI-Lauf starten, Vorschläge gegenlesen.
 */
export function MailCleanupPanel({ accounts }: { accounts: MailAccount[] }) {
  const { t } = useI18n();
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [folders, setFolders] = useState<MailFolder[]>([]);
  const [checkedFolderIds, setCheckedFolderIds] = useState<Set<string>>(new Set());
  const [collapsedFolderIds, setCollapsedFolderIds] = useState<Set<string>>(new Set());
  const [foldersLoading, setFoldersLoading] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [run, setRun] = useState<BulkRun | null>(null);
  const [suggestions, setSuggestions] = useState<PendingSuggestion[]>([]);
  const [starting, setStarting] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isRunActive = run != null && ACTIVE_STATUSES.has(run.status);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const refreshRun = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/ai/mail/file-bulk/${id}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        run?: BulkRun;
        suggestions?: PendingSuggestion[];
        jobLastError?: string | null;
        error?: string;
      };
      if (!res.ok || !data.run) {
        const message = data.error ?? `HTTP ${res.status}`;
        console.error("[mail-cleanup] run status", message);
        setError(message);
        return;
      }
      setRun(data.run);
      setSuggestions(data.suggestions ?? []);
      if (data.jobLastError) {
        console.error("[mail-cleanup] queue", data.jobLastError);
        setError(data.jobLastError);
      } else {
        setError(null);
      }
      if (TERMINAL_STATUSES.has(data.run.status)) {
        stopPolling();
      }
    },
    [stopPolling],
  );

  const startPolling = useCallback(
    (id: string) => {
      stopPolling();
      void refreshRun(id);
      pollRef.current = setInterval(() => {
        void refreshRun(id);
      }, POLL_MS);
    },
    [refreshRun, stopPolling],
  );

  useEffect(() => () => stopPolling(), [stopPolling]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== "#cleanup") return;
    document.getElementById("cleanup")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const attachRun = useCallback(
    (id: string) => {
      setRunId(id);
      startPolling(id);
    },
    [startPolling],
  );

  // Erstes Konto vorauswählen, wenn Liste nicht leer.
  useEffect(() => {
    if (accounts.length === 0) {
      setSelectedAccountId("");
      return;
    }
    setSelectedAccountId((prev) =>
      prev && accounts.some((a) => a.id === prev) ? prev : accounts[0].id,
    );
  }, [accounts]);

  // Ordner laden bei Kontowechsel.
  useEffect(() => {
    if (!selectedAccountId) {
      setFolders([]);
      setCheckedFolderIds(new Set());
      setCollapsedFolderIds(new Set());
      return;
    }

    let cancelled = false;
    setFoldersLoading(true);
    setCheckedFolderIds(new Set());
    setCollapsedFolderIds(new Set());

    void (async () => {
      try {
        const res = await fetch("/api/mail/folders", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { folders: MailFolder[] };
        const filtered = (data.folders ?? []).filter(
          (f) =>
            f.account_id === selectedAccountId &&
            f.role !== "calendar" &&
            f.role !== "contacts",
        );
        if (!cancelled) setFolders(filtered);
      } finally {
        if (!cancelled) setFoldersLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedAccountId]);

  useEffect(() => {
    stopPolling();
    setRunId(null);
    setRun(null);
    setSuggestions([]);
    if (!selectedAccountId) return;

    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/ai/mail/file-bulk?accountId=${encodeURIComponent(selectedAccountId)}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { run?: BulkRun | null };
        if (cancelled || !data.run || !ACTIVE_STATUSES.has(data.run.status)) return;
        attachRun(data.run.id);
      } catch {
        // Aktiven Lauf optional nachladen — Start bleibt nutzbar.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedAccountId, attachRun, stopPolling]);

  const folderTree = useMemo(() => buildMailCleanupFolderTree(folders), [folders]);
  const visibleFolders = useMemo(
    () => flattenVisibleCleanupFolders(folderTree, collapsedFolderIds),
    [folderTree, collapsedFolderIds],
  );

  const toggleFolder = (folderId: string, checked: boolean) => {
    setCheckedFolderIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(folderId);
      else next.delete(folderId);
      return next;
    });
  };

  const toggleCollapsed = (folderId: string) => {
    setCollapsedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const startDisabled =
    !selectedAccountId ||
    checkedFolderIds.size === 0 ||
    starting ||
    isRunActive;

  const startCleanup = async () => {
    if (startDisabled) return;
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/mail/file-bulk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          accountId: selectedAccountId,
          folderIds: Array.from(checkedFolderIds),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { runId?: string; error?: string };
      if (res.status === 503) {
        setError(t("mail.ai.unavailable"));
        return;
      }
      if (res.status === 409 && data.runId) {
        attachRun(data.runId);
        return;
      }
      if (!res.ok) {
        const message = data.error ?? `HTTP ${res.status}`;
        console.error("[mail-cleanup] start", message);
        setError(message);
        return;
      }
      if (!data.runId) {
        setError(t("mail.ai.unavailable"));
        return;
      }
      attachRun(data.runId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setStarting(false);
    }
  };

  const patchRun = async (body: Record<string, string>) => {
    if (!runId) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/ai/mail/file-bulk/${runId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      await refreshRun(runId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setActionBusy(false);
    }
  };

  const runCounts = useMemo(() => {
    if (!run) return null;
    return t("mail.settings.cleanupProgress", {
      processed: run.processed_count,
      total: run.total_count,
      autoApplied: run.auto_applied_count,
      pending: run.pending_review_count,
      failed: run.failed_count,
    });
  }, [run]);

  const showReview = suggestions.length > 0 && run != null && run.status !== "cancelled";

  return (
    <section id="cleanup" className="scroll-mt-24 space-y-4 rounded-lg border p-4">
      <div>
        <h2 className="text-sm font-medium">{t("mail.settings.cleanupTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("mail.settings.cleanupIntro")}</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="mail-cleanup-account">{t("mail.settings.cleanupAccount")}</Label>
        <select
          id="mail-cleanup-account"
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={selectedAccountId}
          onChange={(e) => setSelectedAccountId(e.target.value)}
        >
          {accounts.length === 0 ? (
            <option value="">{t("mail.settings.cleanupAccount")}</option>
          ) : (
            accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {accountLabel(account)}
              </option>
            ))
          )}
        </select>
      </div>

      <div className="space-y-2">
        <Label>{t("mail.settings.cleanupFolders")}</Label>
        {foldersLoading ? (
          <p className="text-sm text-muted-foreground">…</p>
        ) : folders.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          <ul className="w-full space-y-0.5 rounded-md border p-2 text-left">
            {visibleFolders.map((node) => {
              const hasChildren = node.children.length > 0;
              const collapsed = collapsedFolderIds.has(node.folder.id);
              return (
                <li key={node.folder.id} className="text-left">
                  <div
                    className="flex w-fit max-w-full min-w-0 items-center justify-start gap-1"
                    style={{ paddingLeft: node.depth * 16 }}
                  >
                    {hasChildren ? (
                      <button
                        type="button"
                        className="flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted"
                        aria-expanded={!collapsed}
                        aria-label={
                          collapsed
                            ? t("mail.settings.cleanupExpandFolder", { name: node.folder.name })
                            : t("mail.settings.cleanupCollapseFolder", { name: node.folder.name })
                        }
                        onClick={() => toggleCollapsed(node.folder.id)}
                      >
                        <ChevronRight
                          className={cn("size-3.5 transition-transform", !collapsed && "rotate-90")}
                          aria-hidden
                        />
                      </button>
                    ) : (
                      <span className="inline-block size-6 shrink-0" aria-hidden />
                    )}
                    <label className="flex min-w-0 cursor-pointer items-center justify-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 rounded border"
                        checked={checkedFolderIds.has(node.folder.id)}
                        disabled={isRunActive || starting}
                        onChange={(e) => toggleFolder(node.folder.id, e.target.checked)}
                      />
                      <span className="min-w-0 truncate">{node.folder.name}</span>
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={startDisabled} onClick={() => void startCleanup()}>
          {starting || isRunActive ? t("mail.settings.cleanupRunning") : t("mail.settings.cleanupStart")}
        </Button>
        {isRunActive ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={actionBusy}
            onClick={() => void patchRun({ action: "cancel" })}
          >
            {t("mail.settings.cleanupCancel")}
          </Button>
        ) : null}
        {isRunActive && runCounts ? (
          <span className="text-xs text-muted-foreground">
            {t("mail.settings.cleanupRunning")} {runCounts}
          </span>
        ) : null}
        {run && run.status === "failed" ? (
          <span className="text-xs text-destructive">{t("mail.settings.cleanupFailed")}</span>
        ) : null}
        {run && (run.status === "done" || run.status === "cancelled") ? (
          <span className="text-xs text-muted-foreground">{t("mail.settings.cleanupDone")}</span>
        ) : null}
      </div>

      {showReview ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">{t("mail.settings.cleanupReview")}</h3>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={actionBusy}
                onClick={() => void patchRun({ action: "accept_all" })}
              >
                {t("mail.settings.cleanupAcceptAll")}
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <th className="px-2 py-1.5">{t("mail.ai.fileReason")}</th>
                  <th className="px-2 py-1.5 font-mono text-[10px] font-normal" />
                  <th className="px-2 py-1.5" />
                </tr>
              </thead>
              <tbody>
                {suggestions.map((s) => (
                  <tr key={s.id} className="border-b last:border-b-0">
                    <td className="px-2 py-1.5">{s.reason ?? "—"}</td>
                    <td className="px-2 py-1.5 font-mono text-xs">{shortenMessageId(s.message_id)}</td>
                    <td className="px-2 py-1.5 text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={actionBusy}
                          onClick={() =>
                            void patchRun({ action: "accept", suggestionId: s.id })
                          }
                        >
                          {t("mail.ai.fileApply")}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={actionBusy}
                          onClick={() =>
                            void patchRun({ action: "reject", suggestionId: s.id })
                          }
                        >
                          {t("mail.settings.cleanupReject")}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {error ? <p className={cn("text-sm text-destructive")}>{error}</p> : null}
    </section>
  );
}
