"use client";
import { Button } from "@/components/ui/button";

import { useState } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { searchSupportRegistry } from "@/lib/support-search-registry";
import { searchDocsIndex } from "@/content/docs";
import type { SupportSearchAnswer } from "@/lib/support-search-registry";

export function SupportOverviewClient() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [registryResults, setRegistryResults] = useState<SupportSearchAnswer[] | null>(null);
  const [docsResults, setDocsResults] = useState<ReturnType<typeof searchDocsIndex>>([]);
  const [searched, setSearched] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      setRegistryResults(searchSupportRegistry(trimmed));
      setDocsResults(searchDocsIndex(trimmed));
      setSearched(true);
    } else {
      setRegistryResults(null);
      setDocsResults([]);
      setSearched(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("support.overview.search.placeholder")}
          className="flex-1 rounded-lg border border-input px-4 py-2 text-[var(--shell-text-primary)] placeholder:text-[var(--shell-text-muted)] focus:border-[var(--theme-brand-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--theme-focus-ring)]"
        />
        <Button variant="default" size="sm" className="-lg" type="submit">
          {t("common.search")}
        </Button>
      </form>

      {searched && (
        <div className="space-y-6">
          {registryResults && registryResults.length > 0 ? (
            <div className="space-y-4">
              {registryResults.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border bg-white p-4 shadow-sm"
                >
                  {r.title_i18n_key && (
                    <h3 className="mb-2 font-semibold text-[var(--shell-text-primary)]">
                      {t(r.title_i18n_key)}
                    </h3>
                  )}
                  <p className="mb-3 text-sm text-[var(--shell-text-secondary)]">{t(r.shortAnswerKey)}</p>
                  <ul className="mb-3 list-inside list-decimal text-sm text-[var(--shell-text-secondary)]">
                    {r.pathStepsKeys.map((key, i) => (
                      <li key={i}>{t(key)}</li>
                    ))}
                  </ul>
                  {r.notesKeys && r.notesKeys.length > 0 && (
                    <p className="mb-3 text-xs text-[var(--shell-text-muted)]">
                      {r.notesKeys.map((key) => t(key)).join(" ")}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={r.deep_link}
                      className="text-sm font-medium ui-link"
                    >
                      {r.deep_link}
                    </Link>
                    <span className="text-xs text-[var(--shell-text-muted)]">
                      {t("support.helper.answer.sources.title")}:{" "}
                      {r.sources.map((s) => s.value).join(", ")}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="mt-3 text-sm ui-link"
                    onClick={() => {
                      const qs = new URLSearchParams({
                        create: "1",
                        q: query,
                        matchedItemId: r.id,
                      });
                      window.location.href = `/support/tickets?${qs.toString()}`;
                    }}
                  >
                    {t("support.helper.answer.cta.create_ticket")}
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {docsResults.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium text-[var(--shell-text-secondary)]">
                {t("support.search.docs_results_header")}
              </h3>
              <div className="space-y-2">
                {docsResults.slice(0, 5).map((d) => (
                  <Link
                    key={d.slug}
                    href={d.route}
                    className="block rounded-lg border bg-white p-3 hover:bg-[var(--shell-nav-hover-bg)]"
                  >
                    <span className="font-medium text-[var(--shell-text-primary)]">
                      {t(d.title_i18n_key)}
                    </span>
                    <span className="ml-2 text-xs text-[var(--shell-text-muted)]">
                      {t(`support.docs.category.${d.category}`)}
                    </span>
                    <span className="block text-sm text-company-primary">{d.route}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {(!registryResults || registryResults.length === 0) && docsResults.length === 0 && (
            <div className="rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-4 text-[var(--status-warn-fg)]">
              <p className="mb-3">{t("support.overview.search.no_results")}</p>
              <button
                type="button"
                className="inline-block rounded-lg bg-[var(--status-warn-bg)] px-4 py-2 text-sm font-medium text-[var(--status-warn-fg)] hover:bg-[var(--status-warn)]"
                onClick={() => {
                  const qs = new URLSearchParams({ create: "1", q: query });
                  window.location.href = `/support/tickets?${qs.toString()}`;
                }}
              >
                {t("support.helper.answer.cta.create_ticket")}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href="/support/docs"
          className="block rounded-xl border bg-white p-4 hover:bg-[var(--shell-nav-hover-bg)]"
        >
          <div className="font-medium">{t("support.docs.title")}</div>
        </Link>
        <Link
          href="/support/tickets"
          className="block rounded-xl border bg-white p-4 hover:bg-[var(--shell-nav-hover-bg)]"
        >
          <div className="font-medium">{t("support.tickets.title")}</div>
        </Link>
      </div>
    </div>
  );
}
