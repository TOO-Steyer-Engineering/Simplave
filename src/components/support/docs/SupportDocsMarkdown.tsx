"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ExternalLink } from "lucide-react";
import { isInternalDocHref, slugFromDocPath } from "@/lib/docs/support-docs-paths";

type SupportDocsMarkdownProps = {
  content: string;
  currentDoc: string;
  onOpenDoc: (docPath: string) => void;
  onAnchor?: (hash: string) => void;
  activeDocLink?: string | null;
  availablePaths?: ReadonlySet<string>;
  articleTitle?: (slug: string) => string;
};

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-äöüß]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function normalizeDocHref(href: string, currentDoc: string): string {
  if (href.startsWith("articles/") || href === "README.md") return href.split("#")[0];
  if (href.endsWith(".md") && !href.includes("/")) {
    const dir = currentDoc.includes("/") ? currentDoc.replace(/\/[^/]+$/, "") : "articles";
    return `${dir}/${href}`.split("#")[0];
  }
  return href.split("#")[0];
}

function openDocHref(
  href: string,
  currentDoc: string,
  onOpenDoc: (docPath: string) => void,
  onAnchor?: (hash: string) => void,
) {
  const hashIdx = href.indexOf("#");
  const pathOnly = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
  const hash = hashIdx >= 0 ? href.slice(hashIdx) : "";
  if (pathOnly === currentDoc && hash && onAnchor) {
    onAnchor(hash);
    return;
  }
  onOpenDoc(href);
}

type SupportDocsTableRowProps = {
  children?: React.ReactNode;
  currentDoc: string;
  activeDocLink?: string | null;
  onOpenDoc: (docPath: string) => void;
  onAnchor?: (hash: string) => void;
};

function SupportDocsTableRow({
  children,
  currentDoc,
  activeDocLink = null,
  onOpenDoc,
  onAnchor,
}: SupportDocsTableRowProps) {
  const rowRef = useRef<HTMLTableRowElement>(null);
  const [docHref, setDocHref] = useState<string | null>(null);

  useEffect(() => {
    const href = rowRef.current
      ?.querySelector<HTMLElement>("[data-doc-href]")
      ?.getAttribute("data-doc-href");
    setDocHref(href ?? null);
  }, [children]);

  const isActive =
    !!docHref && (activeDocLink?.split("#")[0] === docHref.split("#")[0] || activeDocLink === docHref);

  const openRowDoc = () => {
    if (!docHref) return;
    openDocHref(docHref, currentDoc, onOpenDoc, onAnchor);
  };

  return (
    <tr
      ref={rowRef}
      className={docHref ? `support-docs-table-row--link${isActive ? " support-docs-table-row--active" : ""}` : undefined}
      onClick={docHref ? () => openRowDoc() : undefined}
      onKeyDown={
        docHref
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openRowDoc();
              }
            }
          : undefined
      }
      tabIndex={docHref ? 0 : undefined}
      role={docHref ? "link" : undefined}
    >
      {children}
    </tr>
  );
}

