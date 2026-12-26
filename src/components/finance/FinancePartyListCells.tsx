import { Building2, Globe, Mail, Phone } from "lucide-react";
import { telHref, websiteHref } from "@/lib/finance/contact-links";
import { LIST_TABLE_PRIMARY_LINK_CLASS } from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

const iconLinkClass =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-[5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

function EmptyCell() {
  return <span className="text-muted-foreground">—</span>;
}

type IconLinkProps = {
  href: string;
  label: string;
  external?: boolean;
  children: React.ReactNode;
};

function ContactIconLink({ href, label, external, children }: IconLinkProps) {
  return (
    <a
      href={href}
      className={iconLinkClass}
      aria-label={label}
      title={label}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}

export function FinanceContactIconLinks({
  email,
  phone,
  website,
  className,
}: {
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  className?: string;
}) {
  const emailValue = email?.trim();
  const phoneValue = phone?.trim();
  const websiteValue = website?.trim();

  if (!emailValue && !phoneValue && !websiteValue) {
    return <EmptyCell />;
  }

  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      {emailValue ? (
        <ContactIconLink href={`mailto:${emailValue}`} label={emailValue}>
          <Mail className="size-4" aria-hidden />
        </ContactIconLink>
      ) : null}
      {phoneValue ? (
        <ContactIconLink href={telHref(phoneValue)} label={phoneValue}>
          <Phone className="size-4" aria-hidden />
        </ContactIconLink>
      ) : null}
      {websiteValue ? (
        <ContactIconLink href={websiteHref(websiteValue)} label={websiteValue} external>
          <Globe className="size-4" aria-hidden />
        </ContactIconLink>
      ) : null}
    </div>
  );
}

export function FinanceContactChannelsColumnHead({ label }: { label: string }) {
  return (
    <span
      className="inline-flex w-full items-center justify-center gap-1 text-muted-foreground"
      title={label}
      aria-label={label}
    >
      <Mail className="size-3.5 shrink-0" aria-hidden />
      <Phone className="size-3.5 shrink-0" aria-hidden />
      <Globe className="size-3.5 shrink-0" aria-hidden />
    </span>
  );
}

export function FinancePartyCentralColumnHead({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Building2 className="size-3.5 shrink-0" aria-hidden />
      {label}
    </span>
  );
}

export function FinancePartyPrimaryContactCell({
  name,
  role,
  email,
  phone,
  onNameClick,
}: {
  name: string | null | undefined;
  role: string | null | undefined;
  email: string | null | undefined;
  phone: string | null | undefined;
  onNameClick?: () => void;
}) {
  const displayName = name?.trim();
  if (!displayName) {
    return <EmptyCell />;
  }

  return (
    <div className="flex min-w-0 items-start gap-1">
      <div className="min-w-0 flex-1 text-sm">
        {onNameClick ? (
          <button
            type="button"
            className={LIST_TABLE_PRIMARY_LINK_CLASS}
            title={displayName}
            onClick={onNameClick}
          >
            {displayName}
          </button>
        ) : (
          <span className="font-medium">{displayName}</span>
        )}
        {role?.trim() ? <p className="text-xs text-muted-foreground">{role.trim()}</p> : null}
      </div>
      <FinanceContactIconLinks email={email} phone={phone} />
    </div>
  );
}
