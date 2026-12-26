"use client";

import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useT } from "@/i18n/useT";

export type DocumentMoreAction = {
  id: string;
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

/** „⋯“ im Belegkopf: seltene Aktionen (Stornieren, Ablehnen …). */
export function DocumentMoreMenu({ actions }: { actions: DocumentMoreAction[] }) {
  const t = useT();
  if (actions.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button type="button" variant="outline" size="default" aria-label={t("financeDocumentPage.more")} data-document-more />}
      >
        <MoreHorizontal className="size-4" strokeWidth={1.5} aria-hidden />
      </DropdownMenuTrigger>
      {/* Breite nach dem längsten Eintrag, kein Umbruch („Zahlungserinnerung erstellen“). */}
      <DropdownMenuContent align="end" className="w-max min-w-48 max-w-[calc(100vw-1.5rem)]">
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.id}
            disabled={action.disabled}
            variant={action.destructive ? "destructive" : "default"}
            onClick={action.onSelect}
            data-document-more-item={action.id}
            className="whitespace-nowrap"
          >
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
