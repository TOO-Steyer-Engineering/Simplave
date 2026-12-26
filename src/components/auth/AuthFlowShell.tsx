import type { ReactNode } from "react";

import { BrandWordmark } from "@/components/brand/BrandLogo";
import { cn } from "@/lib/utils";

import { AUTH_FLOW_CARD_CLASS } from "./auth-flow-styles";

type AuthFlowShellProps = {
  children: ReactNode;
  className?: string;
  cardClassName?: string;
  /** Login setzt hier die Figma-Sequenz. Sonst die statische Wortmarke. */
  logo?: ReactNode;
};

export function AuthFlowShell({ children, className, cardClassName, logo }: AuthFlowShellProps) {
  return (
    <main
      className={cn(
        "auth-safe-frame mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-center",
        className,
      )}
    >
      <div className="mb-6 flex justify-center">
        {logo ?? <BrandWordmark height={56} priority tone="light" decorative />}
      </div>
      <div className={cn(AUTH_FLOW_CARD_CLASS, cardClassName)}>{children}</div>
    </main>
  );
}
