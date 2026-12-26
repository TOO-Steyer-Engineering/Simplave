import Link from "next/link";
import { getServerTranslator } from "@/i18n/server";
import { hasAddonAccess } from "@/lib/plus/requireAddonAccess";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";

export default async function TemplatesHubPage() {
  const { t } = await getServerTranslator();
  const templatesPlusEnabled = await hasAddonAccess("templates_plus");
  return (
    <TreePageMain>
      <TreePageHeader title={t("templates.title")} />
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <div className="grid gap-4 md:grid-cols-2">
          <Link
            href="/settings/templates/library"
            className="block ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] dark:bg-gray-900"
          >
            <div className="font-medium">{t("templates.library.title")}</div>
          </Link>
          <Link
            href="/settings/templates/variables"
            className="block ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] dark:bg-gray-900"
          >
            <div className="font-medium">{t("templates.variables.title")}</div>
          </Link>
          {templatesPlusEnabled && (
            <>
              <Link
                href="/settings/templates/rendering"
                className="block ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] dark:bg-gray-900"
              >
                <div className="font-medium">{t("templates.rendering.title")}</div>
              </Link>
              <Link
                href="/settings/templates/print-check"
                className="block ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] dark:bg-gray-900"
              >
                <div className="font-medium">{t("templates.printcheck.title")}</div>
              </Link>
            </>
          )}
        </div>
      </TreePageSection>
    </TreePageMain>
  );
}
