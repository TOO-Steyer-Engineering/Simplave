"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Bell } from "lucide-react";
import {
  createClient as createSupabaseClient,
  hasBrowserDatabaseConfig,
} from "@/lib/database/browser";
import { Button } from "@/components/ui/button";
import {
  SidebarMenuButton,
  useSidebar,
} from "@/components/ui/sidebar";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { useT } from "@/i18n/useT";
import { useNotificationDialog } from "@/lib/notifications/notification-dialog-context";
import {
  activeTenantId,
  hasMultipleTenants,
  notificationBellAriaKind,
  shouldApplyCurrentTenantEq,
  visibleIdsForBulk,
  type NotificationListScope,
} from "@/lib/notifications/notification-tenant-scope";
import { SUPPORT_TICKET_SYNC_EVENT } from "@/components/support/SupportTicketBackgroundSync";
import { parseSupportTicketHref } from "@/lib/support/support-ticket-link";
import { useOpenSupportTicket } from "@/lib/support/support-ticket-dialog-context";
import {
  LIVE_NOTIFICATION_SYNC_EVENT,
  NOTIFICATION_BELL_FALLBACK_POLL_MS,
} from "@/lib/notifications/live-notification-diff";
import { openChatEvent } from "@/lib/chat/open-chat-event";
import {
  shellUtilityBadgeRingClass,
  shellUtilityButtonClass,
  shellUtilityButtonLayoutClass,
  type ShellUtilityPlacement,
} from "@/lib/nav/sidebar-nav-styles";
import { cn } from "@/lib/utils";
import { MOBILE_DOCK_EDGE_BUTTON_CLASS } from "@/lib/ui/mobile-viewport";
import {
  NotificationHistoryStack,
  type NotificationHistoryItem,
} from "@/components/notifications/NotificationHistoryStack";

type Notification = {
  id: string;
  category: string;
  title: string;
  body: string | null;
  link: string | null;
  source_type: string | null;
  source_id: string | null;
  is_read: boolean;
  created_at: string;
  tenant_id: string;
};

const LIST_SELECT =
  "id, category, title, body, link, source_type, source_id, is_read, created_at, tenant_id";

const ACTIVE_LIMIT = 20;
const ARCHIVED_LIMIT = 30;

const NOTIFICATION_CATEGORY_KEYS = ["INFO", "WARNING", "ACTION", "APPROVAL", "SUPPORT"] as const;
type NotificationCategoryKey = (typeof NOTIFICATION_CATEGORY_KEYS)[number];

function isNotificationCategoryKey(value: string): value is NotificationCategoryKey {
  return (NOTIFICATION_CATEGORY_KEYS as readonly string[]).includes(value);
}

export default function NotificationBell({
  variant = "topbar",
  placement = "footer",
}: {
  /** topbar/sidebar: Trigger+Historie · nav-item/footer: nur Trigger · host: nur Historie (außerhalb Sidebar-Sheet) */
  variant?: "topbar" | "sidebar" | "dock" | "icon" | "nav-item" | "footer" | "host";
  placement?: ShellUtilityPlacement;
}) {
  if (variant === "host") return <NotificationBellHost />;
  if (variant === "nav-item" || variant === "footer") {
    return <NotificationBellFooterTrigger placement={placement} />;
  }
  return <NotificationBellStandalone variant={variant} />;
}

function notificationTriggerClass(
  variant: "topbar" | "sidebar" | "dock" | "icon" | undefined,
): string {
  if (variant === "icon") {
    return "relative size-8 shrink-0";
  }
  if (variant === "sidebar") {
    return "relative size-8 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
  }
  if (variant === "dock") {
    return cn(
      MOBILE_DOCK_EDGE_BUTTON_CLASS,
      "h-full min-h-[44px] w-full justify-end rounded-none border-0 shadow-none",
    );
  }
  return "relative size-[34px]";
}

function notificationTriggerVariant(
  variant: "topbar" | "sidebar" | "dock" | "icon" | undefined,
): "ghost" | "outline" {
  return variant === "topbar" || variant === "icon" ? "outline" : "ghost";
}

