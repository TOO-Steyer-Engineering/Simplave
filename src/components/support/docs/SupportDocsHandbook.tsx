"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { SupportDocsMarkdown } from "@/components/support/docs/SupportDocsMarkdown";
import { DocArticlePanel } from "@/components/support/docs/DocArticlePanel";
import {
  splitReadmeHeading,
  useSupportDocContent,
} from "@/hooks/use-support-doc-content";
import {
  articleDocPath,
  README_DOC_PATH,
  slugFromDocPath,
  supportDocSlugFromPathname,
} from "@/lib/docs/support-docs-paths";
import type { SupportDocTree } from "@/lib/docs/support-docs-server";
import { DOCS_INDEX } from "@/content/docs";
import { Routes } from "@/lib/routes";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function SupportDocsHandbook() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const slugFromUrl = supportDocSlugFromPathname(pathname);
  const isMobile = useIsMobile();

  const [tree, setTree] = useState<SupportDocTree | null>(null);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeDocPath, setActiveDocPath] = useState<string | null>(
    slugFromUrl ? articleDocPath(slugFromUrl) : null,
  );
  const [docBackStack, setDocBackStack] = useState<string[]>([]);

  const { bodyRef, content, loading, error, scrollToAnchor } = useSupportDocContent(
    README_DOC_PATH,
    locale,
  );

  const { title: readmeTitle, body: readmeBody } = useMemo(
    () => splitReadmeHeading(content),
    [content],
  );

  const availablePaths = useMemo(
    () => (tree?.paths ? new Set(tree.paths) : undefined),
    [tree],
  );

  const articleTitle = useCallback(
    (slug: string) => {
      const entry = DOCS_INDEX.find((e) => e.slug === slug);
      return entry ? t(entry.title_i18n_key) : slug;
    },
    [t],
  );

  const allEntries = useMemo(() => {
    if (!tree) return [];
    const entries: { path: string; label: string; slug: string }[] = [];
    for (const folder of tree.folders) {
      for (const entry of folder.entries) {
        entries.push({
          path: entry.path,
          slug: entry.slug,
          label: articleTitle(entry.slug),
        });
      }
    }
    return entries;
  }, [tree, articleTitle]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return allEntries.filter(
      (e) =>
        e.label.toLowerCase().includes(q) ||
        e.slug.includes(q) ||
        e.path.toLowerCase().includes(q),
    );
  }, [allEntries, search]);

  useEffect(() => {
    void fetch(`/api/support/docs?locale=${encodeURIComponent(locale)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setTree(data as SupportDocTree);
      })
      .catch(() => {});
  }, [locale]);

  const openDoc = useCallback(
    (docPath: string) => {
      const pathOnly = docPath.split("#")[0];
      const slug = slugFromDocPath(pathOnly);

      setActiveDocPath((prev) => {
        const prevPath = prev?.split("#")[0];
        if (prevPath && prevPath !== pathOnly) {
          setDocBackStack((stack) => [...stack, prevPath]);
        }
        return docPath;
      });
      setSearch("");
      setSearchOpen(false);

      if (slug) {
        router.push(Routes.support.doc(slug), { scroll: false });
      }
    },
    [router],
  );

  const goBackDoc = useCallback(() => {
    setDocBackStack((stack) => {
      if (stack.length === 0) {
        setActiveDocPath(null);
        router.push(Routes.support.docs, { scroll: false });
        return stack;
      }
      const previous = stack[stack.length - 1]!;
      setActiveDocPath(previous);
      const slug = slugFromDocPath(previous);
      if (slug) router.push(Routes.support.doc(slug), { scroll: false });
      return stack.slice(0, -1);
    });
  }, [router]);

  const closeDoc = useCallback(() => {
    setActiveDocPath(null);
    setDocBackStack([]);
    router.push(Routes.support.docs, { scroll: false });
  }, [router]);

  const handleReadmeNavigate = useCallback(
    (target: string) => {
      const pathOnly = target.split("#")[0];
      if (pathOnly === README_DOC_PATH) {
        const hash = target.includes("#") ? target.slice(target.indexOf("#")) : "";
        scrollToAnchor(hash);
        if (hash && bodyRef.current) {
          requestAnimationFrame(() => {
            const el = bodyRef.current?.querySelector(
              `#${CSS.escape(decodeURIComponent(hash.replace("#", "")))}`,
            );
            el?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        }
        return;
      }
      openDoc(target);
    },
    [openDoc, scrollToAnchor, bodyRef],
  );

  useEffect(() => {
    if (!slugFromUrl) {
      setActiveDocPath(null);
      setDocBackStack([]);
      return;
    }
    setActiveDocPath((prev) => {
      const prevSlug = prev ? slugFromDocPath(prev.split("#")[0]) : null;
      if (prevSlug === slugFromUrl) return prev;
      return articleDocPath(slugFromUrl);
    });
  }, [slugFromUrl]);

  const searchField = (
    <div className="relative w-full shrink-0 sm:max-w-md">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setSearchOpen(true);
        }}
        onFocus={() => setSearchOpen(true)}
        onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
        placeholder={t("support.docs.search.placeholder")}
        className="pl-9"
      />
      {searchOpen && search.trim() && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-app-bg)] shadow-lg sm:max-w-md">
          {searchResults.length === 0 ? (
            <p className="px-3 py-2 text-sm text-muted-foreground">
              {t("support.docs.search.no_results")}
            </p>
          ) : (
            searchResults.slice(0, 12).map((entry) => (
              <button
                key={entry.path}
                type="button"
                className="w-full border-b border-[var(--shell-border)] px-3 py-2 text-left text-sm last:border-b-0 hover:bg-[var(--shell-muted-bg)]"
                onMouseDown={() => openDoc(entry.path)}
              >
                <span className="block truncate font-medium">{entry.label}</span>
                <span className="block truncate text-xs text-muted-foreground">{entry.slug}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );

  const showSplit = Boolean(activeDocPath) && !isMobile;

  return (
    <div className="ui-section flex min-h-0 flex-1 flex-col overflow-hidden !p-0">
      <div
        className={`flex min-h-0 flex-1 overflow-hidden ${
          showSplit ? "grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]" : ""
        }`}
      >
        <div
          className={`flex min-h-0 min-w-0 flex-col overflow-hidden ${
            showSplit ? "border-r border-[var(--shell-border-subtle)]" : "flex-1"
          }`}
        >
          <div
            ref={bodyRef}
            className="min-h-0 flex-1 overflow-y-auto"
          >
            {loading ? (
              <div className="flex items-center gap-2 px-6 py-8 text-sm text-muted-foreground md:px-8">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("support.docs.viewer.loading")}
              </div>
            ) : error ? (
              <div className="m-6 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3 text-sm text-[var(--status-warn-fg)] md:m-8">
                {t("support.docs.viewer.load_error")}
              </div>
            ) : (
              <>
                <header className="mb-6 space-y-4 border-b border-[var(--shell-border-subtle)] px-4 pb-5 pt-5 sm:px-6 md:px-8">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("support.docs.title")}
                  </p>
                  {readmeTitle && (
                    <p className="text-2xl font-bold tracking-tight text-[var(--shell-text-primary)]">
                      {readmeTitle}
                    </p>
                  )}
                  {searchField}
                </header>
                <div className="px-4 pb-6 sm:px-6 md:px-8">
                <SupportDocsMarkdown
                    content={readmeBody}
                    currentDoc={README_DOC_PATH}
                    onOpenDoc={handleReadmeNavigate}
                    onAnchor={(hash) => {
                      scrollToAnchor(hash);
                      if (bodyRef.current && hash) {
                        const id = hash.replace("#", "");
                        const el = bodyRef.current.querySelector(`#${CSS.escape(id)}`);
                        el?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    }}
                    activeDocLink={activeDocPath}
                    availablePaths={availablePaths}
                    articleTitle={articleTitle}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {showSplit && activeDocPath && (
          <DocArticlePanel
            docPath={activeDocPath}
            locale={locale}
            onClose={closeDoc}
            onBack={goBackDoc}
            backLabel={t("support.docs.viewer.back")}
            closeLabel={t("support.docs.viewer.close")}
            copyLinkLabel={t("support.docs.viewer.copy_link")}
            copiedLabel={t("support.docs.viewer.copied")}
            loadingLabel={t("support.docs.viewer.loading")}
            errorLabel={t("support.docs.viewer.doc_error")}
            onOpenDoc={openDoc}
            availablePaths={availablePaths}
            articleTitle={articleTitle}
            className="min-h-0"
          />
        )}
      </div>

      {isMobile && (
        <Dialog open={activeDocPath !== null} onOpenChange={(open) => !open && closeDoc()}>
          <DialogContent
            className="flex max-h-[92dvh] w-[calc(100%-0.75rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
            showCloseButton={false}
            showFullscreenButton={false}
          >
            <DialogHeader className="sr-only">
              <DialogTitle>{t("support.docs.title")}</DialogTitle>
            </DialogHeader>
            {activeDocPath && (
              <DocArticlePanel
                docPath={activeDocPath}
                locale={locale}
                onClose={closeDoc}
                onBack={goBackDoc}
                backLabel={t("support.docs.viewer.back")}
                closeLabel={t("support.docs.viewer.close")}
                copyLinkLabel={t("support.docs.viewer.copy_link")}
                copiedLabel={t("support.docs.viewer.copied")}
                loadingLabel={t("support.docs.viewer.loading")}
                errorLabel={t("support.docs.viewer.doc_error")}
                onOpenDoc={openDoc}
                availablePaths={availablePaths}
                articleTitle={articleTitle}
                className="max-h-[90vh] border-0"
              />
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
