import * as React from "react"

import { formControlTypographyClass } from "@/lib/ui/form-control-typography"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        `h-8 min-h-8 w-full min-w-0 shrink-0 box-border appearance-none rounded-[5px] border border-input !border-[color:var(--input)] bg-white py-0 pl-2.5 pr-2.5 ${formControlTypographyClass} leading-[1.875rem] text-foreground transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground focus-visible:!border-[var(--theme-brand-primary)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:!border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:!border-destructive/50 dark:aria-invalid:ring-destructive/40 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden [&::-webkit-search-results-button]:hidden [&::-webkit-search-results-decoration]:hidden`,
        className
      )}
      {...props}
    />
  )
}

export { Input }
