import {
  Banknote,
  Box,
  CalendarClock,
  CalendarDays,
  Clock,
  Contact,
  Files,
  FolderKanban,
  Gauge,
  HardHat,
  ListTodo,
  Mail,
  MessageSquare,
  NotebookPen,
  Settings,
  Sun,
  TrendingUp,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { ModuleIconId } from "@/lib/nav/module-areas";
import { cn } from "@/lib/utils";

/** Ein eigenes Symbol je Modul (keine Doppelten wie früher Leitstand/Einstellungen). */
const ICONS: Record<ModuleIconId, LucideIcon> = {
  mail: Mail,
  calendar: CalendarDays,
  tasks: ListTodo,
  notes: NotebookPen,
  files: Files,
  projects: FolderKanban,
  site: HardHat,
  time: Clock,
  ops: Truck,
  myPlanning: CalendarClock,
  crm: TrendingUp,
  finance: Banknote,
  partners: Contact,
  inventory: Box,
  hr: Users,
  dashboard: Gauge,
  settings: Settings,
  heute: Sun,
  chat: MessageSquare,
};

/** Symbol im getönten Quadrat, wie im Modul-Menü. */
export function ModuleIcon({ id, size = "md", className }: { id: ModuleIconId; size?: "sm" | "md"; className?: string }) {
  const Icon = ICONS[id];
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[5px] bg-[var(--theme-tint)] text-[var(--theme-ink)]",
        size === "sm" ? "size-[22px]" : "size-[34px]",
        className,
      )}
      aria-hidden
    >
      <Icon className={size === "sm" ? "size-3.5" : "size-[18px]"} strokeWidth={1.5} />
    </span>
  );
}
