"use client";

import { telHref, websiteHref } from "@/lib/finance/contact-links";
import { useMailCompose } from "@/components/mail/MailComposeProvider";
import { cn } from "@/lib/utils";

function EmptyCell() {
  return <span className="text-muted-foreground">—</span>;
}

export function FinanceContactEmailLink({
  email,
  className = "ui-link",
  entityType,
  entityId,
  subject,
}: {
  email: string | null | undefined;
  className?: string;
  /** Optionale Direkt-Zuordnung: die neue Mail wird nach dem Versand verknüpft. */
  entityType?: string;
  entityId?: string;
  subject?: string;
}) {
  const value = email?.trim();
  const compose = useMailCompose();
  if (!value) return <EmptyCell />;
  // Interner Compose-Dialog (vorbefüllt + Zuordnung); Fallback: mailto.
  if (compose) {
    return (
      <button
        type="button"
        className={cn(className, "text-left")}
        onClick={() =>
          compose.openCompose({
            to: [{ address: value }],
            subject,
            entityLink: entityType && entityId ? { entityType, entityId } : undefined,
          })
        }
      >
        {value}
      </button>
    );
  }
  return (
    <a href={`mailto:${value}`} className={className}>
      {value}
    </a>
  );
}

export function FinanceContactPhoneLink({
  phone,
  className = "ui-link",
}: {
  phone: string | null | undefined;
  className?: string;
}) {
  const value = phone?.trim();
  if (!value) return <EmptyCell />;
  return (
    <a href={telHref(value)} className={className}>
      {value}
    </a>
  );
}

export function FinanceContactWebsiteLink({
  website,
  className = "ui-link",
}: {
  website: string | null | undefined;
  className?: string;
}) {
  const value = website?.trim();
  if (!value) return <EmptyCell />;
  return (
    <a href={websiteHref(value)} target="_blank" rel="noopener noreferrer" className={className}>
      {value}
    </a>
  );
}
