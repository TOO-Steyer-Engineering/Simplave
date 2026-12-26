"use client";

import type { ReactNode } from "react";
import { useMemo } from "react";
import { UserRound } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import { useEntityDocumentRowActions } from "@/lib/documents/use-entity-document-context-menu-actions";
import {
  companyCellLabel,
  type ContactBookRow,
} from "@/lib/finance/finance-contacts-client-query";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { useT } from "@/i18n/useT";

function partyTypeBadgeVariant(partyType: ContactBookRow["partyType"]) {
  if (partyType === "customer") return "default" as const;
  if (partyType === "vendor") return "secondary" as const;
  return "neutral" as const;
}

function contactInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

type ItemProps = {
  contact: ContactBookRow;
  hubSelected: boolean;
  onSelect: (contactId: string, partyType: ContactBookRow["partyType"]) => void;
  partyTypeLabel: string;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  onOpenView?: (contact: ContactBookRow) => void;
};

function ContactBrowseListItem({
  contact,
  hubSelected,
  onSelect,
  partyTypeLabel,
  documentMenuCapabilities,
  onOpenView,
}: ItemProps) {
  const t = useT();
  const company = companyCellLabel(contact);
  const numberLabel = contact.contactNumber?.trim() || null;
  const metaParts = [
    contact.role?.trim() || null,
    company !== "—" ? company : null,
  ].filter(Boolean);

  const baseActions = useMemo<ListTableRowAction[]>(
    () => [
      {
        id: "open-hub-detail",
        label: t("finance.partners.selectContact"),
        onSelect: () => onSelect(contact.id, contact.partyType),
      },
      ...(onOpenView
        ? [
            {
              id: "open-view",
              label: t("common.details"),
              onSelect: () => onOpenView(contact),
            },
          ]
        : []),
    ],
    [contact, onOpenView, onSelect, t],
  );

  const contextMenuActions = useEntityDocumentRowActions(
    baseActions,
    {
      entityType: "contact",
      entityId: contact.id,
      customerId: contact.partyType === "customer" ? contact.partyId : null,
      displayName: contact.name,
      customerName: contact.partyType === "customer" ? contact.partyName : null,
    },
    documentMenuCapabilities,
  );

  const item = (
    <Item
      variant={hubSelected ? "muted" : "default"}
      className="cursor-pointer flex-nowrap"
      onClick={() => onSelect(contact.id, contact.partyType)}
    >
      <ItemMedia>
        <Avatar>
          <AvatarFallback>
            {contactInitials(contact.name) || <UserRound className="size-4" />}
          </AvatarFallback>
        </Avatar>
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full">
          <span className="truncate">{contact.name}</span>
          <Badge
            variant={partyTypeBadgeVariant(contact.partyType)}
            className="shrink-0 text-[0.65rem]"
          >
            {partyTypeLabel}
          </Badge>
          {contact.isPrimary ? (
            <Badge variant="default" className="shrink-0 text-[0.65rem]">
              {t("financeContacts.primaryBadge")}
            </Badge>
          ) : null}
          {numberLabel ? (
            <span className="shrink-0 font-mono text-xs text-muted-foreground" data-list-number>
              {numberLabel}
            </span>
          ) : null}
        </ItemTitle>
        {contact.email?.trim() ? (
          <ItemDescription className="truncate">{contact.email.trim()}</ItemDescription>
        ) : null}
        {metaParts.length > 0 ? (
          <ItemDescription className="truncate">{metaParts.join(" · ")}</ItemDescription>
        ) : null}
      </ItemContent>
    </Item>
  );

  return (
    <AppContextMenuSurface actions={contextMenuActions} render={<div className="w-full" />}>
      {item}
    </AppContextMenuSurface>
  );
}

type Props = {
  contacts: ContactBookRow[];
  emptyMessage: string;
  selectedContactId: string;
  selectedPartyType: string;
  onSelect: (contactId: string, partyType: ContactBookRow["partyType"]) => void;
  partyTypeLabels: Record<ContactBookRow["partyType"], string>;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  headerActions?: ReactNode;
  onOpenView?: (contact: ContactBookRow) => void;
};

export function ContactsBrowseList({
  contacts,
  emptyMessage,
  selectedContactId,
  selectedPartyType,
  onSelect,
  partyTypeLabels,
  documentMenuCapabilities,
  headerActions,
  onOpenView,
}: Props) {
  const t = useT();

  return (
    <section
      aria-label={t("financeContacts.title")}
      className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden"
    >
      {headerActions ? (
        <div className="flex h-9 min-h-9 shrink-0 items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3">
          <div className="ml-auto flex min-w-0 items-center justify-end gap-2">
            {headerActions}
          </div>
        </div>
      ) : null}
      <ScrollArea className="min-h-0 flex-1">
        {contacts.length > 0 ? (
          <ItemGroup className="gap-1 p-2">
            {contacts.map((contact) => (
              <ContactBrowseListItem
                key={`${contact.partyType}-${contact.id}`}
                contact={contact}
                hubSelected={
                  contact.id === selectedContactId && contact.partyType === selectedPartyType
                }
                onSelect={onSelect}
                partyTypeLabel={partyTypeLabels[contact.partyType]}
                documentMenuCapabilities={documentMenuCapabilities}
                onOpenView={onOpenView}
              />
            ))}
          </ItemGroup>
        ) : (
          <Empty className="h-full border-0">
            <EmptyHeader>
              <EmptyTitle>{emptyMessage}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
      </ScrollArea>
    </section>
  );
}
