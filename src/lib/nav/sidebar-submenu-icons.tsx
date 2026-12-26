import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

import { ARNI_UNTERNEHMEN_CTX } from "@/lib/nav/arni-menu-ia";
import { parseSidebarNavHref } from "@/lib/nav/sidebar-nav-utils";
import { Routes } from "@/lib/routes";
import { Activity, Archive, Bank, BarChart01, BarChart03, BarChartSquare01, Bell01, BellRinging01, BookOpen01, Bookmark, Box, Briefcase01, Building07, Calendar, Camera01, CheckSquare, CheckVerified01, Clipboard, ClipboardCheck, ClockRewind, CoinsSwap02, Columns03, Container, CreditCard01, Database01, Dataflow01, Dataflow03, Download01, Edit05, Eye, File01, File05, File06, FileAttachment01, FileMinus01, Flag01, Folder, FolderClosed, Gift01, Grid01, GridDotsBlank, HelpCircle, LayoutGrid01, LifeBuoy01, LineChartUp01, List, MagicWand01, Mail01, MarkerPin01, Package, Palette, PenTool01, Percent01, PieChart01, Receipt, Scale01, Settings01, Shield01, ShieldTick, ShoppingCart01, Sliders01, Speedometer01, Stars03, SwitchHorizontal01, SwitchHorizontal02, Target04, Ticket01, Tool01, TrendUp01, Truck01, User01, UserEdit, UserPlus01, Users01, Wallet01 } from "@/components/icons/duotone";

export const SUBMENU_ICON_CLASS = "size-4 shrink-0 text-sidebar-foreground/85";

type SubmenuIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** Einheitliches Übersicht-Icon in der gesamten App (Sidebar-Submenus). */
const OVERVIEW_ICON = Grid01;

