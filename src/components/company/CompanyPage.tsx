"use client";

import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { PageShellHeader } from "@/components/shell/PageShellHeader";
import { ShellPageHintButton } from "@/components/shell/ShellPageHintButton";
import { formDialogControlClass, formDialogFieldStackClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";

/** Einheitlicher Seiten-Wrapper (Referenz: /company/profile) */
export function CompanyPageMain({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("flex flex-col gap-4", className)}>{children}</div>;
}

export type CompanyPageHint = {
  title: string;
  body: string;
};

/** Seitenkopf – gleiche Typografie wie Unternehmensprofil */
export function CompanyPageHeader({
  title,
  /** @deprecated Kontext steht in Sidebar-Hover oder Shell-Header-Infobox */
  description: _description,
  hint,
  actions,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  hint?: CompanyPageHint;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const trailing =
    hint || actions ? (
      <div className="flex shrink-0 items-center gap-2">
        {hint ? <ShellPageHintButton title={hint.title} body={hint.body} /> : null}
        {actions}
      </div>
    ) : undefined;

  return (
    <>
      <PageShellHeader title={title} trailing={trailing} />
      {children}
    </>
  );
}

export type CompanySectionVariant = "default" | "muted" | "accent";

const sectionShell: Record<CompanySectionVariant, string> = {
  default: "ui-section border-[color:var(--shell-border-subtle)]",
  muted: "ui-section-muted border-[color:var(--shell-border-subtle)]",
  accent: "ui-section ui-section-accent border-[color:var(--shell-border-subtle)]",
};

/**
 * Inhaltsblock – rounded-xl, einheitliche Kante und Padding wie Profil.
 * `title` / `description` entsprechen h2 + Einleitungstext im Profilformular.
 */
export function CompanySection({
  title,
  description,
  children,
  variant = "default",
  className = "",
  contentClassName = "",
}: {
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  variant?: CompanySectionVariant;
  className?: string;
  /** Abstand unter Titel/Einleitung (Standard mt-4 wie Profil-Grids) */
  contentClassName?: string;
}) {
  const hasIntro = Boolean(title || description);
  return (
    <section className={`${sectionShell[variant]} ${className}`.trim()}>
      {title ? (
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
      ) : null}
      {description ? <div className="mt-1 text-sm text-muted-foreground">{description}</div> : null}
      <div className={`${hasIntro ? "mt-4" : ""} ${contentClassName}`.trim()}>{children}</div>
    </section>
  );
}

/** Hinweis-/Verweis-Panel (ersetzt lokale blue/brand Boxen) */
export function CompanyHint({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`ui-theme-hint-panel ${className}`.trim()}>{children}</div>;
}

/** @deprecated Prefer shadcn `Input` with `formDialogControlClass`. */
export const companyFieldClass = formDialogControlClass;
export const companyLabelClass = "text-sm font-medium";
export const companyLabelSmClass = "text-xs font-medium";

/** Label + Steuerelement – einheitlich mit Form-Dialogen (shadcn Label + Stack). */
export function CompanyFormField({
  label,
  htmlFor,
  children,
  className = "",
  span = 1,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
  /** 2 = volle Breite ab md */
  span?: 1 | 2;
}) {
  const spanClass = span === 2 ? "md:col-span-2" : "";
  return (
    <div className={cn(formDialogFieldStackClass, spanClass, className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
