"use client";

import {
  Calendar,
  ClipboardList,
  HardHat,
  Landmark,
  ListTodo,
  Mail,
  NotebookPen,
  Package,
  Phone,
  Receipt,
  ShoppingCart,
  Sparkles,
  TriangleAlert,
  Truck,
  Undo2,
  Users,
  Zap,
} from "lucide-react";
import React from "react";

import { ChatSurfaceIconButton } from "@/components/chat/ChatSurface";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ATLAS_SHORTCUT_GROUPS,
  getAtlasShortcutsForGroup,
  type AtlasShortcutGroup,
  type AtlasShortcutId,
} from "@/lib/ai/atlas-shortcuts";
import { useT } from "@/i18n/useT";

const SHORTCUT_ICONS: Record<AtlasShortcutId, React.ComponentType<{ className?: string }>> = {
  urgent_dunnings: TriangleAlert,
  open_dunnings: TriangleAlert,
  prepare_dunning: TriangleAlert,
  open_invoices: Receipt,
  open_offers: Sparkles,
  open_orders: ClipboardList,
  open_deliveries: Truck,
  open_procurement: ShoppingCart,
  finance_overview: Landmark,
  open_projects: HardHat,
  overdue_milestones: HardHat,
  whats_due_today: ClipboardList,
  hr_team: Users,
  contact_directory: Phone,
  create_invoice: Receipt,
  create_offer: Sparkles,
  create_order: Package,
  create_credit_note: Undo2,
  create_task: ListTodo,
  open_mail: Mail,
  open_tasks: ListTodo,
  open_notes: NotebookPen,
  open_calendar: Calendar,
};

const GROUP_LABEL_KEYS: Record<AtlasShortcutGroup, string> = {
  everyday: "dashboard.aiAssistant.shortcuts.groups.everyday",
  finance: "dashboard.aiAssistant.shortcuts.groups.finance",
  projects: "dashboard.aiAssistant.shortcuts.groups.projects",
  create: "dashboard.aiAssistant.shortcuts.groups.create",
  contacts: "dashboard.aiAssistant.shortcuts.groups.contacts",
};

type AtlasShortcutMenuProps = {
  disabled?: boolean;
  onSelect: (id: AtlasShortcutId) => void;
};

export function AtlasShortcutMenu({ disabled, onSelect }: AtlasShortcutMenuProps) {
  const t = useT();
  const [open, setOpen] = React.useState(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        data-no-drag
        render={
          <ChatSurfaceIconButton
            type="button"
            disabled={disabled}
            aria-label={t("dashboard.aiAssistant.shortcuts.title")}
            title={t("dashboard.aiAssistant.shortcuts.title")}
          />
        }
      >
        <Zap aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        sideOffset={8}
        className="max-h-72 w-64 overflow-y-auto"
        positionerClassName="z-[60]"
      >
        {ATLAS_SHORTCUT_GROUPS.map((group, index) => (
          <React.Fragment key={group}>
            {index > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t(GROUP_LABEL_KEYS[group])}</DropdownMenuLabel>
              {getAtlasShortcutsForGroup(group).map((shortcut) => {
                const Icon = SHORTCUT_ICONS[shortcut.id];
                return (
                  <DropdownMenuItem
                    key={shortcut.id}
                    disabled={disabled}
                    onClick={() => {
                      onSelect(shortcut.id);
                      setOpen(false);
                    }}
                  >
                    <Icon className="opacity-70" aria-hidden="true" />
                    {t(shortcut.labelKey)}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** @deprecated Use AtlasShortcutMenu */
export const AtlasShortcutBar = AtlasShortcutMenu;