const EXACT_ICONS: Record<string, SubmenuIcon> = {
  [Routes.dashboard]: OVERVIEW_ICON,

  [Routes.crm.dashboard]: Target04,
  [Routes.crm.pipeline]: Columns03,
  [Routes.crm.leads]: UserPlus01,
  [Routes.crm.opportunities]: Target04,
  [Routes.crm.customers]: Users01,

  [Routes.mail.root]: Mail01,
  [Routes.mail.calendar]: Calendar,
  [Routes.hr.notifications]: Bell01,
  [Routes.mail.signature]: Edit05,
  [Routes.settings.app.mailSignature]: Edit05,
  [Routes.tasks.root]: CheckSquare,
  [Routes.org.chart]: Dataflow03,
  [Routes.org.root]: Dataflow03,

  [Routes.projects.root]: OVERVIEW_ICON,
  [Routes.projects.list]: List,
  [Routes.projects.siteLogs]: Clipboard,
  [Routes.projects.reports]: BarChart03,
  [Routes.projects.reportsStatus]: Activity,
  [Routes.projects.reportsMilestones]: Flag01,
  [Routes.projects.reportsKpi]: Speedometer01,
  [Routes.projects.reportsHeatmaps]: GridDotsBlank,
  [Routes.projects.reportsSnapshots]: Camera01,
  [Routes.projects.portfolio]: Briefcase01,
  [Routes.projects.compliance]: ShieldTick,
  [Routes.projects.members]: Users01,

  [Routes.finance.root]: PieChart01,
  [Routes.finance.receiptScan]: Camera01,
  [Routes.finance.steering]: Speedometer01,
  [Routes.finance.planBudget]: Clipboard,
  [Routes.finance.budgetVsActual]: BarChart01,
  [Routes.finance.actualFamiliesComparison]: CoinsSwap02,
  [Routes.finance.partners]: Briefcase01,
  [Routes.finance.customers]: Users01,
  [Routes.finance.contacts]: BookOpen01,
  [Routes.finance.vendors]: Building07,
  [Routes.finance.sales]: TrendUp01,
  [Routes.finance.offers]: PenTool01,
  [Routes.finance.orders]: ShoppingCart01,
  [Routes.finance.invoicesCore]: Receipt,
  [Routes.finance.creditNotes]: FileMinus01,
  [Routes.finance.dunning]: BellRinging01,
  [Routes.finance.receivablesReporting]: BarChart03,
  [Routes.finance.openItems]: ClipboardCheck,
  [Routes.finance.accountsPayable]: Bank,
  [Routes.finance.apLiabilitiesSteering]: Sliders01,
  [Routes.finance.payments]: CreditCard01,
  [Routes.finance.datevExport]: Download01,
  [Routes.finance.employeePaymentRuns]: Users01,
  [Routes.finance.employeePaymentRunVisibility]: Eye,
  [Routes.finance.receivablesAnalytics]: LineChartUp01,
  [Routes.finance.tax]: Percent01,
  [Routes.finance.templates]: Mail01,
  [Routes.finance.documents]: File01,
  [Routes.finance.deliveryNotes]: Truck01,
  [Routes.finance.proformaInvoices]: FileAttachment01,
  [Routes.finance.receipts]: Receipt,
  [Routes.finance.expenseReceipts]: Wallet01,
  [Routes.finance.paymentConfirmations]: CheckVerified01,
  [Routes.finance.control]: Shield01,
  [Routes.finance.documentRegistry]: FolderClosed,
  [Routes.finance.audit]: ClipboardCheck,
  [Routes.finance.vendorPaymentRuns]: Dataflow01,
  [Routes.finance.vendorPaymentReporting]: BarChartSquare01,
  [Routes.finance.customFields]: Edit05,

  [Routes.hr.root]: Users01,
  [Routes.hr.employees]: Users01,
  [Routes.hr.payroll]: CreditCard01,
  [Routes.hr.payrollPeriods]: Calendar,
  [Routes.hr.payrollMonthlyData]: Clipboard,
  [Routes.hr.payrollAllowances]: Gift01,
  [Routes.hr.payrollDatev]: File06,
  [Routes.hr.payrollExport]: Download01,
  [Routes.hr.documents]: File01,
  [Routes.hr.reports]: BarChart03,
  [Routes.hr.audit]: ClipboardCheck,

  [Routes.inventory.root]: Box,
  [Routes.inventory.articles]: Package,
  [Routes.inventory.assets]: Tool01,
  [Routes.inventory.stock]: Container,
  [Routes.inventory.movements]: SwitchHorizontal01,
  [Routes.inventory.transfers]: SwitchHorizontal02,
  [Routes.inventory.reservations]: Bookmark,
  [Routes.inventory.counts]: ClipboardCheck,

  [Routes.planning.root]: Calendar,
  [Routes.planning.calendar]: Calendar,
  [Routes.planning.my]: Calendar,

  [Routes.documentsPlatform.root]: Folder,

  [Routes.notes.root]: BookOpen01,
  [Routes.collections.root]: LayoutGrid01,
  [Routes.files.root]: FolderClosed,
  [Routes.office.root]: File05,
  [Routes.selfService.timetracking]: ClockRewind,
  [Routes.selfService.assets]: Box,

  [Routes.selfService.root]: User01,
  [Routes.manager]: UserEdit,

  [Routes.settings.app.locale]: Settings01,
  [Routes.settings.app.design]: Palette,
  [Routes.settings.app.notifications]: Bell01,
  [Routes.settings.app.security]: ShieldTick,
  [Routes.company.profile]: Building07,
  [Routes.company.locations]: MarkerPin01,
  [Routes.company.legalEntities]: Scale01,
  [Routes.company.banking]: Bank,
  [Routes.company.branding]: Stars03,
  [Routes.settings.company.profile]: Building07,
  [Routes.settings.company.locations]: MarkerPin01,
  [Routes.settings.company.legalEntities]: Scale01,
  [Routes.settings.company.bankAccounts]: Bank,
  [Routes.settings.company.branding]: Stars03,
  [Routes.settings.company.tenants]: Users01,
  [Routes.company.overview]: Settings01,
  [Routes.settings.overview]: OVERVIEW_ICON,
  [Routes.settings.company.overview]: Settings01,
  [Routes.settings.modules.finance.sequences]: List,
  [Routes.settings.modules.finance.sites]: Building07,
  [Routes.settings.modules.documents]: Folder,
  [Routes.settings.modules.projects.sequences]: List,
  [Routes.settings.modules.hr.sequences]: List,
  [Routes.settings.modules.hr.datev]: File06,
  [Routes.settings.modules.finance.datev]: File06,
  [Routes.settings.modules.finance.taxes]: Percent01,
  [Routes.settings.modules.finance.partyFields]: Percent01,
  [Routes.settings.modules.finance.mailTexts]: Mail01,
  [Routes.settings.modules.finance.documentTexts]: File06,
  [Routes.settings.access]: Users01,
  [Routes.settings.accessRoles]: ShieldTick,
  [Routes.settings.accessTaskAssignment]: ClipboardCheck,
  [Routes.settings.integrations.email]: Mail01,
  [Routes.settings.integrations.automations]: Dataflow01,
  [Routes.settings.integrations.automationsRuns]: ClockRewind,
  [Routes.settings.integrations.automationsExpert]: Tool01,
  [Routes.settings.dataHosting.status]: Activity,
  [Routes.settings.dataHosting.database]: Database01,
  [Routes.settings.dataHosting.ai]: Stars03,
  [Routes.settings.setupWizard]: MagicWand01,
  [Routes.settings.plus.overview]: OVERVIEW_ICON,
  [Routes.settings.plus.marketplace]: Package,
  [Routes.settings.plus.licenses]: CheckVerified01,
  [Routes.settings.plus.access]: Shield01,
  [Routes.settings.plus.downgradeExport]: Archive,

  [Routes.support.overview]: OVERVIEW_ICON,
  [Routes.support.docs]: BookOpen01,
  [Routes.support.tickets]: Ticket01,
  [Routes.legal.settings.root]: Shield01,
  [Routes.legal.settings.about]: HelpCircle,
  [Routes.support.changelog]: ClockRewind,
};

