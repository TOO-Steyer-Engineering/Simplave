"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { InlineListSkeleton } from "@/components/ui/loading-skeletons";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { formDialogContentClass, formDialogFooterClass } from "@/lib/ui/dialog-form-patterns";
import { useT } from "@/i18n/useT";
import {
  loadContactDirectory,
  type ContactDirectoryEntry,
} from "@/app/(main)/dashboard/finance/contacts/actions";
import type { PartyContactDraft } from "@/lib/finance/party-address";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (contact: PartyContactDraft) => void;
  nested?: boolean;
};

export function PartnerContactPickerDialog({ open, onOpenChange, onPick, nested = false }: Props) {
  const t = useT();
  const [entries, setEntries] = useState<ContactDirectoryEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setLoading(true);
    loadContactDirectory()
      .then(setEntries)
      .finally(() => setLoading(false));
  }, [open]);

  const filtered = useMemo(() => {
    const list = entries ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((e) =>
      [e.name, e.email, e.phone, e.role, e.company].some((f) => f?.toLowerCase().includes(q)),
    );
  }, [entries, query]);

  const sourceLabel: Record<ContactDirectoryEntry["source"], string> = {
    customer: t("financeContacts.partyCustomer"),
    vendor: t("financeContacts.partyVendor"),
    free: t("financeContacts.partyFree"),
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(formDialogContentClass, nested && "z-[60]")}
        open={open}
        showCloseButton
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("financeParty.picker.title")}</DialogTitle>
          <DialogDescription>{t("financeParty.picker.description")}</DialogDescription>
        </DialogHeader>

        <ModalDialogBody variant="form" centered={false}>
        <div className="relative shrink-0">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("financeContacts.filterPlaceholder")}
            className="pl-8"
            autoFocus
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {loading ? (
            <InlineListSkeleton rows={6} className="py-2" />
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("financeContacts.none")}</p>
          ) : (
            <ul className="divide-y">
              {filtered.map((entry) => (
                <li key={`${entry.source}-${entry.id}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick({
                        name: entry.name,
                        email: entry.email,
                        phone: entry.phone,
                        role: entry.role,
                      });
                      onOpenChange(false);
                    }}
                    className="flex w-full items-start justify-between gap-3 px-1 py-2.5 text-left hover:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{entry.name}</p>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                        {entry.role ? <span>{entry.role}</span> : null}
                        {entry.email ? <span>{entry.email}</span> : null}
                        {entry.phone ? <span>{entry.phone}</span> : null}
                      </div>
                    </div>
                    <div className="shrink-0 text-right text-xs text-muted-foreground">
                      <p>{sourceLabel[entry.source]}</p>
                      {entry.company ? <p className="truncate">{entry.company}</p> : null}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        </ModalDialogBody>

        <DialogFooter bleed={false} className={formDialogFooterClass}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
