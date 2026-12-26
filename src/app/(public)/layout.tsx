import { I18nProvider } from "@/i18n/I18nProvider";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { BrandWordmark } from "@/components/brand/BrandLogo";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getServerTranslator();

  return (
    <I18nProvider locale={locale}>
      <div className="flex min-h-screen flex-col bg-[var(--shell-card-bg)] text-[var(--shell-text-primary)]">
        <header className="border-b border-[var(--shell-border-subtle)] px-4 py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between">
            <Link
              href="/auth/login"
              className="flex items-center gap-2"
              aria-label="Simplave – zur Anmeldung"
            >
              <BrandWordmark height={32} priority tone="auto" />
              <span className="sr-only">Simplave</span>
            </Link>
            <Link
              href="/auth/login"
              className="rounded px-3 py-1.5 text-sm text-[var(--shell-text-secondary)] hover:bg-[var(--shell-nav-hover-bg)]"
            >
              Anmelden
            </Link>
          </div>
        </header>
        <main className="flex-1 px-4 py-8">{children}</main>
      </div>
    </I18nProvider>
  );
}
