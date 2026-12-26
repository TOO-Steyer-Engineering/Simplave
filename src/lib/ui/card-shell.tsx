import * as React from "react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** ERP-Listen-Kachel: shadcn Card mit ui-card-kompatibler Hülle (Migration von `.ui-card`). */
export function CardShell({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Card>) {
  return (
    <Card className={cn("ui-card w-full min-w-0 overflow-hidden", className)} {...props}>
      {children}
    </Card>
  );
}
