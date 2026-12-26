import { cn } from "@/lib/utils";

type IconProps = { className?: string };

export type MailConnectOptionIcon =
  | "microsoft"
  | "google"
  | "exchange"
  | "gmail"
  | "outlook"
  | "yahoo"
  | "icloud"
  | "smtp";

export function MicrosoftIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden="true">
      <rect x="1" y="1" width="10" height="10" fill="#F25022" />
      <rect x="13" y="1" width="10" height="10" fill="#7FBA00" />
      <rect x="1" y="13" width="10" height="10" fill="#00A4EF" />
      <rect x="13" y="13" width="10" height="10" fill="#FFB900" />
    </svg>
  );
}

export function GoogleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function ExchangeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden="true">
      <rect width="24" height="24" rx="4" fill="#0078D4" />
      <path
        fill="#fff"
        d="M6 7h8.5a2.5 2.5 0 0 1 0 5H8v5H6V7zm2 2v1h6.5a.5.5 0 0 0 0-1H8zm10 1.5 3 1.5-3 1.5v-3z"
      />
    </svg>
  );
}

export function GmailIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden="true">
      <path fill="#EA4335" d="M4 6.5 12 12l8-5.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6.5z" />
      <path fill="#FBBC05" d="M4 6.5 12 12V4H6a2 2 0 0 0-2 2.5z" />
      <path fill="#34A853" d="M20 6.5 12 12V4h6a2 2 0 0 1 2 2.5z" />
      <path fill="#4285F4" d="M4 18V8.5L12 14l8-5.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
    </svg>
  );
}

export function OutlookIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden="true">
      <rect width="24" height="24" rx="4" fill="#0078D4" />
      <path
        fill="#fff"
        d="M5 7h9a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H5V7zm2 2v6h7a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1H7zm11-1h2v8h-2V8z"
      />
    </svg>
  );
}

export function YahooIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden="true">
      <rect width="24" height="24" rx="4" fill="#6001D2" />
      <path
        fill="#fff"
        d="M8 6h2.5l2 5.5L15 6h2.5l-3.5 7.5V18h-2v-4.5L8 6z"
      />
    </svg>
  );
}

export function IcloudIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden="true">
      <rect width="24" height="24" rx="4" fill="#3693F3" />
      <path
        fill="#fff"
        d="M16.5 10.5a3.5 3.5 0 0 0-6.8-1.1A2.8 2.8 0 1 0 7 14.5h9a2.5 2.5 0 0 0 0.5-4z"
      />
    </svg>
  );
}

export function SmtpIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden="true">
      <rect width="24" height="24" rx="4" fill="#64748b" />
      <path
        fill="#fff"
        d="M4 8h16v8H4V8zm2 2 6 3.5L18 10H6z"
      />
    </svg>
  );
}

export function MailProviderIcon({
  icon,
  className,
}: {
  icon: MailConnectOptionIcon;
  className?: string;
}) {
  switch (icon) {
    case "microsoft":
      return <MicrosoftIcon className={className} />;
    case "google":
      return <GoogleIcon className={className} />;
    case "exchange":
      return <ExchangeIcon className={className} />;
    case "gmail":
      return <GmailIcon className={className} />;
    case "outlook":
      return <OutlookIcon className={className} />;
    case "yahoo":
      return <YahooIcon className={className} />;
    case "icloud":
      return <IcloudIcon className={className} />;
    case "smtp":
      return <SmtpIcon className={className} />;
  }
}
