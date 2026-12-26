"use client";

import type { ReactNode } from "react";
import { AppTableContextRow } from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import type {
  EntityDocumentContext,
  EntityDocumentMenuCapabilities,
} from "@/lib/documents/entity-document-context";
import { useEntityDocumentRowActions } from "@/lib/documents/use-entity-document-context-menu-actions";

type Props = {
  contextMenuActions: ListTableRowAction[];
  entityContext: EntityDocumentContext;
  capabilities: EntityDocumentMenuCapabilities;
  rowKey: string;
  children: ReactNode;
  className?: string;
};

/** Tabellenzeile mit CRM-Dokument-Kontextmenü (Hook-safe pro Zeile). */
export function EntityDocumentContextRow({
  contextMenuActions,
  entityContext,
  capabilities,
  rowKey,
  children,
  className,
}: Props) {
  const actions = useEntityDocumentRowActions(contextMenuActions, entityContext, capabilities);

  return (
    <AppTableContextRow key={rowKey} contextMenuActions={actions} className={className}>
      {children}
    </AppTableContextRow>
  );
}
