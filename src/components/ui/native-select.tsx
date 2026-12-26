import * as React from "react"

import { cn } from "@/lib/utils"
import {
  nativeSelectUsesDefaultChrome,
  splitNativeSelectClassName,
} from "@/lib/ui/native-select-classnames"
import { formControlTypographyClass } from "@/lib/ui/form-control-typography"
import { ChevronDownIcon } from "lucide-react"

const NATIVE_SELECT_DEFAULT_CLASS =
  `h-8 w-full min-w-0 appearance-none rounded-[5px] border border-input !border-[color:var(--input)] bg-white py-1 pr-8 pl-2.5 ${formControlTypographyClass} transition-colors outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground focus-visible:!border-[var(--theme-brand-primary)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)] disabled:pointer-events-none disabled:cursor-not-allowed aria-invalid:!border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-[size=sm]:h-7 data-[size=sm]:rounded-[5px] data-[size=sm]:py-0.5 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:!border-destructive/50 dark:aria-invalid:ring-destructive/40`;

type NativeSelectProps = Omit<React.ComponentProps<"select">, "size"> & {
  size?: "sm" | "default"
  /** Layout am Wrapper (z. B. `w-full`). Kein Border/Padding — siehe `formDialogControlClass`. */
  className?: string
  /** Styling am inneren `<select>` (z. B. `ui-input` für Shell-Filter). */
  selectClassName?: string
}

function NativeSelect({
  className,
  selectClassName,
  size = "default",
  ...props
}: NativeSelectProps) {
  const split = splitNativeSelectClassName(className)
  const mergedSelect = cn(split.select, selectClassName)
  const useDefaultChrome = nativeSelectUsesDefaultChrome(mergedSelect)
  return (
    <div
      className={cn(
        "group/native-select relative w-full has-[select:disabled]:opacity-50",
        split.wrapper
      )}
      data-slot="native-select-wrapper"
      data-size={size}
    >
      <select
        data-slot="native-select"
        data-size={size}
        className={cn(
          useDefaultChrome
            ? NATIVE_SELECT_DEFAULT_CLASS
            : `w-full min-w-0 appearance-none pl-2.5 ${formControlTypographyClass} outline-none disabled:pointer-events-none disabled:cursor-not-allowed`,
          mergedSelect,
          // Must trail mergedSelect: shell tab chrome passes `px-2.5`, which would hide the chevron.
          "pr-8",
        )}
        {...props}
      />
      <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground select-none" aria-hidden="true" data-slot="native-select-icon" />
    </div>
  )
}

function NativeSelectOption({
  className,
  ...props
}: React.ComponentProps<"option">) {
  return (
    <option
      data-slot="native-select-option"
      className={cn("bg-[Canvas] text-[CanvasText]", className)}
      {...props}
    />
  )
}

function NativeSelectOptGroup({
  className,
  ...props
}: React.ComponentProps<"optgroup">) {
  return (
    <optgroup
      data-slot="native-select-optgroup"
      className={cn("bg-[Canvas] text-[CanvasText]", className)}
      {...props}
    />
  )
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }
