"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";

import { saveMailboxSignature } from "@/app/(main)/dashboard/mail/signature/mailbox-signature-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  isMailboxSignatureKind,
  type MailboxSignatureDirectoryItem,
} from "@/lib/mail/mailbox-signature";
import { renderSignatureHtml, signatureHtmlToText } from "@/lib/mail/signature-render";
import type { MailAccount } from "@/lib/mail/types";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/useT";

function kindLabelKey(kind: MailAccount["kind"]): string {
  if (kind === "personal") return "mail.settings.kindPersonal";
  if (kind === "team") return "mail.settings.kindTeam";
  return "mail.settings.kindShared";
}

function MailboxSignatureSheet({
  item,
  open,
  onOpenChange,
}: {
  item: MailboxSignatureDirectoryItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const [draftHtml, setDraftHtml] = useState(item.overrideHtml ?? "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const appliedRef = useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      Link.configure({ openOnClick: false }),
      Image,
      TableKit.configure({ table: { resizable: false } }),
    ],
    content: "",
    immediatelyRender: false,
    onUpdate({ editor: current }) {
      setDraftHtml(current.getHTML());
    },
  });

  useEffect(() => {
    if (!editor || appliedRef.current) return;
    appliedRef.current = true;
    editor.commands.setContent(item.overrideHtml || "<p></p>");
  }, [editor, item.overrideHtml]);

  const livePreviewHtml = useMemo(
    () =>
      renderSignatureHtml({
        templateHtml: item.templateHtml,
        personalBlockHtml: draftHtml,
        placeholders: item.placeholders,
      }),
    [item.templateHtml, item.placeholders, draftHtml],
  );

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    try {
      const html = editor?.getHTML() ?? draftHtml;
      const result = await saveMailboxSignature(
        item.accountId,
        signatureHtmlToText(html).trim() ? html : null,
      );
      if (!("ok" in result) || result.ok !== true) {
        setSaveError(t("settings.mailSignature.saveFailed"));
        return;
      }
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    if (!item.hasOverride) return;
    setSaving(true);
    setSaveError(null);
    try {
      const result = await saveMailboxSignature(item.accountId, null);
      if (!("ok" in result) || result.ok !== true) {
        setSaveError(t("settings.mailSignature.saveFailed"));
        return;
      }
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          "flex w-full flex-col gap-4 overflow-y-auto",
          "data-[side=right]:w-[min(52rem,92vw)] data-[side=right]:sm:max-w-[52rem]",
        )}
      >
        <SheetHeader>
          <SheetTitle>
            {t("settings.mailSignature.sheetTitle", { email: item.emailAddress })}
          </SheetTitle>
          <SheetDescription>{t("settings.mailSignature.sheetIntro")}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-4">
          <div>
            <p className="mb-1 text-sm text-muted-foreground">
              {t("settings.mailSignature.sheetContent")}
            </p>
            <div className="min-h-[7rem] rounded-lg border border-border bg-background px-3 py-2 [&_.tiptap]:min-h-[6rem] [&_.tiptap]:outline-none">
              <EditorContent editor={editor} />
            </div>
          </div>
          <div>
            <p className="mb-1 text-sm text-muted-foreground">
              {t("settings.mailSignature.preview")}
            </p>
            <div
              className="min-h-[6rem] overflow-x-auto rounded-lg border border-border/60 bg-muted/30 p-3 text-sm"
              dangerouslySetInnerHTML={{ __html: livePreviewHtml }}
            />
          </div>
        </div>
        {saveError ? <p className="px-4 text-sm text-destructive">{saveError}</p> : null}
        <SheetFooter className="flex-row justify-end gap-2">
          {item.hasOverride ? (
            <Button type="button" variant="outline" disabled={saving} onClick={() => void handleReset()}>
              {t("settings.mailSignature.sheetReset")}
            </Button>
          ) : null}
          <Button type="button" disabled={saving} onClick={() => void handleSave()}>
            {t("settings.mailSignature.save")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function MailboxSignatureCard({
  item,
  onOpenEditor,
  onOpenSheet,
}: {
  item: MailboxSignatureDirectoryItem;
  onOpenEditor: () => void;
  onOpenSheet: () => void;
}) {
  const t = useT();
  const showDefaultBadge = !item.hasOverride && isMailboxSignatureKind(item.kind);

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-medium">{item.displayName}</span>
          <span className="text-sm text-muted-foreground">{item.emailAddress}</span>
          <span className="text-xs text-muted-foreground">{t(kindLabelKey(item.kind))}</span>
        </div>
        {showDefaultBadge ? (
          <Badge variant="secondary">{t("settings.mailSignature.badgeDefault")}</Badge>
        ) : null}
      </div>
      <div
        className="rounded-md border border-border/60 bg-muted/30 p-3 text-sm"
        dangerouslySetInnerHTML={{ __html: item.previewHtml }}
      />
      {item.editTarget === "editor" ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => onOpenEditor()}
        >
          {t("settings.mailSignature.openEditor")}
        </Button>
      ) : null}
      {item.editTarget === "sheet" ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => onOpenSheet()}
        >
          {t("settings.mailSignature.editMailbox")}
        </Button>
      ) : null}
    </div>
  );
}

export function MailboxSignatureList({
  items,
  onOpenEditor,
}: {
  items: MailboxSignatureDirectoryItem[];
  onOpenEditor: () => void;
}) {
  const t = useT();
  const [sheetItem, setSheetItem] = useState<MailboxSignatureDirectoryItem | null>(null);

  if (items.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{t("settings.mailSignature.listEmpty")}</EmptyTitle>
          <EmptyDescription>{t("settings.mailSignature.listEmptyHint")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <MailboxSignatureCard
          key={item.accountId}
          item={item}
          onOpenEditor={onOpenEditor}
          onOpenSheet={() => setSheetItem(item)}
        />
      ))}
      {sheetItem ? (
        <MailboxSignatureSheet
          item={sheetItem}
          open={Boolean(sheetItem)}
          onOpenChange={(open) => {
            if (!open) setSheetItem(null);
          }}
        />
      ) : null}
    </div>
  );
}
