"use client";

import type { ReactNode } from "react";
import { useMemo } from "react";
import { User } from "lucide-react";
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
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { useT } from "@/i18n/useT";
import {
  memberPersonDisplayName,
  type MemberPersonAggregate,
} from "./_lib/project-members-client-query";

type ItemProps = {
  person: MemberPersonAggregate;
  hubSelected: boolean;
  onSelect: (employeeId: string) => void;
};

function personInitials(person: MemberPersonAggregate): string {
  const first = (person.employeeFirstName ?? "").trim();
  const last = (person.employeeLastName ?? "").trim();
  const fromName = `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
  if (fromName) return fromName;
  const empNo = (person.employeeNumber ?? "").trim();
  return empNo.slice(0, 2).toUpperCase() || "?";
}

function MembersBrowseListItem({ person, hubSelected, onSelect }: ItemProps) {
  const t = useT();
  const name = memberPersonDisplayName(person);
  const empNo = (person.employeeNumber ?? "").trim();
  const projectCount = person.memberships.length;

  const contextMenuActions = useMemo<ListTableRowAction[]>(
    () => [
      {
        id: "open-hub-detail",
        label: t("finance.partners.selectMember"),
        onSelect: () => onSelect(person.employeeId),
      },
    ],
    [onSelect, person.employeeId, t],
  );

  const item = (
    <Item
      variant={hubSelected ? "muted" : "default"}
      className="cursor-pointer flex-nowrap"
      onClick={() => onSelect(person.employeeId)}
    >
      <ItemMedia>
        <Avatar>
          <AvatarFallback>
            {personInitials(person) || <User className="size-4" />}
          </AvatarFallback>
        </Avatar>
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full">
          <span className="truncate">{name}</span>
          <Badge
            variant={entityStatusBadgeVariant(person.employeeIsActive ? "active" : "blocked")}
            className="shrink-0 text-[0.65rem]"
          >
            {person.employeeIsActive ? t("common.active") : t("common.inactive")}
          </Badge>
          {projectCount > 0 ? (
            <Badge variant="neutral" className="shrink-0 text-[0.65rem]">
              {t("common.projectCount", { count: projectCount })}
            </Badge>
          ) : null}
          {empNo ? (
            <span className="shrink-0 font-mono text-xs text-muted-foreground" data-list-number>
              {empNo}
            </span>
          ) : null}
        </ItemTitle>
        {empNo ? (
          <ItemDescription className="truncate">
            {t("common.id")}: {empNo}
          </ItemDescription>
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
  persons: MemberPersonAggregate[];
  emptyMessage: string;
  selectedEmployeeId: string;
  onSelect: (employeeId: string) => void;
  headerActions?: ReactNode;
};

export function MembersBrowseList({
  persons,
  emptyMessage,
  selectedEmployeeId,
  onSelect,
  headerActions,
}: Props) {
  const t = useT();

  return (
    <section
      aria-label={t("projects.members.pageTitle")}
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
        {persons.length > 0 ? (
          <ItemGroup className="gap-1 p-2">
            {persons.map((person) => (
              <MembersBrowseListItem
                key={person.employeeId}
                person={person}
                hubSelected={person.employeeId === selectedEmployeeId}
                onSelect={onSelect}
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
