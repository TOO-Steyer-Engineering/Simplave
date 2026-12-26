"use client";

import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import {
  Building2,
  Contact,
  MailWarning,
  Sparkles,
  Truck,
  UserPlus,
  Users,
} from "lucide-react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Badge } from "@/components/ui/badge";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MONO_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  LIST_TABLE_WIDTH_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_CLASS,
  OVERVIEW_TABLE_PANEL_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { cn } from "@/lib/utils";

import { formatPartyDisplayNumber } from "@/lib/finance/party-display-number";

function formatPartnerNumber(kind: "customer" | "vendor", number: string | null): string {
  return formatPartyDisplayNumber(kind, number) ?? "—";
}

export type PartnersOverviewData = {
  customersTotal: number;
  customersActive: number;
  vendorsTotal: number;
  vendorsActive: number;
  contactsTotal: number;
  primaryContactsCount: number;
  contactsMissingEmail: number;
  partnersAdded30d: number;
  recentCustomers: {
    id: string;
    label: string;
    number: string | null;
    status: string;
    createdAt: string | null;
  }[];
  recentVendors: {
    id: string;
    label: string;
    number: string | null;
    status: string;
    createdAt: string | null;
  }[];
  recentContacts: {
    id: string;
    partyType: "customer" | "vendor" | "free";
    name: string;
    partyLabel: string;
    email: string | null;
    createdAt: string | null;
    href: string;
  }[];
  missingPrimaryContact: {
    id: string;
    partyType: "customer" | "vendor";
    label: string;
    number: string | null;
    href: string;
  }[];
};

