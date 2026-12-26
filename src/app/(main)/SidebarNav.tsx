"use client";

import NextLink from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, createContext, type ComponentProps, type ReactNode } from "react";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  sidebarMenuButtonVariants,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  chunkSidebarItemsByGroupLabel,
  getActiveItemHrefInSection,
  getSectionContainingPath,
  isSidebarDialogItem,
  sidebarItemStartsAfterGroup,
  type SidebarItem,
  type SidebarSection,
  type SidebarSubItem,
} from "@/lib/nav/sidebar-nav-utils";
import { cn } from "@/lib/utils";
import {
  getSectionItemActiveLevel,
  getSidebarSubItemActiveLevel,
  sidebarNavActiveLevelClass,
  sidebarSectionHeaderButtonClass,
  type SidebarNavActiveLevel,
} from "@/lib/nav/sidebar-nav-styles";
import {
  sidebarCompactItemClass,
  sidebarCompactItemContentClass,
  sidebarCompactLabelClass,
  sidebarCompactSubmenuIndentClass,
} from "@/lib/nav/sidebar-compact-layout";
import { unwrapCompactHubSection } from "@/lib/nav/fold-group-label-items-for-compact";
import { SidebarSubmenuIcon } from "@/lib/nav/sidebar-submenu-icons";
import { DndContext, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent, KeyboardSensor } from "@dnd-kit/core";
import { NavIconFavorites } from "@/lib/nav-section-icons";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { SidebarDialogNavItem } from "@/components/navigation/sidebar-dialog-nav-item";
import { FavoriteNavProvider, FavoriteNavWrap, FavoriteRowActions, useFavoriteNav } from "@/components/navigation/sidebar-favorite-nav";
import { useT } from "@/i18n/useT";
import {
  FAVORITES_SECTION_ID,
  composeSidebarWithFavorites,
  resolveFavoriteItems,
} from "@/lib/nav/sidebar-favorites";
import { filterSidebarForMobile } from "@/lib/nav/mobile-sidebar-items";
import { isMfaSetupPath } from "@/lib/auth/mfa-status";
import { useNavDensityContext } from "@/lib/nav/nav-density-context";
import {
  itemHasVisibleSubItems,
  owningSidebarParentHref,
  sidebarParentClickExpandsOnly,
  sidebarTopSubItemsExpanded,
} from "@/lib/nav/owning-sidebar-parent";
import { useArniSidebarSectionsWithCurrentProject } from "@/hooks/use-arni-sidebar-current-project";

export type { SidebarItem, SidebarSection };
export { getActiveItemHrefInSection, getSectionContainingPath };

const SUBMENU_INDENT = "pl-4";
const SUBMENU_NESTED_INDENT = "pl-6";
const SUBMENU_DEEP_NESTED_INDENT = "pl-8";
type ExpandedSubNavState = {
  topParentHref: string | null;
  nestedParentHref: string | null;
};

const EMPTY_EXPANDED_SUB_NAV: ExpandedSubNavState = {
  topParentHref: null,
  nestedParentHref: null,
};

function Link(props: ComponentProps<typeof NextLink>) {
  const href =
    typeof props.href === "string"
      ? props.href
      : typeof props.href === "object" && props.href && "pathname" in props.href
        ? String(props.href.pathname ?? "")
        : "";
  return (
    <NextLink
      {...props}
      prefetch={href.startsWith("/dashboard/finance") ? false : props.prefetch}
    />
  );
}

function subItemHasActiveDescendant(sub: SidebarSubItem, activeHref: string | null): boolean {
  if (!activeHref) return false;
  if (activeHref === sub.href) return true;
  return (sub.subItems ?? []).some((nested) => activeHref === nested.href);
}

function navNodeOrChildActive(
  node: { href: string; subItems?: SidebarSubItem[] },
  activeHref: string | null,
): boolean {
  if (!activeHref) return false;
  if (activeHref === node.href) return true;
  return (node.subItems ?? []).some((sub) => subItemHasActiveDescendant(sub, activeHref));
}

function resolveExpandedSubNavFromPath(
  sections: SidebarSection[],
  pathname: string,
): ExpandedSubNavState {
  for (const section of sections) {
    const activeHref = getActiveItemHrefInSection(section, pathname);
    if (!activeHref) continue;

    for (const item of section.items) {
      const subs = item.subItems ?? [];
      if (subs.length === 0) continue;

      for (const sub of subs) {
        const nested = sub.subItems ?? [];
        if (nested.length === 0) continue;

        const nestedActive = nested.some((leaf) => activeHref === leaf.href);
        const subLandingActive = activeHref === sub.href;
        if (nestedActive || subLandingActive) {
          return { topParentHref: item.href, nestedParentHref: sub.href };
        }
      }

      if (subs.some((sub) => subItemHasActiveDescendant(sub, activeHref))) {
        return { topParentHref: item.href, nestedParentHref: null };
      }
    }
  }

  return EMPTY_EXPANDED_SUB_NAV;
}