const PREFIX_ICONS: { prefix: string; icon: SubmenuIcon }[] = [
  { prefix: "/dashboard/inventory", icon: Box },
  { prefix: "/dashboard/crm", icon: Target04 },
  { prefix: "/dashboard/mail", icon: Mail01 },
  { prefix: "/dashboard/org", icon: Dataflow03 },
  { prefix: "/dashboard/projects", icon: LayoutGrid01 },
  { prefix: "/dashboard/finance", icon: PieChart01 },
  { prefix: "/dashboard/hr", icon: Users01 },
  { prefix: "/settings/data-hosting", icon: Activity },
  { prefix: "/settings/legal", icon: Shield01 },
  { prefix: "/settings/modules", icon: Dataflow01 },
  { prefix: "/settings/integrations", icon: Mail01 },
  { prefix: "/settings/plus", icon: Package },
  { prefix: "/settings/app", icon: Settings01 },
  { prefix: "/company", icon: Building07 },
  { prefix: "/support", icon: LifeBuoy01 },
  { prefix: "/dashboard/planning", icon: Calendar },
  { prefix: "/dashboard/documents", icon: Folder },
  { prefix: "/dashboard/notes", icon: BookOpen01 },
  { prefix: "/dashboard/collections", icon: LayoutGrid01 },
  { prefix: "/dashboard/files", icon: FolderClosed },
  { prefix: "/dashboard/office", icon: File05 },
  { prefix: "/dashboard/self-service", icon: User01 },
  { prefix: "/dashboard/manager", icon: UserEdit },
  { prefix: "/dashboard/tasks", icon: CheckSquare },
].sort((a, b) => b.prefix.length - a.prefix.length);

/** Arni: geteilte Pfade unter Unternehmen brauchen andere Ikonografie als Meine Arbeit / Projekte. */
function resolveUnternehmenCtxIcon(path: string): SubmenuIcon | null {
  if (path === Routes.dashboard) return Building07;
  if (path === Routes.projects.members) return Users01;
  if (path === Routes.org.chart || path === Routes.org.root) return Dataflow03;
  return null;
}

export function resolveSidebarSubmenuIcon(href: string): SubmenuIcon | null {
  const { path, ctx } = parseSidebarNavHref(href);
  if (ctx === ARNI_UNTERNEHMEN_CTX) {
    const ctxIcon = resolveUnternehmenCtxIcon(path);
    if (ctxIcon) return ctxIcon;
  }
  if (EXACT_ICONS[path]) return EXACT_ICONS[path];
  for (const { prefix, icon } of PREFIX_ICONS) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return icon;
  }
  return null;
}

export function SidebarSubmenuIcon({
  href,
  className,
}: {
  href: string;
  className?: string;
}) {
  const Icon = resolveSidebarSubmenuIcon(href);
  if (!Icon) return null;
  return <Icon className={cn(SUBMENU_ICON_CLASS, className)} aria-hidden />;
}
