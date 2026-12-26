import Link from "next/link";
import { getServerTranslator } from "@/i18n/server";
import type { DashboardActionItem } from "@/lib/dashboard/dashboard-action-items";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";

export async function DashboardActionStrip({ items }: { items: DashboardActionItem[] }) {
  const { t } = await getServerTranslator();

  return (
    <section className="ui-section p-4" aria-labelledby="dashboard-action-strip-title">
      <h2 id="dashboard-action-strip-title" className="text-sm font-semibold text-[var(--shell-text-primary)]">
        {t("dashboard.overview.action.title")}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--shell-text-secondary)]">{t("dashboard.overview.action.empty")}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-5 sm:gap-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <Link href={item.href} className={shellInlineLinkClasses("text-sm")}>
                <span className="font-semibold tabular-nums">{item.count}</span>{" "}
                {t(item.labelKey)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