type Props = {
  data: PartnersOverviewData;
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4";

const OVERVIEW_NUM_HEAD_CLASS =
  "min-w-[6.5rem] w-[6.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";
const OVERVIEW_STATUS_COL_CLASS =
  "min-w-[10rem] w-[10rem] text-xs font-medium leading-tight text-muted-foreground whitespace-normal";

export function PartnersOverviewClient({ data }: Props) {
  const t = useT();

  const statusLabel = (status: string) => {
    const key = `financeCustomers.status.${status}` as const;
    const translated = t(key);
    return translated === key ? status : translated;
  };

  const partyTypeLabel = (partyType: "customer" | "vendor" | "free") => {
    if (partyType === "customer") return t("financeContacts.typeCustomer");
    if (partyType === "vendor") return t("financeContacts.typeVendor");
    return t("financeContacts.typeFree");
  };

  const masterDataKpis = [
    {
      key: "customersTotal",
      label: t("finance.partnersDashboard.kpiCustomersTotal"),
      value: String(data.customersTotal),
      icon: Users,
      tone: "default" as const,
      href: Routes.finance.customers,
    },
    {
      key: "customersActive",
      label: t("finance.partnersDashboard.kpiCustomersActive"),
      value: String(data.customersActive),
      icon: Building2,
      tone: "default" as const,
      href: Routes.finance.customers,
    },
    {
      key: "vendorsTotal",
      label: t("finance.partnersDashboard.kpiVendorsTotal"),
      value: String(data.vendorsTotal),
      icon: Truck,
      tone: "default" as const,
      href: Routes.finance.vendors,
    },
    {
      key: "vendorsActive",
      label: t("finance.partnersDashboard.kpiVendorsActive"),
      value: String(data.vendorsActive),
      icon: Truck,
      tone: "default" as const,
      href: Routes.finance.vendors,
    },
  ];

  const contactsKpis = [
    {
      key: "contactsTotal",
      label: t("finance.partnersDashboard.kpiContactsTotal"),
      value: String(data.contactsTotal),
      icon: Contact,
      tone: "default" as const,
      href: Routes.finance.contacts,
    },
    {
      key: "primaryContacts",
      label: t("finance.partnersDashboard.kpiPrimaryContacts"),
      value: String(data.primaryContactsCount),
      icon: Users,
      tone: "default" as const,
      href: Routes.finance.contacts,
    },
    {
      key: "missingEmail",
      label: t("finance.partnersDashboard.kpiContactsMissingEmail"),
      value: String(data.contactsMissingEmail),
      icon: MailWarning,
      tone: data.contactsMissingEmail > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.finance.contacts,
    },
    {
      key: "added30d",
      label: t("finance.partnersDashboard.kpiAdded30d"),
      value: String(data.partnersAdded30d),
      icon: Sparkles,
      tone: data.partnersAdded30d > 0 ? ("default" as const) : ("default" as const),
      href: Routes.finance.partners,
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle
        title={t("finance.partnersDashboard.title")}
        description={t("finance.partnersDashboard.description")}
      />

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="partners-dashboard-kpi-strip">
        <h2
          id="partners-dashboard-kpi-strip"
          className="text-sm font-semibold text-[var(--shell-text-primary)]"
        >
          {t("finance.partnersDashboard.kpiStripTitle")}
        </h2>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t("finance.partnersDashboard.kpiMasterDataTitle")}
          </h3>
          <div className={KPI_GRID_CLASS}>
            {masterDataKpis.map(({ key: kpiKey, ...kpi }) => (
              <PartnersKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t("finance.partnersDashboard.kpiContactsTitle")}
          </h3>
          <div className={KPI_GRID_CLASS}>
            {contactsKpis.map(({ key: kpiKey, ...kpi }) => (
              <PartnersKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <PartyTable
          title={t("finance.partnersDashboard.recentCustomersTitle")}
          icon={Users}
          emptyLabel={t("finance.customers.none")}
          viewAllHref={Routes.finance.customers}
          viewAllLabel={t("finance.partnersDashboard.viewAll")}
          rows={data.recentCustomers.map((row) => ({
            key: row.id,
            href: Routes.finance.customer(row.id),
            label: row.label,
            number: formatPartnerNumber("customer", row.number),
            status: row.status,
            createdAt: row.createdAt,
          }))}
          statusLabel={statusLabel}
        />
        <PartyTable
          title={t("finance.partnersDashboard.recentVendorsTitle")}
          icon={Truck}
          emptyLabel={t("finance.partnersDashboard.emptyVendors")}
          viewAllHref={Routes.finance.vendors}
          viewAllLabel={t("finance.partnersDashboard.viewAll")}
          rows={data.recentVendors.map((row) => ({
            key: row.id,
            href: Routes.finance.vendor(row.id),
            label: row.label,
            number: formatPartnerNumber("vendor", row.number),
            status: row.status,
            createdAt: row.createdAt,
          }))}
          statusLabel={statusLabel}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <PartnersTablePanel
          title={t("finance.partnersDashboard.recentContactsTitle")}
          icon={Contact}
          viewAllHref={Routes.finance.contacts}
          viewAllLabel={t("finance.partnersDashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("finance.partnersDashboard.colName")}
                </AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("finance.partnersDashboard.colPartyType")}
                </AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("finance.partnersDashboard.colLinkedParty")}
                </AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
                  {t("finance.partnersDashboard.colCreatedAt")}
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.recentContacts.length === 0 ? (
                <AppTableEmptyRow colSpan={4}>{t("financeContacts.none")}</AppTableEmptyRow>
              ) : (
                data.recentContacts.map((row) => (
                  <TableRow key={`${row.partyType}-${row.id}`}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.name}
                      </Link>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="text-muted-foreground">{partyTypeLabel(row.partyType)}</span>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate text-muted-foreground">{row.partyLabel}</span>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.createdAt ?? "—"}</AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </PartnersTablePanel>

        <PartnersTablePanel
          title={t("finance.partnersDashboard.missingPrimaryTitle")}
          icon={UserPlus}
          viewAllHref={Routes.finance.contacts}
          viewAllLabel={t("finance.partnersDashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("finance.partnersDashboard.colPartyType")}
                </AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("finance.partnersDashboard.colName")}
                </AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("finance.partnersDashboard.colNumber")}
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.missingPrimaryContact.length === 0 ? (
                <AppTableEmptyRow colSpan={3}>{t("finance.partnersDashboard.emptyMissingPrimary")}</AppTableEmptyRow>
              ) : (
                data.missingPrimaryContact.map((row) => (
                  <TableRow key={`${row.partyType}-${row.id}`}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="text-muted-foreground">{partyTypeLabel(row.partyType)}</span>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.label}
                      </Link>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>
                      {row.partyType === "customer" || row.partyType === "vendor"
                        ? formatPartnerNumber(row.partyType, row.number)
                        : (row.number ?? "—")}
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </PartnersTablePanel>
      </div>
    </div>
  );
}

function PartyTable({
  title,
  icon,
  emptyLabel,
  viewAllHref,
  viewAllLabel,
  rows,
  statusLabel,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  emptyLabel: string;
  viewAllHref: string;
  viewAllLabel: string;
  rows: {
    key: string;
    href: string;
    label: string;
    number: string | null;
    status: string;
    createdAt: string | null;
  }[];
  statusLabel: (status: string) => string;
}) {
  const t = useT();

  return (
    <PartnersTablePanel title={title} icon={icon} viewAllHref={viewAllHref} viewAllLabel={viewAllLabel}>
      <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
        <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
          <TableRow>
            <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("finance.partnersDashboard.colName")}</AppTableHead>
            <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("finance.partnersDashboard.colNumber")}</AppTableHead>
            <AppTableHead className={OVERVIEW_STATUS_COL_CLASS}>{t("finance.partnersDashboard.colStatus")}</AppTableHead>
            <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
              {t("finance.partnersDashboard.colCreatedAt")}
            </AppTableHead>
          </TableRow>
        </AppTableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <AppTableEmptyRow colSpan={4}>{emptyLabel}</AppTableEmptyRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.key}>
                <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                  <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {row.label}
                  </Link>
                </AppTableCell>
                <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.number ?? "—"}</AppTableCell>
                <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                  <Badge variant={entityStatusBadgeVariant(row.status)}>{statusLabel(row.status)}</Badge>
                </AppTableCell>
                <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.createdAt ?? "—"}</AppTableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </AppTable>
    </PartnersTablePanel>
  );
}

function PartnersKpiCard({
  label,
  value,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: "default" | "warning";
  href?: string;
}) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="ui-stat-card-label line-clamp-2">{label}</span>
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </div>
      <p
        className={cn(
          "ui-stat-card-value mt-2 text-xl leading-none",
          tone === "warning" && "text-[var(--status-warn-fg)]",
        )}
      >
        {value}
      </p>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cn(KPI_CARD_CLASS, "cursor-pointer no-underline")}>
        {content}
      </Link>
    );
  }

  return <div className={KPI_CARD_CLASS}>{content}</div>;
}

function PartnersTablePanel({
  title,
  icon: Icon,
  children,
  viewAllHref,
  viewAllLabel,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: ReactNode;
  viewAllHref?: string;
  viewAllLabel?: string;
}) {
  return (
    <section className={OVERVIEW_TABLE_PANEL_CLASS}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <h2 className="truncate text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
        </div>
        {viewAllHref && viewAllLabel ? (
          <Link href={viewAllHref} className={shellInlineLinkClasses("shrink-0 text-xs")}>
            {viewAllLabel}
          </Link>
        ) : null}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
