import Link from "next/link";
import {
  OVERVIEW_KPI_CARD_CLASS,
  OVERVIEW_KPI_COUNT_CLASS,
  OVERVIEW_KPI_LABEL_CLASS,
  OVERVIEW_KPI_VALUE_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  value: string;
  countLabel: string;
  href?: string;
  valueClassName?: string;
};

/**
 * Einheitliche KPI-Kachel: Label (2 Zeilen), Betrag, Positionszeile — gleiche Höhe im Grid.
 */
export function OverviewKpiStatCard({ label, value, countLabel, href, valueClassName }: Props) {
  const content = (
    <>
      <span className={OVERVIEW_KPI_LABEL_CLASS}>{label}</span>
      <p className={cn(OVERVIEW_KPI_VALUE_CLASS, valueClassName)}>{value}</p>
      <p className={OVERVIEW_KPI_COUNT_CLASS}>{countLabel}</p>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cn(OVERVIEW_KPI_CARD_CLASS, "no-underline")}>
        {content}
      </Link>
    );
  }

  return <div className={OVERVIEW_KPI_CARD_CLASS}>{content}</div>;
}
