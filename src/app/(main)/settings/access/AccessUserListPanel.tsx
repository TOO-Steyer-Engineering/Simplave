"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyDescription,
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
import { EMPLOYEE_HUB_PANEL_HEAD_CLASS } from "@/app/(main)/dashboard/hr/hr-core-employees/EmployeeDetailContextTabs";
import { useT } from "@/i18n/useT";
import type { AccessSettingsUrlParams } from "@/lib/settings/access-settings-url";
import type { ManagedUserListItem } from "@/lib/settings/managed-user-admin.types";

type Props = {
  users: ManagedUserListItem[];
  params: AccessSettingsUrlParams;
  selectedUserId: string;
  onSelect: (userId: string) => void;
  headerActions?: ReactNode;
};

function userLabel(user: ManagedUserListItem) {
  return user.displayName ?? user.email ?? user.id;
}

function userInitials(user: ManagedUserListItem) {
  const source = user.displayName?.trim() || user.email?.trim() || user.id;
  return (
    source
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

function userAccessibleLabel(
  user: ManagedUserListItem,
  t: ReturnType<typeof useT>,
) {
  const label = userLabel(user);
  const email =
    user.displayName && user.email
      ? t("settings.access.users.itemAriaEmail", { email: user.email })
      : null;
  const status = t("settings.access.users.itemAriaStatus", {
    status: user.suspended
      ? t("settings.access.status.suspended")
      : t("settings.access.status.active"),
  });
  const employee = user.employeeId ? t("settings.access.users.itemAriaEmployee") : null;
  return [label, email, status, employee].filter(Boolean).join(", ");
}

export function AccessUserListPanel({
  users,
  params,
  selectedUserId,
  onSelect,
  headerActions,
}: Props) {
  const t = useT();
  const visibleUsers = useMemo(
    () =>
      users.filter((user) => {
        const queryMatch =
          !params.q ||
          `${user.displayName ?? ""} ${user.email ?? ""}`
            .toLowerCase()
            .includes(params.q.toLowerCase());
        const statusMatch =
          !params.status ||
          (params.status === "active" ? !user.suspended : user.suspended);
        const roleMatch =
          !params.role ||
          (params.role === "__none__"
            ? user.roleIds.length === 0
            : user.roleIds.includes(params.role));
        return queryMatch && statusMatch && roleMatch;
      }),
    [params.q, params.role, params.status, users],
  );
  const [focusedUserId, setFocusedUserId] = useState(selectedUserId);
  const optionRefs = useRef(new Map<string, HTMLDivElement>());
  const selectedIsVisible = visibleUsers.some(
    (user) => user.id === selectedUserId,
  );
  const fallbackUserId = selectedIsVisible
    ? selectedUserId
    : (visibleUsers[0]?.id ?? "");
  const rovingUserId = visibleUsers.some(
    (user) => user.id === focusedUserId,
  )
    ? focusedUserId
    : fallbackUserId;

  useEffect(() => {
    if (focusedUserId !== rovingUserId) {
      setFocusedUserId(rovingUserId);
    }
  }, [focusedUserId, rovingUserId]);

  function focusOption(index: number) {
    const target = visibleUsers[index];
    if (!target) return;
    setFocusedUserId(target.id);
    optionRefs.current.get(target.id)?.focus();
  }

  return (
    <section
      aria-label={t("settings.access.users.listAriaLabel")}
      className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden"
    >
      {headerActions ? (
        <div className={EMPLOYEE_HUB_PANEL_HEAD_CLASS}>
          <div className="ml-auto flex min-w-0 items-center justify-end gap-2">{headerActions}</div>
        </div>
      ) : null}
      <ScrollArea className="min-h-0 flex-1">
        {visibleUsers.length > 0 ? (
          <ItemGroup
            role="listbox"
            aria-label={t("settings.access.users.listboxAriaLabel")}
            className="gap-1 p-2"
          >
            {visibleUsers.map((user) => {
              const selected = user.id === selectedUserId;
              const currentIndex = visibleUsers.indexOf(user);
              const activate = () => onSelect(user.id);
              return (
                <Item
                  key={user.id}
                  ref={(node) => {
                    if (node) optionRefs.current.set(user.id, node);
                    else optionRefs.current.delete(user.id);
                  }}
                  role="option"
                  tabIndex={user.id === rovingUserId ? 0 : -1}
                  aria-selected={selected}
                  aria-label={userAccessibleLabel(user, t)}
                  data-user-id={user.id}
                  variant={selected ? "muted" : "default"}
                  className="cursor-pointer flex-nowrap"
                  onClick={activate}
                  onFocus={() => setFocusedUserId(user.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      activate();
                    } else if (event.key === "ArrowDown") {
                      event.preventDefault();
                      focusOption((currentIndex + 1) % visibleUsers.length);
                    } else if (event.key === "ArrowUp") {
                      event.preventDefault();
                      focusOption(
                        (currentIndex - 1 + visibleUsers.length) %
                          visibleUsers.length,
                      );
                    } else if (event.key === "Home") {
                      event.preventDefault();
                      focusOption(0);
                    } else if (event.key === "End") {
                      event.preventDefault();
                      focusOption(visibleUsers.length - 1);
                    }
                  }}
                >
                  <ItemMedia>
                    <Avatar>
                      {user.avatarUrl ? (
                        <AvatarImage src={user.avatarUrl} alt="" />
                      ) : null}
                      <AvatarFallback>{userInitials(user)}</AvatarFallback>
                    </Avatar>
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="max-w-full">
                      <span className="truncate">{userLabel(user)}</span>
                      {user.employeeId ? (
                        <Badge variant="neutral">
                          {t("settings.access.users.employeeBadge")}
                        </Badge>
                      ) : null}
                      {user.guestOf ? (
                        <Badge variant="outline">{t("settings.access.guest.badge")}</Badge>
                      ) : null}
                      {user.suspended ? (
                        <Badge variant="neutral">
                          {t("settings.access.status.suspended")}
                        </Badge>
                      ) : null}
                    </ItemTitle>
                    {user.guestOf ? (
                      <ItemDescription className="truncate">
                        {t("settings.access.guest.homeLine", { tenant: user.guestOf.tenantName })}
                      </ItemDescription>
                    ) : null}
                    {user.email && user.displayName ? (
                      <ItemDescription className="truncate">
                        {user.email}
                      </ItemDescription>
                    ) : null}
                    {user.roleNames.length > 0 ? (
                      <ItemDescription className="truncate">
                        {user.roleNames.join(", ")}
                      </ItemDescription>
                    ) : null}
                  </ItemContent>
                </Item>
              );
            })}
          </ItemGroup>
        ) : (
          <Empty className="h-full border-0">
            <EmptyHeader>
              <EmptyTitle>{t("settings.access.users.empty.title")}</EmptyTitle>
              <EmptyDescription>
                {t("settings.access.users.empty.description")}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </ScrollArea>
    </section>
  );
}
