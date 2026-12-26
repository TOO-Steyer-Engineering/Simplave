"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookMarkedIcon,
  BoxesIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  BriefcaseBusinessIcon,
  Building2Icon,
  ClipboardListIcon,
  ContactIcon,
  CreditCardIcon,
  FileMinusIcon,
  FileTextIcon,
  FolderKanbanIcon,
  LandmarkIcon,
  MapPinIcon,
  PackageIcon,
  ReceiptIcon,
  SearchIcon,
  ScrollTextIcon,
  Settings2Icon,
  ShoppingCartIcon,
  TruckIcon,
  UserRoundIcon,
  UsersIcon,
  WorkflowIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import {
  fetchGlobalSearch,
  fetchGlobalSearchSuggestions,
} from "@/lib/search/global-search-client";
import {
  GLOBAL_SEARCH_DEBOUNCE_MS,
  GLOBAL_SEARCH_KIND_ORDER,
  isGlobalSearchQueryReady,
  listHrefForKind,
  normalizeGlobalSearchQuery,
  orderKindsForChipBar,
  type GlobalSearchEntityKind,
  type GlobalSearchGroup,
} from "@/lib/search/global-search-kinds";
import { resolveGlobalSearchRouteContext } from "@/lib/search/global-search-route-context";
import { parseProjectSearchScope } from "@/lib/search/project-search-scope";
import { appToast } from "@/lib/ui/app-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import { OPEN_GLOBAL_SEARCH_EVENT } from "@/lib/notifications/live-notification-diff";
import { CHAT_COMPOSER_FIELD_CLASS, CHAT_COMPOSER_PILL_CLASS } from "@/lib/ui/chat-composer-pill";
import { cn } from "@/lib/utils";

type GlobalSearchFieldProps = {
  compact?: boolean;
  className?: string;
  hideTrigger?: boolean;
};

/** Hard cap so a hung request never leaves the dialog spinning forever. */
const GLOBAL_SEARCH_REQUEST_TIMEOUT_MS = 8_000;

/** Peek of the next row so the fade can dissolve the clip instead of cutting glyphs. */
const KIND_CHIPS_COLLAPSED_CLIP_CLASS = cn(
  "max-h-[calc(2*1.75rem+0.375rem+0.75rem)] overflow-hidden",
  "[mask-image:linear-gradient(to_bottom,#000_0%,#000_calc(100%-0.75rem),transparent)]",
  "[-webkit-mask-image:linear-gradient(to_bottom,#000_0%,#000_calc(100%-0.75rem),transparent)]",
);
const KIND_CHIPS_COLLAPSED_MAX_PX = 62;

const KIND_ICONS: Record<GlobalSearchEntityKind, typeof SearchIcon> = {
  project: FolderKanbanIcon,
  task: ClipboardListIcon,
  wiki_note: BookMarkedIcon,
  file: FileTextIcon,
  lead: UserRoundIcon,
  opportunity: BriefcaseBusinessIcon,
  offer: FileTextIcon,
  order: ShoppingCartIcon,
  invoice: ReceiptIcon,
  credit_note: FileMinusIcon,
  delivery_note: TruckIcon,
  customer: Building2Icon,
  vendor: LandmarkIcon,
  contact: ContactIcon,
  employee: UsersIcon,
  article: PackageIcon,
  asset: BoxesIcon,
  collection: BookMarkedIcon,
  site_log: ScrollTextIcon,
  user: UserRoundIcon,
  template: FileTextIcon,
  workflow: WorkflowIcon,
  cost_center: BriefcaseBusinessIcon,
  location: MapPinIcon,
  legal_entity: Building2Icon,
  bank_account: CreditCardIcon,
  sequence: Settings2Icon,
};

function kindLabelKey(kind: GlobalSearchEntityKind): string {
  return `shell.globalSearch.kinds.${kind}`;
}