export function SupportDocsMarkdown({
  content,
  currentDoc,
  onOpenDoc,
  onAnchor,
  activeDocLink = null,
  availablePaths,
  articleTitle,
}: SupportDocsMarkdownProps) {
  const linkCtx = useMemo(
    () => ({ currentDoc, activeDocLink, availablePaths, onOpenDoc, onAnchor, articleTitle }),
    [currentDoc, activeDocLink, availablePaths, onOpenDoc, onAnchor, articleTitle],
  );

  const components = useMemo(
    () => ({
      a: ({
        href,
        children,
      }: {
        href?: string;
        children?: React.ReactNode;
      }) => {
        if (!href) return <span>{children}</span>;

        if (href.startsWith("http://") || href.startsWith("https://")) {
          return (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--company-primary)] hover:underline"
            >
              {children}
              <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
            </a>
          );
        }

        if (href.startsWith("/")) {
          return (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--company-primary)] hover:underline"
            >
              {children}
              <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
            </a>
          );
        }

        if (href.startsWith("#")) {
          return (
            <button
              type="button"
              data-doc-href={`${linkCtx.currentDoc}${href}`}
              onClick={(e) => {
                e.stopPropagation();
                linkCtx.onAnchor?.(href);
              }}
              className="text-left font-medium text-[var(--company-primary)] hover:underline"
            >
              {children}
            </button>
          );
        }

        if (isInternalDocHref(href)) {
          const hashIdx = href.indexOf("#");
          const hash = hashIdx >= 0 ? href.slice(hashIdx) : "";
          const pathOnly = normalizeDocHref(href, linkCtx.currentDoc);
          const available =
            !linkCtx.availablePaths || linkCtx.availablePaths.has(pathOnly);
          const slug = slugFromDocPath(pathOnly);
          const isActive =
            linkCtx.activeDocLink?.split("#")[0] === pathOnly ||
            linkCtx.activeDocLink === pathOnly;

          if (!available) {
            return <span className="text-muted-foreground">{children}</span>;
          }

          const docHref = pathOnly + hash;

          return (
            <button
              type="button"
              data-doc-href={docHref}
              onClick={(e) => {
                e.stopPropagation();
                openDocHref(docHref, linkCtx.currentDoc, linkCtx.onOpenDoc, linkCtx.onAnchor);
              }}
              className={`text-left font-medium hover:underline ${
                isActive
                  ? "text-[var(--company-primary)]"
                  : "text-[var(--company-primary)]/90"
              }`}
              title={slug && linkCtx.articleTitle ? linkCtx.articleTitle(slug) : pathOnly}
            >
              {children}
            </button>
          );
        }

        return (
          <a href={href} className="text-[var(--company-primary)] hover:underline">
            {children}
          </a>
        );
      },
      h1: ({ children }: { children?: React.ReactNode }) => {
        const id = slugifyHeading(String(children ?? ""));
        return (
          <h1 id={id} className="mb-4 mt-0 text-2xl font-bold tracking-tight">
            {children}
          </h1>
        );
      },
      h2: ({ children }: { children?: React.ReactNode }) => {
        const id = slugifyHeading(String(children ?? ""));
        return (
          <h2
            id={id}
            className="mb-3 mt-8 border-b border-[var(--shell-border)] pb-2 text-lg font-semibold first:mt-0"
          >
            {children}
          </h2>
        );
      },
      h3: ({ children }: { children?: React.ReactNode }) => {
        const id = slugifyHeading(String(children ?? ""));
        return (
          <h3 id={id} className="mb-2 mt-5 text-base font-semibold">
            {children}
          </h3>
        );
      },
      p: ({ children }: { children?: React.ReactNode }) => (
        <p className="mb-3 leading-relaxed text-[var(--shell-text-primary)]">{children}</p>
      ),
      ul: ({ children }: { children?: React.ReactNode }) => (
        <ul className="mb-4 list-disc space-y-1 pl-5 leading-relaxed">{children}</ul>
      ),
      ol: ({ children }: { children?: React.ReactNode }) => (
        <ol className="mb-4 list-decimal space-y-1 pl-5 leading-relaxed">{children}</ol>
      ),
      li: ({ children }: { children?: React.ReactNode }) => (
        <li className="text-[var(--shell-text-primary)]">{children}</li>
      ),
      code: ({
        inline,
        children,
      }: {
        inline?: boolean;
        children?: React.ReactNode;
      }) =>
        inline ? (
          <code className="rounded bg-[var(--shell-muted-bg)] px-1.5 py-0.5 font-mono text-[0.85em]">
            {children}
          </code>
        ) : (
          <code>{children}</code>
        ),
      pre: ({ children }: { children?: React.ReactNode }) => (
        <pre className="mb-4 overflow-x-auto rounded-lg border border-[var(--shell-border)] bg-[var(--shell-muted-bg)] p-4 text-sm">
          {children}
        </pre>
      ),
      blockquote: ({ children }: { children?: React.ReactNode }) => (
        <blockquote className="mb-4 border-l-4 border-[var(--company-primary)]/40 pl-4 italic text-muted-foreground">
          {children}
        </blockquote>
      ),
      table: ({ children }: { children?: React.ReactNode }) => (
        <div className="support-docs-table-wrap">
          <table className="support-docs-table">{children}</table>
        </div>
      ),
      thead: ({ children }: { children?: React.ReactNode }) => <thead>{children}</thead>,
      tbody: ({ children }: { children?: React.ReactNode }) => <tbody>{children}</tbody>,
      tr: ({ children }: { children?: React.ReactNode }) => (
        <SupportDocsTableRow
          currentDoc={linkCtx.currentDoc}
          activeDocLink={linkCtx.activeDocLink}
          onOpenDoc={linkCtx.onOpenDoc}
          onAnchor={linkCtx.onAnchor}
        >
          {children}
        </SupportDocsTableRow>
      ),
      th: ({ children }: { children?: React.ReactNode }) => (
        <th>{children}</th>
      ),
      td: ({ children }: { children?: React.ReactNode }) => (
        <td>{children}</td>
      ),
      hr: () => <hr className="my-6 border-[var(--shell-border)]" />,
    }),
    [linkCtx],
  );

  return (
    <article className="support-docs-markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components as never}>
        {content}
      </ReactMarkdown>
    </article>
  );
}
