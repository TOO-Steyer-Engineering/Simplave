import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button-classes";

type Props = {
  title: string;
  hint: string;
  linkLabel: string;
  href: string;
};

/** Hinweis über dem Kalender, wenn noch kein Projekt existiert. */
export function PlanningNoProjectBanner({ title, hint, linkLabel, href }: Props) {
  return (
    <Alert
      role="status"
      className="shrink-0 border-[var(--status-warn-border)]/80 bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)]"
    >
      <FolderKanban aria-hidden />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{hint}</AlertDescription>
      <AlertAction>
        <Link
          href={href}
          className={buttonClasses({ variant: "default", className: "h-[44px] min-h-[44px] min-w-[44px]" })}
        >
          {linkLabel}
        </Link>
      </AlertAction>
    </Alert>
  );
}
