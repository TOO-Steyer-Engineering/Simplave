"use client";

import type { ReactNode } from "react";
import { Building2 } from "lucide-react";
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
import { formatPartyDisplayNumber } from "@/lib/finance/party-display-number";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { useT } from "@/i18n/useT";
import { useMemo } from "react";

export type CustomerBrowseRow = {
  id: string;
  customer_number: string | null;
  name: string;
  vat_id: string | null;
  status: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  primary_contact_id: string | null;
  primary_contact_name: string | null;
  primary_contact_role: string | null;
  primary_contact_email: string | null;
  primary_contact_phone: string | null;
};

type ItemProps = {
  customer: CustomerBrowseRow;
  hubSelected: boolean;
  onSelect: (customerId: string) => void;
  statusLabel: string;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  onOpenView?: (customerId: string) => void;
};

function customerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

function CustomerBrowseListItem({
  customer,
  hubSelected,
  onSelect,
  statusLabel,
  documentMenuCapabilities,
  onOpenView,
}: ItemProps) {
  const t = useT();
  const numberLabel =
    formatPartyDisplayNumber("customer", customer.customer_number) ?? null;
  const metaParts = [
    customer.primary_contact_name?.trim() || null,
    customer.vat_id?.trim() || null,
  ].filter(Boolean);

  const baseActions = useMemo<ListTableRowAction[]>(
    () => [
      {
        id: "open-hub-detail",
        label: t("finance.partners.selectCustomer"),
        onSelect: () => onSelect(customer.id),
      },
      ...(onOpenView
        ? [
            {
              id: "open-view",
              label: t("common.details"),
              onSelect: () => onOpenView(customer.id),
            },
          ]
        : []),
    ],
    [customer.id, onOpenView, onSelect, t],
  );

  const contextMenuActions = useEntityDocumentRowActions(
    baseActions,
    {
      entityType: "customer",
      entityId: customer.id,
      customerId: customer.id,
      displayName: customer.name,
    },
    documentMenuCapabilities,
  );

  const item = (
    <Item
      variant={hubSelected ? "muted" : "default"}
      className="cursor-pointer flex-nowrap"
      onClick={() => onSelect(customer.id)}
    >
      <ItemMedia>
        <Avatar>
          <AvatarFallback>
            {customerInitials(customer.name) || <Building2 className="size-4" />}
          </AvatarFallback>
        </Avatar>
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full">
          <span className="truncate">{customer.name}</span>
          <Badge
            variant={entityStatusBadgeVariant(customer.status)}
            className="shrink-0 text-[0.65rem]"
          >
            {statusLabel}
          </Badge>
          {numberLabel ? (
            <span className="shrink-0 font-mono text-xs text-muted-foreground" data-list-number>
              {numberLabel}
            </span>
          ) : null}
        </ItemTitle>
        {customer.email?.trim() ? (
          <ItemDescription className="truncate">{customer.email.trim()}</ItemDescription>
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
  customers: CustomerBrowseRow[];
  emptyMessage: string;
  selectedCustomerId: string;
  onSelect: (customerId: string) => void;
  statusLabels: Record<string, string>;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  headerActions?: ReactNode;
  onOpenView?: (customerId: string) => void;
};

export function CustomersBrowseList({
  customers,
  emptyMessage,
  selectedCustomerId,
  onSelect,
  statusLabels,
  documentMenuCapabilities,
  headerActions,
  onOpenView,
}: Props) {
  const t = useT();

  return (
    <section
      aria-label={t("finance.customers.title")}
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
        {customers.length > 0 ? (
          <ItemGroup className="gap-1 p-2">
            {customers.map((customer) => (
              <CustomerBrowseListItem
                key={customer.id}
                customer={customer}
                hubSelected={customer.id === selectedCustomerId}
                onSelect={onSelect}
                statusLabel={statusLabels[customer.status] ?? customer.status}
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
