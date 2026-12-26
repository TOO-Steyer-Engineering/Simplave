"use client";

import * as React from "react";
import {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button-classes";

/**
 * Einheitliche Button-Komponente (Design-System).
 *
 * Genau EINE Optik projektweit. Farben kommen aus CSS-Utilities in
 * `globals.css` (`btn-primary`, `ui-btn-secondary`, `ui-btn-destructive`,
 * `ui-btn-ghost`, `ui-link`) → zentral steuerbar über die Theme-Tokens.
 * Layout/Größe steuert diese Komponente; sie überschreibt die in den
 * Utilities gebackenen Maße (Tailwind-Utilities-Layer gewinnt gegen
 * @layer components).
 *
 * Die reine `buttonClasses`-Funktion liegt in `button-classes.ts` (ohne
 * "use client"), damit sie auch in Server-Components nutzbar ist. Sie wird
 * hier aus Kompatibilitätsgründen re-exportiert.
 *
 * Für shadcn/ui: siehe `shadcn-button.tsx` (schrittweise Migration).
 */
export {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button-classes";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      className,
      type = "button",
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        className={buttonClasses({ variant, size, className })}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