function notificationTriggerAria(
  t: (key: string, vars?: Record<string, string | number>) => string,
  title: string,
  unreadCount: number,
  otherTenantsUnreadCount: number,
): string {
  const kind = notificationBellAriaKind(unreadCount, otherTenantsUnreadCount);
  if (kind === "none") return title;
  if (kind === "totalAndOther") {
    return t("dashboard.notifications.unreadOtherTenantsAria", {
      title,
      count: unreadCount,
      other: otherTenantsUnreadCount,
    });
  }
  return t("dashboard.notifications.unreadCountAria", { title, count: unreadCount });
}

function NotificationBellFooterTrigger({
  placement = "footer",
}: {
  placement?: ShellUtilityPlacement;
}) {
  const t = useT();
  const { isMobile, setOpenMobile } = useSidebar();
  const { unreadCount, otherTenantsUnreadCount, open, setOpen } = useNotificationDialog();
  const title = t("dashboard.notifications.title");
  const ariaLabel = notificationTriggerAria(t, title, unreadCount, otherTenantsUnreadCount);

  function toggleNotifications() {
    setOpen(!open);
    if (isMobile) setOpenMobile(false);
  }

  return (
    <SidebarMenuButton
      type="button"
      data-slot="notification-bell-trigger"
      tooltip={{ children: ariaLabel, side: placement === "header" ? "bottom" : "top" }}
      tooltipAlways
      aria-label={ariaLabel}
      aria-expanded={open}
      title={ariaLabel}
      className={shellUtilityButtonClass(placement, shellUtilityButtonLayoutClass(placement))}
      onClick={toggleNotifications}
    >
      <Bell className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-left group-data-[collapsible=icon]:hidden">
        {title}
      </span>
      {unreadCount > 0 ? (
        <span
          className={cn(
            "pointer-events-none z-10 flex h-4 min-w-4 items-center justify-center rounded-[3px] bg-[var(--status-bad)] px-0.5 text-[9px] font-semibold text-white ring-2",
            "ml-auto group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:top-0 group-data-[collapsible=icon]:right-0 group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:-translate-y-1/4 group-data-[collapsible=icon]:translate-x-1/4",
            shellUtilityBadgeRingClass(placement),
          )}
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      ) : null}
    </SidebarMenuButton>
  );
}

function NotificationBellHost() {
  return <NotificationBellPanel controlled />;
}

function NotificationBellStandalone({ variant }: { variant: "topbar" | "sidebar" | "dock" | "icon" }) {
  return <NotificationBellPanel variant={variant} />;
}