const LABEL_COLLAPSE_HIDE = "truncate group-data-[collapsible=icon]:hidden";
const SIDEBAR_REVEAL_DURATION = "duration-300";
const SIDEBAR_REVEAL_EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

function sidebarRevealGridClass(open: boolean) {
  return cn(
    "grid transition-[grid-template-rows,opacity] motion-reduce:transition-none",
    SIDEBAR_REVEAL_DURATION,
    SIDEBAR_REVEAL_EASE,
    open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 motion-reduce:opacity-100",
  );
}

function SidebarAnimatedReveal({
  open,
  id,
  role,
  ariaLabel,
  className,
  innerClassName,
  children,
}: {
  open: boolean;
  id?: string;
  role?: string;
  ariaLabel?: string;
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      id={id}
      role={role}
      aria-label={ariaLabel}
      aria-hidden={!open}
      className={cn(sidebarRevealGridClass(open), className)}
    >
      <div className={cn("min-h-0 overflow-hidden", innerClassName)}>{children}</div>
    </div>
  );
}

const STORAGE_KEY = "easyerp.sidebar.openSectionId";
const LEGACY_STORAGE_KEY = "easyerp.sidebar.openSections";

type SidebarNavProps = {
  sections: SidebarSection[];
  favoriteHrefs?: string[];
  mfaEnrollmentRequired?: boolean;
};

const MfaNavLockContext = createContext(false);

function useGuardedNavClick(
  href: string,
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void,
) {
  const locked = useContext(MfaNavLockContext);
  return useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (locked && !isMfaSetupPath(href)) {
        event.preventDefault();
      }
      onClick?.(event);
    },
    [href, locked, onClick],
  );
}

function FavoriteCollapsedLink({
  item,
  isActive,
  tooltip,
}: {
  item: SidebarSection["items"][number];
  isActive: boolean;
  tooltip: string;
}) {
  const guardedClick = useGuardedNavClick(item.href);
  return (
    <SidebarMenuButton
      isActive={isActive}
      tooltip={tooltip}
      render={
        <Link
          href={item.href}
          aria-current={isActive ? "page" : undefined}
          onClick={guardedClick}
        />
      }
    >
      <SidebarSubmenuIcon href={item.href} />
    </SidebarMenuButton>
  );
}

function FavoritesItemBody({
  item,
  activeHref,
}: {
  item: SidebarSection["items"][number];
  activeHref: string | null;
}) {
  if (isSidebarDialogItem(item)) {
    return <SidebarDialogNavItem item={item} />;
  }
  const activeLevel = getSectionItemActiveLevel(item, activeHref);
  return (
    <SidebarItemLink href={item.href} activeLevel={activeLevel} hoverCard={item.hoverCard} className="text-sm">
      <SidebarNavItemContent href={item.href} label={item.label} />
    </SidebarItemLink>
  );
}

function SortableFavoriteRow({
  item,
  activeHref,
}: {
  item: SidebarSection["items"][number];
  activeHref: string | null;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.href,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "opacity-70" : undefined}
      {...attributes}
      {...listeners}
    >
      <FavoriteNavWrap href={item.href} render={<div className="min-w-0 w-full" />}>
        <div className="flex min-w-0 items-center">
          <div className="min-w-0 flex-1">
            <FavoritesItemBody item={item} activeHref={activeHref} />
          </div>
          <FavoriteRowActions href={item.href} showMoveToFront />
        </div>
      </FavoriteNavWrap>
    </li>
  );
}

