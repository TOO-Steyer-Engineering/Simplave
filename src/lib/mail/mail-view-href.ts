import { Routes } from "@/lib/routes";
import type { MailMessageListFilter } from "./mail-query-keys";

/** Listenstand der Mail-UI in der URL (Filter, Ordner, geoeffnete Mail). */
export type MailViewState = {
  folderId: string | null;
  messageId: string | null;
  search: string;
  filter: MailMessageListFilter;
};

function isOn(value: string | undefined): boolean {
  return value === "1" || value === "true";
}

export function parseMailViewSearch(input: {
  folder?: string;
  message?: string;
  q?: string;
  unread?: string;
  flagged?: string;
  unassigned?: string;
  tag?: string;
}): MailViewState {
  const tag = input.tag?.trim();
  return {
    folderId: input.folder?.trim() || null,
    messageId: input.message?.trim() || null,
    search: input.q?.trim() ?? "",
    filter: {
      unread: isOn(input.unread) || undefined,
      flagged: isOn(input.flagged) || undefined,
      unassigned: isOn(input.unassigned) || undefined,
      tag: tag || undefined,
    },
  };
}

export function buildMailViewHref(state: MailViewState): string {
  const params = new URLSearchParams();
  if (state.folderId) params.set("folder", state.folderId);
  if (state.messageId) params.set("message", state.messageId);
  if (state.search.trim()) params.set("q", state.search.trim());
  if (state.filter.unread) params.set("unread", "1");
  if (state.filter.flagged) params.set("flagged", "1");
  if (state.filter.unassigned) params.set("unassigned", "1");
  if (state.filter.tag) params.set("tag", state.filter.tag);
  const qs = params.toString();
  return qs ? `${Routes.mail.root}?${qs}` : Routes.mail.root;
}

/** Ohne RSC-Reload: Filter bleiben, Browser-Zurück vom Office findet denselben Stand. */
export function replaceMailViewUrl(href: string): void {
  if (typeof window === "undefined") return;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === href) return;
  window.history.replaceState(window.history.state, "", href);
}