function NotificationBellPanel({
  variant,
  controlled = false,
}: {
  variant?: "topbar" | "sidebar" | "dock" | "icon";
  controlled?: boolean;
}) {
  const t = useT();
  const mounted = useClientMounted();
  const fmt = useRegionalFormatters();
  const openSupportTicket = useOpenSupportTicket();
  const dialogBridge = useNotificationDialog();
  const {
    tenants,
    setUnreadCount,
    setOtherTenantsUnreadCount,
    otherTenantsUnreadCount,
    unreadCount,
  } = dialogBridge;
  const currentTenantId = activeTenantId(tenants);
  const multiTenant = hasMultipleTenants(tenants);
  const listScope: NotificationListScope = "current";
  const [activeNotifications, setActiveNotifications] = useState<Notification[]>([]);
  const [archivedNotifications, setArchivedNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [localOpen, setLocalOpen] = useState(false);
  const supabaseRef = useRef<ReturnType<typeof createSupabaseClient> | null>(null);
  const listGenerationRef = useRef(0);

  const historyOpen = controlled ? dialogBridge.open : localOpen;
  const setHistoryOpen = controlled ? dialogBridge.setOpen : setLocalOpen;

  const loadCounts = useCallback(async () => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    try {
      const unreadQuery = supabase
        .from("hr_core_notifications")
        .select("id", { count: "exact", head: true })
        .eq("is_archived", false)
        .eq("is_read", false);
      const unreadRes = await unreadQuery;
      if (!unreadRes.error) {
        setUnreadCount(unreadRes.count ?? 0);
      }
      if (multiTenant && currentTenantId) {
        const otherRes = await supabase
          .from("hr_core_notifications")
          .select("id", { count: "exact", head: true })
          .eq("is_archived", false)
          .eq("is_read", false)
          .neq("tenant_id", currentTenantId);
        if (!otherRes.error) {
          setOtherTenantsUnreadCount(otherRes.count ?? 0);
        }
      } else {
        setOtherTenantsUnreadCount(0);
      }
    } catch {
      /* still */
    }
  }, [currentTenantId, multiTenant, setOtherTenantsUnreadCount, setUnreadCount]);

  const loadLists = useCallback(async (scope: NotificationListScope) => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    const generation = ++listGenerationRef.current;
    if (scope === "current" && !currentTenantId) {
      if (generation === listGenerationRef.current) {
        setActiveNotifications([]);
        setArchivedNotifications([]);
      }
      return;
    }
    try {
      const applyTenant = <Q extends { eq: (column: string, value: string) => Q }>(query: Q): Q =>
        shouldApplyCurrentTenantEq(scope, currentTenantId)
          ? query.eq("tenant_id", currentTenantId as string)
          : query;

      const [activeRes, archivedRes] = await Promise.all([
        applyTenant(
          supabase
            .from("hr_core_notifications")
            .select(LIST_SELECT)
            .eq("is_archived", false)
            .order("created_at", { ascending: false })
            .limit(ACTIVE_LIMIT),
        ),
        applyTenant(
          supabase
            .from("hr_core_notifications")
            .select(LIST_SELECT)
            .eq("is_archived", true)
            .order("created_at", { ascending: false })
            .limit(ARCHIVED_LIMIT),
        ),
      ]);
      if (generation !== listGenerationRef.current) return;
      if (!activeRes.error) setActiveNotifications((activeRes.data ?? []) as Notification[]);
      if (!archivedRes.error) setArchivedNotifications((archivedRes.data ?? []) as Notification[]);
    } catch {
      /* Netzwerk/Abort: kein Log-Spam, Glock bleibt leer */
    }
  }, [currentTenantId]);

  const loadAll = useCallback(async (scope: NotificationListScope) => {
    await Promise.all([loadLists(scope), loadCounts()]);
  }, [loadCounts, loadLists]);

  useEffect(() => {
    if (!hasBrowserDatabaseConfig()) return;
    try {
      supabaseRef.current = createSupabaseClient();
    } catch {
      return;
    }
    void loadAll(listScope);

    const interval = window.setInterval(() => void loadAll(listScope), NOTIFICATION_BELL_FALLBACK_POLL_MS);
    const onSupportSync = () => void loadAll(listScope);
    window.addEventListener(SUPPORT_TICKET_SYNC_EVENT, onSupportSync);
    window.addEventListener(LIVE_NOTIFICATION_SYNC_EVENT, onSupportSync);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener(SUPPORT_TICKET_SYNC_EVENT, onSupportSync);
      window.removeEventListener(LIVE_NOTIFICATION_SYNC_EVENT, onSupportSync);
    };
  }, [loadAll, listScope]);

  async function markRead(id: string) {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    const { error } = await supabase
      .from("hr_core_notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      await loadAll(listScope);
      return;
    }
    setActiveNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
    void loadCounts();
  }

  async function markAllRead() {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    setLoading(true);
    const unreadIds = visibleIdsForBulk(activeNotifications.filter((n) => !n.is_read));
    if (unreadIds.length > 0) {
      const { error } = await supabase
        .from("hr_core_notifications")
        .update({ is_read: true, read_at: new Date().toISOString() })
        .in("id", unreadIds);
      if (error) {
        await loadAll(listScope);
        setLoading(false);
        return;
      }
      setActiveNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      void loadCounts();
    }
    setLoading(false);
  }

  async function archiveNotification(id: string) {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    const item = activeNotifications.find((n) => n.id === id);
    if (!item) return;
    const { error } = await supabase
      .from("hr_core_notifications")
      .update({ is_archived: true, is_read: true, read_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      await loadAll(listScope);
      return;
    }
    setActiveNotifications((prev) => prev.filter((n) => n.id !== id));
    setArchivedNotifications((prev) => [{ ...item, is_read: true }, ...prev].slice(0, ARCHIVED_LIMIT));
    void loadCounts();
  }

  async function archiveAllRead() {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    const readItems = activeNotifications.filter((n) => n.is_read);
    if (readItems.length === 0) return;
    setLoading(true);
    const ids = visibleIdsForBulk(readItems);
    const { error } = await supabase
      .from("hr_core_notifications")
      .update({ is_archived: true, is_read: true, read_at: new Date().toISOString() })
      .in("id", ids);
    if (error) {
      await loadAll(listScope);
      setLoading(false);
      return;
    }
    setActiveNotifications((prev) => prev.filter((n) => !n.is_read));
    setArchivedNotifications((prev) =>
      [...readItems.map((n) => ({ ...n, is_read: true })), ...prev].slice(0, ARCHIVED_LIMIT),
    );
    void loadCounts();
    setLoading(false);
  }

  async function deleteNotification(id: string) {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    const { error } = await supabase.from("hr_core_notifications").delete().eq("id", id);
    if (error) {
      await loadAll(listScope);
      return;
    }
    setArchivedNotifications((prev) => prev.filter((n) => n.id !== id));
    void loadCounts();
  }

  useEffect(() => {
    if (historyOpen) void loadLists(listScope);
  }, [historyOpen, listScope, loadLists]);

  function categoryLabel(category: string): string {
    if (isNotificationCategoryKey(category)) {
      return t(`dashboard.notifications.categories.${category}`);
    }
    return category;
  }

  function toHistoryItem(n: Notification): NotificationHistoryItem {
    return {
      id: n.id,
      category: n.category,
      categoryLabel: categoryLabel(n.category),
      title: n.title,
      body: n.body,
      link: n.link,
      source_type: n.source_type,
      source_id: n.source_id,
      is_read: n.is_read,
      created_at: n.created_at,
      tenantLabel: null,
    };
  }

  function handleOpenChange(next: boolean) {
    setHistoryOpen(next);
    if (next) {
      void loadAll("current");
    }
  }

  function handleSelectChat(item: NotificationHistoryItem) {
    void markRead(item.id);
    setHistoryOpen(false);
    if (item.source_id) {
      window.dispatchEvent(openChatEvent(item.source_id));
    }
  }

  function handleSelectLink(item: NotificationHistoryItem, event: React.MouseEvent) {
    void markRead(item.id);
    setHistoryOpen(false);
    const ticketId = parseSupportTicketHref(item.link);
    if (ticketId) {
      event.preventDefault();
      openSupportTicket(ticketId);
    }
  }

  const isSidebar = variant === "sidebar";
  const title = t("dashboard.notifications.title");
  const triggerAria = notificationTriggerAria(
    t,
    title,
    unreadCount,
    otherTenantsUnreadCount,
  );

  const historyStack = (
    <NotificationHistoryStack
      open={historyOpen}
      onOpenChange={handleOpenChange}
      title={title}
      active={activeNotifications.map(toHistoryItem)}
      archived={archivedNotifications.map(toHistoryItem)}
      loading={loading}
      formatDateTime={(iso) => fmt.dateTime(iso)}
      onArchive={(id) => void archiveNotification(id)}
      onDelete={(id) => void deleteNotification(id)}
      onMarkAllRead={() => void markAllRead()}
      onArchiveAllRead={() => void archiveAllRead()}
      onSelectChat={handleSelectChat}
      onSelectLink={handleSelectLink}
    />
  );

  if (controlled) {
    if (!mounted) return null;
    return createPortal(historyStack, document.body);
  }

  if (!mounted) {
    return (
      <Button
        type="button"
        variant={notificationTriggerVariant(variant)}
        size="icon"
        className={notificationTriggerClass(variant)}
        title={title}
        aria-label={title}
        disabled
        aria-hidden
        tabIndex={-1}
      >
        <Bell className={isSidebar ? "size-4 shrink-0" : "size-5 shrink-0"} strokeWidth={1.5} aria-hidden="true" />
      </Button>
    );
  }

  return (
    <>
      <Button
        type="button"
        data-slot="notification-bell-trigger"
        variant={notificationTriggerVariant(variant)}
        size="icon"
        className={notificationTriggerClass(variant)}
        title={triggerAria}
        aria-label={triggerAria}
        aria-expanded={historyOpen}
        onClick={() => handleOpenChange(!historyOpen)}
      >
        <Bell className="size-5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--status-bad)] text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </Button>
      {createPortal(historyStack, document.body)}
    </>
  );
}