function FavoritesPinnedSection({
  section,
  sections,
  activeHref,
  isCollapsed,
}: {
  section: SidebarSection;
  sections: SidebarSection[];
  activeHref: string | null;
  isCollapsed: boolean;
}) {
  const t = useT();
  const { isMobile } = useSidebar();
  const fav = useFavoriteNav();
  const items = resolveFavoriteItems(fav?.hrefs ?? [], sections);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((item) => item.href === active.id);
    const newIndex = items.findIndex((item) => item.href === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    fav?.reorderVisible(arrayMove(items.map((item) => item.href), oldIndex, newIndex));
  };

  if (isCollapsed) {
    return (
      <>
        <SidebarMenuItem>
          <SidebarMenuButton tooltip={section.label} className={sidebarSectionHeaderButtonClass}>
            {section.icon}
          </SidebarMenuButton>
        </SidebarMenuItem>
        {items.map((item) => {
        if (isSidebarDialogItem(item)) {
          return (
            <SidebarMenuItem key={item.href}>
              <FavoriteNavWrap href={item.href} render={<div className="w-full min-w-0" />}>
                <SidebarDialogNavItem item={item} />
              </FavoriteNavWrap>
            </SidebarMenuItem>
          );
        }
          const isActive = activeHref === item.href;
          const tooltip = typeof item.label === "string" ? item.label : section.label;
          return (
            <SidebarMenuItem key={item.href}>
              <FavoriteNavWrap href={item.href} render={<div className="w-full min-w-0" />}>
                <FavoriteCollapsedLink
                  item={item}
                  isActive={isActive}
                  tooltip={tooltip}
                />
              </FavoriteNavWrap>
            </SidebarMenuItem>
          );
        })}
      </>
    );
  }

  return (
    <>
      <SidebarMenuItem>
        <SidebarMenuButton tooltip={section.label} className={sidebarSectionHeaderButtonClass}>
          {section.icon}
          <span className={cn("min-w-0 flex-1 truncate", LABEL_COLLAPSE_HIDE)}>{section.label}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <ul className={cn("space-y-0.5 border-l border-sidebar-border/70 max-sm:space-y-0", SUBMENU_INDENT)}>
        {items.length === 0 ? (
          <li className={cn("px-2 py-1 text-xs text-sidebar-foreground/60", LABEL_COLLAPSE_HIDE)}>
            {isCollapsed ? null : t(isMobile ? "nav.favoritesEmptyMobile" : "nav.favoritesEmpty")}
          </li>
        ) : (
          <DndContext id="sidebar-favorites-dnd" sensors={sensors} onDragEnd={onDragEnd}>
            <SortableContext items={items.map((item) => item.href)} strategy={verticalListSortingStrategy}>
              {items.map((item) => (
                <SortableFavoriteRow key={item.href} item={item} activeHref={activeHref} />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </ul>
    </>
  );
}

function SidebarNavItemContent({
  href,
  label,
  compact = false,
  level = "top",
}: {
  href: string;
  label: React.ReactNode;
  compact?: boolean;
  level?: "top" | "sub";
}) {
  if (compact) {
    return (
      <span className={sidebarCompactItemContentClass(level)}>
        <SidebarSubmenuIcon href={href} />
        <span className={sidebarCompactLabelClass(level)}>{label}</span>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-center gap-2">
      <SidebarSubmenuIcon href={href} />
      <span className="min-w-0 flex-1 truncate [&_span]:truncate">{label}</span>
    </span>
  );
}

function SidebarItemLink({
  href,
  activeLevel,
  className,
  children,
  hoverCard,
  onClick,
  tabIndex,
}: {
  href: string;
  activeLevel: SidebarNavActiveLevel;
  className?: string;
  children: React.ReactNode;
  hoverCard?: { title: string; body: string };
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  tabIndex?: number;
}) {
  const mounted = useClientMounted();
  const isActive = activeLevel !== "none";
  const activeClass = sidebarNavActiveLevelClass(activeLevel);
  const guardedClick = useGuardedNavClick(href, onClick);

  if (!hoverCard || !mounted) {
    return (
      <SidebarMenuButton
        isActive={isActive}
        className={cn("w-full", activeClass, className)}
        render={
          <Link
            href={href}
            aria-current={activeLevel === "leaf" ? "page" : undefined}
            onClick={guardedClick}
            tabIndex={tabIndex}
          />
        }
      >
        {children}
      </SidebarMenuButton>
    );
  }

  const linkClassName = cn(
    sidebarMenuButtonVariants(),
    "w-full",
    activeClass,
    className,
  );

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={10}
        closeDelay={100}
        render={
          <Link
            href={href}
            aria-current={activeLevel === "leaf" ? "page" : undefined}
            className={linkClassName}
            data-active={isActive ? true : undefined}
            onClick={guardedClick}
            tabIndex={tabIndex}
          />
        }
      >
        {children}
      </HoverCardTrigger>
      <HoverCardContent
        side="right"
        align="start"
        sideOffset={8}
        className="flex w-64 flex-col gap-0.5"
      >
        <div className="font-semibold">{hoverCard.title}</div>
        <div className="text-xs text-muted-foreground">{hoverCard.body}</div>
      </HoverCardContent>
    </HoverCard>
  );
}

function loadPersistedSectionId(sections: SidebarSection[]): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const id = raw.replace(/^"|"$/g, "");
      if (sections.some((s) => s.id === id)) return id;
    }
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as Record<string, boolean>;
      const firstOpen = sections.find((s) => parsed[s.id]);
      if (firstOpen) return firstOpen.id;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function savePersistedSectionId(id: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (id) localStorage.setItem(STORAGE_KEY, JSON.stringify(id));
    else localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

type SidebarSubItemRowProps = {
  sub: SidebarSubItem;
  activeHref: string | null;
  topExpanded: boolean;
  nestedParentHref: string | null;
  onExpandNestedSubItems: (href: string) => void;
  onToggleNestedSubItems: (href: string) => void;
  index: number;
  lastIndex: number;
  compact?: boolean;
};

function SidebarSubItemRow({
  sub,
  activeHref,
  topExpanded,
  nestedParentHref,
  onExpandNestedSubItems,
  onToggleNestedSubItems,
  index,
  lastIndex,
  compact = false,
}: SidebarSubItemRowProps) {
  const nested = sub.subItems ?? [];
  const nestedExpanded = nested.length > 0 && topExpanded && nestedParentHref === sub.href;
  const subActiveLevel = getSidebarSubItemActiveLevel(sub, activeHref);
  const openDelayMs = 40 + index * 35;
  const closeDelayMs = (lastIndex - index) * 20;

  return (
    <li
      className={cn(
        "transition-[opacity,transform] motion-reduce:transition-none",
        SIDEBAR_REVEAL_DURATION,
        SIDEBAR_REVEAL_EASE,
        topExpanded
          ? "translate-y-0 opacity-100 motion-reduce:translate-y-0"
          : "-translate-y-1 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100",
      )}
      style={{ transitionDelay: `${topExpanded ? openDelayMs : closeDelayMs}ms` }}
    >
      <FavoriteNavWrap href={sub.href} render={<div className="min-w-0 w-full" />}>
      <div className={cn("flex min-w-0 items-center gap-0.5", compact && "flex-col")}>
        <SidebarItemLink
          href={sub.href}
          activeLevel={subActiveLevel}
          hoverCard={sub.hoverCard}
          className={cn("min-w-0 flex-1 text-sm", compact && sidebarCompactItemClass())}
          onClick={
            nested.length > 0 && !nestedExpanded
              ? (event) => {
                  event.preventDefault();
                  onExpandNestedSubItems(sub.href);
                }
              : undefined
          }
          tabIndex={topExpanded ? undefined : -1}
        >
          <SidebarNavItemContent href={sub.href} label={sub.label} compact={compact} level="sub" />
        </SidebarItemLink>
        {nested.length > 0 ? (
          <button
            type="button"
            className={cn(
              "inline-flex shrink-0 items-center justify-center rounded-md px-1 text-sidebar-foreground/60",
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              compact && "text-[10px]",
            )}
            aria-expanded={nestedExpanded}
            aria-label={`${typeof sub.label === "string" ? sub.label : "Untermenü"} ein- oder ausklappen`}
            tabIndex={topExpanded ? undefined : -1}
            onClick={() => onToggleNestedSubItems(sub.href)}
          >
            <span
              className={cn(
                "text-xs transition-transform motion-reduce:transition-none",
                SIDEBAR_REVEAL_DURATION,
                SIDEBAR_REVEAL_EASE,
                nestedExpanded ? "rotate-0" : "-rotate-90",
              )}
              aria-hidden
            >
              ▾
            </span>
          </button>
        ) : null}
        {compact ? null : <FavoriteRowActions href={sub.href} />}
      </div>
      </FavoriteNavWrap>
      {nested.length > 0 ? (
        <SidebarAnimatedReveal
          open={nestedExpanded}
          innerClassName={cn(nestedExpanded ? "mt-0.5" : "mt-0")}
        >
          <ul
            className={cn(
              "space-y-0.5",
              compact ? sidebarCompactSubmenuIndentClass() : SUBMENU_DEEP_NESTED_INDENT,
            )}
          >
            {nested.map((leaf, nestedIndex) => {
              const leafActiveLevel: SidebarNavActiveLevel =
                activeHref === leaf.href ? "leaf" : "none";
              const leafOpenDelayMs = 30 + nestedIndex * 25;
              const leafCloseDelayMs = (Math.max(nested.length - 1, 0) - nestedIndex) * 15;
              return (
                <li
                  key={leaf.href}
                  className={cn(
                    "transition-[opacity,transform] motion-reduce:transition-none",
                    SIDEBAR_REVEAL_DURATION,
                    SIDEBAR_REVEAL_EASE,
                    nestedExpanded
                      ? "translate-y-0 opacity-100 motion-reduce:translate-y-0"
                      : "-translate-y-1 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100",
                  )}
                  style={{
                    transitionDelay: `${nestedExpanded ? leafOpenDelayMs : leafCloseDelayMs}ms`,
                  }}
                >
                  <FavoriteNavWrap href={leaf.href} render={<div className="min-w-0 w-full" />}>
                    <div className={cn("flex min-w-0 items-center", compact && "flex-col")}>
                      <SidebarItemLink
                        href={leaf.href}
                        activeLevel={leafActiveLevel}
                        hoverCard={leaf.hoverCard}
                        className={cn(
                          "min-w-0 flex-1 text-sm",
                          compact && sidebarCompactItemClass(),
                        )}
                        tabIndex={nestedExpanded ? undefined : -1}
                      >
                        <SidebarNavItemContent
                          href={leaf.href}
                          label={leaf.label}
                          compact={compact}
                          level="sub"
                        />
                      </SidebarItemLink>
                      {compact ? null : <FavoriteRowActions href={leaf.href} />}
                    </div>
                  </FavoriteNavWrap>
                </li>
              );
            })}
          </ul>
        </SidebarAnimatedReveal>
      ) : null}
    </li>
  );
}

function SectionItemsList({
  section,
  activeHref,
  compact,
  expandedSubNav,
  onExpandTopSubItems,
  onToggleTopSubItems,
  onExpandNestedSubItems,
  onToggleNestedSubItems,
}: {
  section: SidebarSection;
  activeHref: string | null;
  compact: boolean;
  expandedSubNav: ExpandedSubNavState;
  onExpandTopSubItems: (href: string) => void;
  onToggleTopSubItems: (href: string) => void;
  onExpandNestedSubItems: (href: string) => void;
  onToggleNestedSubItems: (href: string) => void;
}) {
  const renderLeaf = (item: SidebarItem) => {
    const href = item.href;
    const dividerBeforeClass = item.sidebarDividerBefore
      ? "mt-1.5 border-t border-sidebar-border/70 pt-1"
      : undefined;
    if (isSidebarDialogItem(item)) {
      return (
        <li key={href} className={dividerBeforeClass}>
          <FavoriteNavWrap href={href} render={<div className="min-w-0 w-full" />}>
            <div className={cn("flex min-w-0 items-center", compact && "flex-col")}>
              <div className="min-w-0 flex-1">
                <SidebarDialogNavItem item={item} />
              </div>
              {compact ? null : <FavoriteRowActions href={href} />}
            </div>
          </FavoriteNavWrap>
        </li>
      );
    }

    const subs = itemHasVisibleSubItems(item, compact) ? (item.subItems ?? []) : [];
    const activeLevel = getSectionItemActiveLevel(item, activeHref);
    const subItemsExpanded = sidebarTopSubItemsExpanded(item, expandedSubNav.topParentHref);

    return (
      <li key={href} className={dividerBeforeClass}>
        <FavoriteNavWrap href={href} render={<div className="min-w-0 w-full" />}>
        <div className={cn("flex min-w-0 items-center gap-0.5", compact && "flex-col")}>
          <SidebarItemLink
            href={href}
            activeLevel={activeLevel}
            hoverCard={item.hoverCard}
            className={cn("min-w-0 flex-1 text-sm", compact && sidebarCompactItemClass())}
            onClick={
              sidebarParentClickExpandsOnly(item, subItemsExpanded)
                ? (event) => {
                    event.preventDefault();
                    onExpandTopSubItems(href);
                  }
                : undefined
            }
          >
            <SidebarNavItemContent href={href} label={item.label} compact={compact} level="top" />
          </SidebarItemLink>
          {subs.length > 0 && !item.alwaysShowSubItems ? (
            <button
              type="button"
              className={cn(
                "inline-flex shrink-0 items-center justify-center rounded-md px-1 text-sidebar-foreground/60",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                compact && "text-[10px]",
              )}
              aria-expanded={subItemsExpanded}
              aria-label={`${typeof item.label === "string" ? item.label : "Untermenü"} ein- oder ausklappen`}
              onClick={() => onToggleTopSubItems(href)}
            >
              <span
                className={cn(
                  "text-xs transition-transform motion-reduce:transition-none",
                  SIDEBAR_REVEAL_DURATION,
                  SIDEBAR_REVEAL_EASE,
                  subItemsExpanded ? "rotate-0" : "-rotate-90",
                )}
                aria-hidden
              >
                ▾
              </span>
            </button>
          ) : null}
          {compact ? null : <FavoriteRowActions href={href} />}
        </div>
        </FavoriteNavWrap>
        {subs.length > 0 ? (
          <SidebarAnimatedReveal
            open={subItemsExpanded}
            innerClassName={cn(subItemsExpanded ? "mt-0.5" : "mt-0")}
          >
            <ul
              className={cn(
                "space-y-0.5",
                compact ? sidebarCompactSubmenuIndentClass() : SUBMENU_NESTED_INDENT,
              )}
            >
              {subs.map((sub, index) => (
                <SidebarSubItemRow
                  key={sub.href}
                  sub={sub}
                  activeHref={activeHref}
                  topExpanded={subItemsExpanded}
                  nestedParentHref={expandedSubNav.nestedParentHref}
                  onExpandNestedSubItems={onExpandNestedSubItems}
                  onToggleNestedSubItems={onToggleNestedSubItems}
                  index={index}
                  lastIndex={Math.max(subs.length - 1, 0)}
                  compact={compact}
                />
              ))}
            </ul>
          </SidebarAnimatedReveal>
        ) : null}
      </li>
    );
  };

  return (
    <ul
      className={cn(
        "space-y-0.5 max-sm:space-y-0",
        compact
          ? "border-0 pl-0"
          : cn("border-l border-sidebar-border/70", SUBMENU_INDENT),
      )}
    >      {chunkSidebarItemsByGroupLabel(section.items).map((chunk, chunkIndex) => {
        if (chunk.kind === "loose") {
          return (
            <Fragment key={`loose-${chunk.items[0]?.href ?? chunkIndex}`}>
              {chunk.items.map(renderLeaf)}
            </Fragment>
          );
        }
        return (
          <li key={`group-${chunk.label}`} className="list-none" role="presentation">
            <div
              className={cn(
                "px-2 pt-1.5 text-xs font-semibold text-sidebar-foreground/60 select-none",
                compact && "px-0.5 pt-1 text-center text-[9px] leading-tight",
                chunkIndex > 0 && "mt-1.5 border-t border-sidebar-border/70",
              )}
            >
              {chunk.label}
            </div>
            <ul className="space-y-0.5 max-sm:space-y-0">{chunk.items.map(renderLeaf)}</ul>
          </li>
        );
      })}
    </ul>
  );
}

function CollapsedSectionMenu({
  section,
  activeHref,
  isActiveSection,
}: {
  section: SidebarSection;
  activeHref: string | null;
  isActiveSection: boolean;
}) {
  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger
          id={`sidebar-section-${section.id}-trigger`}
          render={
            <SidebarMenuButton
              tooltip={section.label}
              isActive={isActiveSection}
              className={cn(sidebarSectionHeaderButtonClass, "w-full")}
            />
          }
        >
          {section.icon}
          <span className={LABEL_COLLAPSE_HIDE}>{section.label}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start" sideOffset={8} className="min-w-52">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{section.label}</DropdownMenuLabel>
            {section.items.map((item, index) => {
              const prevLabel = section.items[index - 1]?.groupLabel;
              const showGroup = Boolean(item.groupLabel && item.groupLabel !== prevLabel);
              const afterGroup = sidebarItemStartsAfterGroup(section.items, index);
              const dividerBefore = afterGroup || item.sidebarDividerBefore;
              const groupHeader = showGroup ? (
                <DropdownMenuLabel key={`group-${item.groupLabel}`}>{item.groupLabel}</DropdownMenuLabel>
              ) : null;
              const wrap = (node: ReactNode) => {
                const body = dividerBefore ? (
                  <>
                    <DropdownMenuSeparator />
                    {node}
                  </>
                ) : (
                  node
                );
                if (showGroup || dividerBefore) {
                  return (
                    <Fragment key={`wrap-${item.href}`}>
                      {groupHeader}
                      {body}
                    </Fragment>
                  );
                }
                return body;
              };
              const subs = item.subItems ?? [];
              if (subs.length > 0) {
                const groupActive = navNodeOrChildActive(item, activeHref);
                return wrap(
                  <DropdownMenuSub key={item.href}>
                    <DropdownMenuSubTrigger data-active={groupActive ? true : undefined}>
                      <SidebarNavItemContent href={item.href} label={item.label} />
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      {subs.map((sub) => {
                        const nested = sub.subItems ?? [];
                        if (nested.length > 0) {
                          const subActive = navNodeOrChildActive(sub, activeHref);
                          return (
                            <DropdownMenuSub key={sub.href}>
                              <DropdownMenuSubTrigger data-active={subActive ? true : undefined}>
                                <SidebarNavItemContent href={sub.href} label={sub.label} />
                              </DropdownMenuSubTrigger>
                              <DropdownMenuSubContent>
                                {nested.map((leaf) => {
                                  const leafActive = activeHref === leaf.href;
                                  return (
                                    <DropdownMenuItem
                                      key={leaf.href}
                                      data-active={leafActive ? true : undefined}
                                      render={
                                        <Link
                                          href={leaf.href}
                                          aria-current={leafActive ? "page" : undefined}
                                        />
                                      }
                                    >
                                      <SidebarNavItemContent href={leaf.href} label={leaf.label} />
                                    </DropdownMenuItem>
                                  );
                                })}
                              </DropdownMenuSubContent>
                            </DropdownMenuSub>
                          );
                        }

                        const subActive = activeHref === sub.href;
                        return (
                          <DropdownMenuItem
                            key={sub.href}
                            data-active={subActive ? true : undefined}
                            render={
                              <Link
                                href={sub.href}
                                aria-current={subActive ? "page" : undefined}
                              />
                            }
                          >
                            <SidebarNavItemContent href={sub.href} label={sub.label} />
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                );
              }

              const isActive = activeHref === item.href;
              return wrap(
                <DropdownMenuItem
                  key={item.href}
                  data-active={isActive ? true : undefined}
                  render={<Link href={item.href} aria-current={isActive ? "page" : undefined} />}
                >
                  <SidebarNavItemContent href={item.href} label={item.label} />
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}

export function SidebarNav({
  sections,
  favoriteHrefs = [],
  mfaEnrollmentRequired = false,
}: SidebarNavProps) {
  const t = useT();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? "";
  const { state, isMobile } = useSidebar();
  const isCollapsed = state === "collapsed";
  const densityCtx = useNavDensityContext();
  const compact = densityCtx?.density === "compact";
  const treeSections = compact && densityCtx ? densityCtx.displaySections : sections;
  const treeSectionsWithCurrentProject = useArniSidebarSectionsWithCurrentProject(
    treeSections,
    pathname ?? "",
  );

  const visibleSections = useMemo(() => {
    if (!isMobile) {
      return filterSidebarForMobile(treeSectionsWithCurrentProject, {
        isMobile,
        pathname: pathname ?? "",
      });
    }
    const withFavorites = composeSidebarWithFavorites(treeSectionsWithCurrentProject, favoriteHrefs, {
      label: t("nav.favorites"),
      icon: <NavIconFavorites />,
    });
    return filterSidebarForMobile(withFavorites, { isMobile, pathname: pathname ?? "" });
  }, [treeSectionsWithCurrentProject, favoriteHrefs, isMobile, pathname, t]);

  const activeSectionId = useMemo(
    () => getSectionContainingPath(visibleSections, pathname ?? "", searchKey),
    [visibleSections, pathname, searchKey],
  );

  const sectionKey = useMemo(() => visibleSections.map((s) => s.id).join("|"), [visibleSections]);

  const [openSectionId, setOpenSectionId] = useState<string | null>(() =>
    activeSectionId ?? visibleSections[0]?.id ?? null,
  );

  const [expandedSubNav, setExpandedSubNav] = useState<ExpandedSubNavState>(EMPTY_EXPANDED_SUB_NAV);

  const sectionsRef = useRef(visibleSections);
  sectionsRef.current = visibleSections;

  useEffect(() => {
    const secs = sectionsRef.current;
    const persisted = loadPersistedSectionId(secs);
    const next = activeSectionId ?? persisted ?? (secs[0]?.id ?? null);
    setOpenSectionId((prev) => (prev === next ? prev : next));
    if (activeSectionId) savePersistedSectionId(activeSectionId);
  }, [activeSectionId, pathname, sectionKey]);

  const isSectionOpen = (id: string) => openSectionId === id;

  const toggle = useCallback(
    (id: string) => {
      if (id === FAVORITES_SECTION_ID) return;
      setOpenSectionId((prev) => {
        const first = sectionsRef.current[0]?.id ?? null;
        if (prev === id) {
          const fallback = activeSectionId ?? first;
          savePersistedSectionId(fallback);
          return fallback;
        }
        savePersistedSectionId(id);
        return id;
      });
    },
    [activeSectionId],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, id: string) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle(id);
      }
    },
    [toggle],
  );

  const toggleTopSubItems = useCallback((href: string) => {
    setExpandedSubNav((prev) => {
      if (prev.topParentHref === href) return EMPTY_EXPANDED_SUB_NAV;
      return { topParentHref: href, nestedParentHref: null };
    });
  }, []);

  const expandTopSubItems = useCallback((href: string) => {
    setExpandedSubNav({ topParentHref: href, nestedParentHref: null });
  }, []);

  const toggleNestedSubItems = useCallback((href: string) => {
    setExpandedSubNav((prev) => {
      if (prev.nestedParentHref === href) {
        return { ...prev, nestedParentHref: null };
      }
      return { ...prev, nestedParentHref: href };
    });
  }, []);

  const expandNestedSubItems = useCallback((href: string) => {
    setExpandedSubNav((prev) => ({ ...prev, nestedParentHref: href }));
  }, []);

  useEffect(() => {
    if (!pathname) return;
    setExpandedSubNav(resolveExpandedSubNavFromPath(sectionsRef.current, pathname));
  }, [pathname]);

  return (
    <MfaNavLockContext.Provider value={mfaEnrollmentRequired}>
    <FavoriteNavProvider sections={sections} initialHrefs={favoriteHrefs}>
    <SidebarGroup className="p-0">
      <SidebarGroupContent>
        <SidebarMenu
          className={cn("gap-0.5 p-2 max-sm:gap-0", compact && "gap-1 px-1 py-1")}
          aria-label="Main navigation"
        >
          {mfaEnrollmentRequired ? (
            <li className="mb-1 rounded-md border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-2 py-1.5 text-xs text-[var(--status-warn-fg)]">
              {t("security.banner.requiredNow")}
            </li>
          ) : null}
          {visibleSections.map((section, sectionIndex) => {
            const listSection = compact ? unwrapCompactHubSection(section) : section;
            const isOpen = isSectionOpen(section.id);
            const contentId = `sidebar-section-${section.id}`;
            const rawActiveHref = pathname
              ? getActiveItemHrefInSection(listSection, pathname, searchKey)
              : null;
            const activeHref =
              compact && rawActiveHref
                ? owningSidebarParentHref(listSection, rawActiveHref)
                : rawActiveHref;
            const isActiveSection = activeSectionId === section.id;

            const singleItem =
              listSection.items.length === 1 && !(listSection.items[0]?.subItems?.length)
                ? listSection.items[0]
                : null;

            const sectionShellClass = cn(
              sectionIndex > 0 && "border-t border-sidebar-border",
              sectionIndex > 0 && (isMobile ? "mt-1 pt-1" : compact ? "mt-1 pt-1" : "mt-2 pt-2"),
            );

            if (section.id === FAVORITES_SECTION_ID) {
              if (compact) return null;
              return (
                <div key={section.id} className={sectionShellClass}>
                  <FavoritesPinnedSection
                    section={section}
                    sections={sections}
                    activeHref={activeHref}
                    isCollapsed={isCollapsed}
                  />
                </div>
              );
            }

            if (singleItem) {
              const isActive = activeHref === singleItem.href;
              const hideDashboardLabel = compact && isCollapsed;
              return (
                <div key={section.id} className={sectionShellClass}>
                  <SidebarMenuItem>
                    <FavoriteNavWrap href={singleItem.href} render={<div className="w-full min-w-0" />}>
                    <div className={cn("flex min-w-0 w-full items-center", compact && "flex-col")}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={section.label}
                      className={cn(
                        "min-w-0 flex-1",
                        compact && sidebarCompactItemClass(),
                      )}
                      render={
                        <Link
                          href={singleItem.href}
                          aria-current={isActive ? "page" : undefined}
                        />
                      }
                    >
                      {compact ? (
                        <span className={sidebarCompactItemContentClass("top")}>
                          {section.icon}
                          {hideDashboardLabel ? null : (
                            <span className={sidebarCompactLabelClass("top")}>{section.label}</span>
                          )}
                        </span>
                      ) : (
                        <>
                          {section.icon}
                          <span className={LABEL_COLLAPSE_HIDE}>{section.label}</span>
                        </>
                      )}
                    </SidebarMenuButton>
                    {compact ? null : <FavoriteRowActions href={singleItem.href} />}
                    </div>
                    </FavoriteNavWrap>
                  </SidebarMenuItem>
                </div>
              );
            }

            if (isCollapsed) {
              return (
                <div key={section.id} className={sectionShellClass}>
                  <CollapsedSectionMenu
                    section={listSection}
                    activeHref={activeHref}
                    isActiveSection={isActiveSection}
                  />
                </div>
              );
            }

            return (
              <div key={section.id} className={sectionShellClass}>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip={section.label}
                    isActive={isActiveSection && isOpen}
                    className={cn(
                      sidebarSectionHeaderButtonClass,
                      compact && sidebarCompactItemClass(),
                    )}
                    onClick={() => toggle(section.id)}
                    onKeyDown={(e) => handleKeyDown(e, section.id)}
                    aria-expanded={isOpen}
                    aria-controls={contentId}
                  >
                    {compact ? (
                      <span className={sidebarCompactItemContentClass("top")}>
                        {section.icon}
                        <span className={sidebarCompactLabelClass("top")}>{section.label}</span>
                        <span
                          className={cn(
                            "text-[10px] text-sidebar-foreground/60 transition-transform motion-reduce:transition-none",
                            SIDEBAR_REVEAL_DURATION,
                            SIDEBAR_REVEAL_EASE,
                            isOpen ? "rotate-0" : "-rotate-90",
                          )}
                          aria-hidden
                        >
                          ▾
                        </span>
                      </span>
                    ) : (
                      <>
                        {section.icon}
                        <span className={cn("min-w-0 flex-1 truncate", LABEL_COLLAPSE_HIDE)}>
                          {section.label}
                        </span>
                        <span
                          className={cn(
                            "ml-1 shrink-0 text-sidebar-foreground/60 transition-transform motion-reduce:transition-none group-data-[collapsible=icon]:hidden",
                            SIDEBAR_REVEAL_DURATION,
                            SIDEBAR_REVEAL_EASE,
                            isOpen ? "rotate-0" : "-rotate-90",
                          )}
                          aria-hidden
                        >
                          ▾
                        </span>
                      </>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarAnimatedReveal
                  open={isOpen}
                  id={contentId}
                  role="region"
                  ariaLabel={section.label}
                  innerClassName={isOpen ? "pt-0.5 max-sm:pt-0" : undefined}
                >
                  <SectionItemsList
                    section={listSection}
                    activeHref={activeHref}
                    compact={compact}
                    expandedSubNav={expandedSubNav}
                    onExpandTopSubItems={expandTopSubItems}
                    onToggleTopSubItems={toggleTopSubItems}
                    onExpandNestedSubItems={expandNestedSubItems}
                    onToggleNestedSubItems={toggleNestedSubItems}
                  />
                </SidebarAnimatedReveal>
              </div>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
    </FavoriteNavProvider>
    </MfaNavLockContext.Provider>
  );
}
