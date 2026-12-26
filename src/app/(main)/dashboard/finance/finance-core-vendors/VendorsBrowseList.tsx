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
import type { VendorListRow } from "./FinanceVendorsClient";

type ItemProps = {
  vendor: VendorListRow;
  hubSelected: boolean;
  onSelect: (vendorId: string) => void;
  statusLabel: string;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  onOpenView?: (vendorId: string) => void;
};

function vendorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

function VendorBrowseListItem({
  vendor,
  hubSelected,
  onSelect,
  statusLabel,
  documentMenuCapabilities,
  onOpenView,
}: ItemProps) {
  const t = useT();
  const numberLabel =
    formatPartyDisplayNumber("vendor", vendor.vendor_number) ?? null;
  const metaParts = [
    vendor.primary_contact_name?.trim() || null,
    vendor.vat_id?.trim() || null,
  ].filter(Boolean);

  const baseActions = useMemo<ListTableRowAction[]>(
    () => [
      {
        id: "open-hub-detail",
        label: t("finance.partners.selectVendor"),
        onSelect: () => onSelect(vendor.id),
      },
      ...(onOpenView
        ? [
            {
              id: "open-view",
              label: t("common.details"),
              onSelect: () => onOpenView(vendor.id),
            },
          ]
        : []),
    ],
    [onOpenView, onSelect, t, vendor.id],
  );

  const contextMenuActions = useEntityDocumentRowActions(
    baseActions,
    {
      entityType: "vendor",
      entityId: vendor.id,
      displayName: vendor.name,
    },
    documentMenuCapabilities,
  );

  const item = (
    <Item
      variant={hubSelected ? "muted" : "default"}
      className="cursor-pointer flex-nowrap"
      onClick={() => onSelect(vendor.id)}
    >
      <ItemMedia>
        <Avatar>
          <AvatarFallback>
            {vendorInitials(vendor.name) || <Building2 className="size-4" />}
          </AvatarFallback>
        </Avatar>
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full">
          <span className="truncate">{vendor.name}</span>
          <Badge
            variant={entityStatusBadgeVariant(vendor.status)}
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
        {vendor.email?.trim() ? (
          <ItemDescription className="truncate">{vendor.email.trim()}</ItemDescription>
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
  vendors: VendorListRow[];
  emptyMessage: string;
  selectedVendorId: string;
  onSelect: (vendorId: string) => void;
  statusLabels: Record<string, string>;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  headerActions?: ReactNode;
  onOpenView?: (vendorId: string) => void;
};

export function VendorsBrowseList({
  vendors,
  emptyMessage,
  selectedVendorId,
  onSelect,
  statusLabels,
  documentMenuCapabilities,
  headerActions,
  onOpenView,
}: Props) {
  const t = useT();

  return (
    <section
      aria-label={t("financeVendors.title")}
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
        {vendors.length > 0 ? (
          <ItemGroup className="gap-1 p-2">
            {vendors.map((vendor) => (
              <VendorBrowseListItem
                key={vendor.id}
                vendor={vendor}
                hubSelected={vendor.id === selectedVendorId}
                onSelect={onSelect}
                statusLabel={statusLabels[vendor.status] ?? vendor.status}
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