function withTimeoutSignal(parent?: AbortSignal): { signal: AbortSignal; cancel: () => void } {
  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  if (parent) {
    if (parent.aborted) controller.abort();
    else parent.addEventListener("abort", onParentAbort, { once: true });
  }
  const timer = window.setTimeout(() => controller.abort(), GLOBAL_SEARCH_REQUEST_TIMEOUT_MS);
  return {
    signal: controller.signal,
    cancel: () => {
      window.clearTimeout(timer);
      if (parent) parent.removeEventListener("abort", onParentAbort);
      controller.abort();
    },
  };
}

export function GlobalSearchField({ compact = false, className, hideTrigger = false }: GlobalSearchFieldProps) {
  const t = useT();
  const isMobile = useIsMobile();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const listId = useId();
  const errorMessageRef = useRef(t("shell.globalSearch.error"));
  errorMessageRef.current = t("shell.globalSearch.error");

  const [open, setOpen] = useState(false);
  const [keyboardArmed, setKeyboardArmed] = useState(false);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<GlobalSearchEntityKind | null>(null);
  const [contextListHref, setContextListHref] = useState<string | null>(null);
  const [projectScopeId, setProjectScopeId] = useState<string | null>(null);
  const [thisListDismissed, setThisListDismissed] = useState(false);
  const [allowedKinds, setAllowedKinds] = useState<readonly GlobalSearchEntityKind[]>(
    GLOBAL_SEARCH_KIND_ORDER,
  );
  const [groups, setGroups] = useState<GlobalSearchGroup[]>([]);
  const [suggestions, setSuggestions] = useState<GlobalSearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [kindsExpanded, setKindsExpanded] = useState(false);
  const [kindsOverflow, setKindsOverflow] = useState(false);
  const kindChipsRef = useRef<HTMLDivElement>(null);

  const inProject = Boolean(projectScopeId ?? parseProjectSearchScope(pathname));
  const ariaLabel = inProject ? t("shell.globalSearch.ariaLabelInProject") : t("shell.globalSearch.ariaLabel");
  const placeholder = inProject
    ? t("shell.globalSearch.placeholderInProject")
    : t("shell.globalSearch.placeholder");
  const thisListActive =
    contextListHref !== null && kindFilter === null && !thisListDismissed;

  useEffect(() => {
    if (!open) return;

    const parent = new AbortController();
    const { signal, cancel } = withTimeoutSignal(parent.signal);
    void (async () => {
      try {
        const res = await fetchGlobalSearchSuggestions(
          kindFilter ? [kindFilter] : undefined,
          signal,
          projectScopeId,
        );
        if (parent.signal.aborted) return;
        if (res.ok) {
          setSuggestions(thisListActive ? [] : res.groups);
          if (res.allowedKinds) setAllowedKinds(res.allowedKinds);
        } else setSuggestions([]);
      } catch {
        if (parent.signal.aborted) return;
        setSuggestions([]);
      }
    })();

    return () => {
      parent.abort();
      cancel();
    };
  }, [open, kindFilter, thisListActive, projectScopeId]);

  useEffect(() => {
    if (!open) return;

    const ready = isGlobalSearchQueryReady(query);
    if (!ready || thisListActive) {
      setGroups([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let cancelTimeoutSignal: (() => void) | undefined;
    setLoading(true);
    const parent = new AbortController();
    const timer = window.setTimeout(() => {
      const wrapped = withTimeoutSignal(parent.signal);
      cancelTimeoutSignal = wrapped.cancel;
      void (async () => {
        try {
          const res = await fetchGlobalSearch(
            query,
            kindFilter ? [kindFilter] : undefined,
            wrapped.signal,
            projectScopeId,
          );
          if (cancelled || parent.signal.aborted) return;
          if (!res.ok) {
            appToast.error(errorMessageRef.current);
            setGroups([]);
          } else {
            setGroups(res.groups);
          }
        } catch {
          if (cancelled || parent.signal.aborted) return;
          appToast.error(errorMessageRef.current);
          setGroups([]);
        } finally {
          cancelTimeoutSignal?.();
          if (!cancelled && !parent.signal.aborted) setLoading(false);
        }
      })();
    }, GLOBAL_SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      parent.abort();
      cancelTimeoutSignal?.();
      setLoading(false);
    };
  }, [open, query, kindFilter, thisListActive, projectScopeId]);

  function handleOpenChange(next: boolean) {
    if (next) {
      setThisListDismissed(false);
      setAllowedKinds(GLOBAL_SEARCH_KIND_ORDER);
      const context = resolveGlobalSearchRouteContext(pathname, searchParams);
      if (context.type === "kind") {
        setKindFilter(context.kind);
        setContextListHref(null);
        setProjectScopeId(null);
      } else if (context.type === "thisList") {
        setKindFilter(null);
        setContextListHref(context.listHref);
        setProjectScopeId(null);
      } else if (context.type === "project") {
        setKindFilter(null);
        setContextListHref(null);
        setProjectScopeId(context.projectId);
      } else {
        setKindFilter(null);
        setContextListHref(null);
        setProjectScopeId(null);
      }
    }
    setOpen(next);
    if (!next) {
      setKeyboardArmed(false);
      setQuery("");
      setKindFilter(null);
      setContextListHref(null);
      setProjectScopeId(null);
      setThisListDismissed(false);
      setAllowedKinds(GLOBAL_SEARCH_KIND_ORDER);
      setGroups([]);
      setSuggestions([]);
      setLoading(false);
      setKindsExpanded(false);
      setKindsOverflow(false);
    }
  }

  useEffect(() => {
    function onOpen() {
      handleOpenChange(true);
    }
    window.addEventListener(OPEN_GLOBAL_SEARCH_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_GLOBAL_SEARCH_EVENT, onOpen);
  });

  function navigateTo(href: string) {
    handleOpenChange(false);
    router.push(href);
  }

  function toggleKind(kind: GlobalSearchEntityKind) {
    setKindFilter((prev) => (prev === kind ? null : kind));
  }

  function toggleThisList() {
    if (thisListActive) {
      setThisListDismissed(true);
      return;
    }
    setKindFilter(null);
    setThisListDismissed(false);
  }

  function hrefWithQuery(href: string, preserveCurrentSearch = false): string {
    const url = new URL(href, "https://easyerp.local");
    if (preserveCurrentSearch) {
      url.search = searchParams.toString();
    }
    url.searchParams.set("q", normalizeGlobalSearchQuery(query));
    const search = url.searchParams.toString().replaceAll("+", "%20");
    return `${url.pathname}${search ? `?${search}` : ""}${url.hash}`;
  }

  function showInList() {
    if (!isGlobalSearchQueryReady(query)) return;
    if (projectScopeId && kindFilter === "file") {
      navigateTo(hrefWithQuery(`/dashboard/projects/${projectScopeId}?tab=dateien`));
      return;
    }
    if (projectScopeId && kindFilter === "wiki_note") {
      navigateTo(hrefWithQuery(`/dashboard/projects/${projectScopeId}?tab=wiki`));
      return;
    }
    if (projectScopeId && kindFilter === "task") {
      navigateTo(hrefWithQuery(`/dashboard/projects/${projectScopeId}?tab=aufgaben`));
      return;
    }
    if (kindFilter) {
      navigateTo(hrefWithQuery(listHrefForKind(kindFilter)));
    } else if (contextListHref) {
      navigateTo(hrefWithQuery(contextListHref, true));
    }
  }

  const queryReady = isGlobalSearchQueryReady(query);
  const displayGroups = queryReady ? groups : suggestions;
  const showEmpty = !thisListActive && !loading && queryReady && groups.length === 0;
  const canShowInList = queryReady && (kindFilter !== null || thisListActive);
  const orderedKinds = orderKindsForChipBar(allowedKinds, kindFilter);

  useLayoutEffect(() => {
    if (!open) return;
    const el = kindChipsRef.current;
    if (!el) return;
    const measure = () => {
      setKindsOverflow(el.scrollHeight > KIND_CHIPS_COLLAPSED_MAX_PX + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, orderedKinds, projectScopeId, contextListHref]);

  const keepKeyboardClosed = isMobile && !keyboardArmed;

  const searchField = (
    <InputGroup
      data-slot={isMobile ? "global-search-composer" : "input-group"}
      className={cn(
        isMobile
          ? cn("!h-auto shadow-none", CHAT_COMPOSER_PILL_CLASS)
          : "h-10 shadow-none !border-[color:var(--input)] bg-[var(--color-surface)]",
      )}
      onPointerDown={() => {
        if (isMobile) setKeyboardArmed(true);
      }}
    >
      <InputGroupInput
        autoFocus={!isMobile}
        readOnly={keepKeyboardClosed}
        inputMode={keepKeyboardClosed ? "none" : "search"}
        tabIndex={keepKeyboardClosed ? -1 : undefined}
        value={query}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-controls={listId}
        className={isMobile ? CHAT_COMPOSER_FIELD_CLASS : undefined}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && canShowInList) {
            event.preventDefault();
            showInList();
          }
        }}
      />
      <InputGroupAddon align="inline-start">
        <SearchIcon className="size-4 shrink-0 opacity-50" aria-hidden />
      </InputGroupAddon>
    </InputGroup>
  );

  const kindChips = (
    <div className="relative flex flex-col">
      <div
        className={cn(
          "relative",
          !kindsExpanded && kindsOverflow && KIND_CHIPS_COLLAPSED_CLIP_CLASS,
        )}
      >
        <div
          ref={kindChipsRef}
          data-slot="global-search-kind-chips"
          data-testid="global-search-kind-chips"
          className={cn(
            "flex flex-wrap gap-1.5",
            kindsOverflow && !kindsExpanded && "pr-9",
          )}
        >
          {projectScopeId ? (
            <Button
              type="button"
              size="sm"
              variant="default"
              className="h-7 gap-1.5 rounded-[5px] px-2.5 text-xs"
              aria-pressed
            >
              <FolderKanbanIcon className="size-3.5" aria-hidden />
              {t("shell.globalSearch.thisProject")}
            </Button>
          ) : null}
          {contextListHref ? (
            <Button
              type="button"
              size="sm"
              variant={thisListActive ? "default" : "outline"}
              className="h-7 gap-1.5 rounded-[5px] px-2.5 text-xs"
              aria-pressed={thisListActive}
              onClick={toggleThisList}
            >
              <ClipboardListIcon className="size-3.5" aria-hidden />
              {t("shell.globalSearch.thisList")}
            </Button>
          ) : null}
          {orderedKinds.map((kind) => {
            const Icon = KIND_ICONS[kind];
            const active = kindFilter === kind;
            return (
              <Button
                key={kind}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                className="h-7 gap-1.5 rounded-[5px] px-2.5 text-xs"
                aria-pressed={active}
                onClick={() => toggleKind(kind)}
              >
                <Icon className="size-3.5" aria-hidden />
                {t(kindLabelKey(kind))}
              </Button>
            );
          })}
        </div>
      </div>
      {kindsOverflow && !kindsExpanded ? (
        <div
          data-slot="global-search-kind-chips-fade"
          data-testid="global-search-kind-chips-fade"
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-gradient-to-t to-transparent",
            isMobile ? "from-[var(--shell-main-bg)]" : "from-popover",
          )}
          aria-hidden
        />
      ) : null}
      {kindsOverflow ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn(
            "z-10 size-7 rounded-[5px] shadow-none",
            isMobile ? "bg-[var(--shell-main-bg)]" : "bg-popover",
            kindsExpanded
              ? "mt-1.5 self-end"
              : "absolute right-0 top-[calc(1.75rem+0.375rem)]",
          )}
          aria-expanded={kindsExpanded}
          aria-label={
            kindsExpanded
              ? t("shell.globalSearch.kindsCollapse")
              : t("shell.globalSearch.kindsExpand")
          }
          onClick={() => setKindsExpanded((prev) => !prev)}
        >
          {kindsExpanded ? (
            <ChevronUpIcon className="size-3.5" aria-hidden />
          ) : (
            <ChevronDownIcon className="size-3.5" aria-hidden />
          )}
        </Button>
      ) : null}
    </div>
  );

  const results = (
    <Command
      shouldFilter={false}
      className={cn(
        "rounded-none border-0 bg-transparent p-0",
        isMobile && "min-h-0 flex-1",
      )}
    >
      <CommandList
        id={listId}
        className={cn("px-1 pb-2", isMobile ? "max-h-none min-h-0 flex-1" : "max-h-[min(70vh,44rem)]")}
      >
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Spinner />
          </div>
        ) : null}
        {showEmpty ? <CommandEmpty>{t("shell.globalSearch.empty")}</CommandEmpty> : null}
        {thisListActive && queryReady ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            {t("shell.globalSearch.thisListHint")}
          </div>
        ) : null}
        {!thisListActive && !loading && !queryReady && displayGroups.length === 0 ? (
          <CommandEmpty>{t("shell.globalSearch.suggestionsEmpty")}</CommandEmpty>
        ) : null}
        {!loading
          ? displayGroups.map((group) => (
              <CommandGroup
                key={group.kind}
                heading={
                  queryReady
                    ? t(kindLabelKey(group.kind))
                    : `${t("shell.globalSearch.suggestionsTitle")} · ${t(kindLabelKey(group.kind))}`
                }
              >
                {group.items.map((item) => (
                  <CommandItem
                    key={`${group.kind}:${item.entityId}`}
                    value={`${group.kind}:${item.entityId}:${item.title}`}
                    onSelect={() => navigateTo(item.href)}
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate font-medium">{item.title}</span>
                      {item.subtitle ? (
                        <span className="truncate text-xs text-muted-foreground">
                          {item.subtitle}
                        </span>
                      ) : null}
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))
          : null}
      </CommandList>
    </Command>
  );

  const showInListBar = canShowInList ? (
    <div className={cn("flex justify-end", isMobile ? "pb-2" : "border-t border-border/60 p-3")}>
      <Button type="button" size="sm" onClick={showInList}>
        {t("shell.globalSearch.showInList")}
      </Button>
    </div>
  ) : null;

  const trigger = compact ? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn(MOBILE_TAP_TARGET_CLASS, "shrink-0", className)}
      aria-label={ariaLabel}
      onClick={() => handleOpenChange(true)}
    >
      <SearchIcon className="size-4" />
    </Button>
  ) : (
    <Button
      type="button"
      variant="ghost"
      className={cn(
        "h-9 w-full max-w-md justify-start gap-2 rounded-[5px] border border-transparent bg-transparent px-3 font-normal shadow-none",
        "text-[var(--shell-text-secondary)] hover:bg-transparent hover:text-[var(--shell-text-primary)]",
        className,
      )}
      aria-label={ariaLabel}
      onClick={() => handleOpenChange(true)}
    >
      <SearchIcon className="size-4 shrink-0 text-[var(--shell-text-secondary)]" aria-hidden />
      <span className="truncate">{placeholder}</span>
    </Button>
  );

  return (
    <>
      {hideTrigger ? null : trigger}
      <CommandDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={ariaLabel}
        description={placeholder}
        className={cn(
          "max-h-[min(90vh,48rem)]",
          isMobile &&
            "h-full min-h-0 !bg-[var(--shell-main-bg)] !text-[var(--shell-text-primary)] ring-0",
        )}
        showCloseButton
      >
        {isMobile ? (
          <>
            <div className="flex shrink-0 items-start border-b border-border/80 px-4 py-3 pr-14">
              <div className="truncate text-base font-semibold tracking-tight text-foreground">
                {ariaLabel}
              </div>
            </div>
            <div className="shrink-0 border-b border-border/60 px-3 py-2">{kindChips}</div>
            {results}
            <div className="shrink-0 px-3 pt-1 pb-3">
              {showInListBar}
              {searchField}
            </div>
          </>
        ) : (
          <>
            <div className="border-b border-border/60 p-3 pr-14">
              {searchField}
              <div className="mt-3">{kindChips}</div>
            </div>
            {results}
            {showInListBar}
          </>
        )}
      </CommandDialog>
    </>
  );
}
