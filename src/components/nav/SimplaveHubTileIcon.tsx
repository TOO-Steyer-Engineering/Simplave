"use client";

import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  Box,
  CalendarDays,
  Clock,
  FileText,
  Files,
  Folder,
  HardHat,
  LayoutGrid,
  ListTodo,
  Mail,
  MessageSquare,
  NotebookPen,
  Sun,
  TrendingUp,
  Truck,
  Users,
} from "lucide-react";

import { hubTileIconId, type HubTileIconId } from "@/lib/nav/simplave-hub";

const HUB_ICONS: Record<HubTileIconId, LucideIcon> = {
  chat: MessageSquare,
  heute: Sun,
  tasks: ListTodo,
  mail: Mail,
  calendar: CalendarDays,
  time: Clock,
  files: Files,
  notes: NotebookPen,
  sales: TrendingUp,
  finance: Banknote,
  inventory: Box,
  hr: Users,
  ops: Truck,
  partners: Users,
  projects: Folder,
  crm: TrendingUp,
  dashboard: LayoutGrid,
  site: HardHat,
  generic: FileText,
};

export function SimplaveHubTileIcon({
  href,
  className,
}: {
  href: string;
  className?: string;
}) {
  const Icon = HUB_ICONS[hubTileIconId(href)];
  return <Icon className={className} strokeWidth={1.5} aria-hidden />;
}
