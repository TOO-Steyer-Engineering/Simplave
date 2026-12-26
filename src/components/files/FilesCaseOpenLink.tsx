import Link from "next/link";

import { getServerTranslator } from "@/i18n/server";

export async function FilesCaseOpenLink({ href }: { href: string | null }) {
  if (href === null) return null;
  const { t } = await getServerTranslator();
  return (
    <Link href={href} className="ui-link text-sm whitespace-nowrap">
      {t("files.openInFiles")}
    </Link>
  );
}
