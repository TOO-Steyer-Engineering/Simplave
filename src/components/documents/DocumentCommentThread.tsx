"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { CollaborationThreadViewModel } from "@/lib/documents/document-collaboration-view-model";

export type DocumentCommentThreadLabels = {
  replyAction: string;
  archiveAction: string;
  threadStates: Record<string, string>;
};

type Props = {
  thread: CollaborationThreadViewModel;
  labels: DocumentCommentThreadLabels;
  onReply?: (rootCommentId: string) => void;
};

export function DocumentCommentThread({ thread, labels, onReply }: Props) {
  const fmt = useRegionalFormatters();
  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">{thread.rootComment.authorLabel ?? "—"}</span>
        <span className="text-[10px] text-muted-foreground">{fmt.dateTime(thread.rootComment.createdAt)}</span>
      </div>
      <p className="text-xs">{thread.rootComment.bodyText}</p>
      {thread.replies.length > 0 && (
        <ul className="pl-3 border-l space-y-1.5">
          {thread.replies.map((r) => (
            <li key={r.id} className="text-xs">
              <span className="font-medium">{r.authorLabel ?? "—"}</span>
              <span className="text-muted-foreground ml-1">{fmt.dateTime(r.createdAt)}</span>
              <p className="text-muted-foreground">{r.bodyText}</p>
            </li>
          ))}
        </ul>
      )}
      <button onClick={() => onReply?.(thread.rootComment.id)} className="text-[10px] text-[var(--theme-link)] hover:underline">
        {labels.replyAction}
      </button>
    </div>
  );
}
