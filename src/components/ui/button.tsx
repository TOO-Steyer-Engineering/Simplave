"use client";

import * as React from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import {
  buttonVariants,
  resolveButtonSize,
  resolveButtonVariant,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button-classes";

export type {
  ButtonSize,
  ButtonVariant,
  LegacyButtonSize,
  LegacyButtonVariant,
  ShadcnButtonSize,
  ShadcnButtonVariant,
} from "@/components/ui/button-classes";

/**
 * Sheet-/Dialog-/Alert-/Drawer-Footer: Buttons ohne eigene Variante sind
 * der primäre Abschluss (Themefarbe). Explizites `variant` gewinnt.
 */
const FooterImplicitPrimaryContext =
  typeof React.createContext === "function" ? React.createContext(false) : null;

export function FooterImplicitPrimary({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!FooterImplicitPrimaryContext) return children;
  return (
    <FooterImplicitPrimaryContext.Provider value={true}>
      {children}
    </FooterImplicitPrimaryContext.Provider>
  );
}

export interface ButtonProps
  extends Omit<ButtonPrimitive.Props, "variant" | "size">,
    Omit<VariantProps<typeof buttonVariants>, "variant" | "size"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant,
      size,
      type = "button",
      ...props
    },
    ref,
  ) {
    const footerImplicitPrimary =
      FooterImplicitPrimaryContext && typeof React.useContext === "function"
        ? React.useContext(FooterImplicitPrimaryContext)
        : false;
    return (
      <ButtonPrimitive
        ref={ref}
        type={type}
        data-slot="button"
        className={cn(
          buttonVariants({
            variant: resolveButtonVariant(
              variant ?? (footerImplicitPrimary ? "default" : undefined),
            ),
            size: resolveButtonSize(size),
            className,
          }),
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

function ButtonLink({
  className,
  variant = "link",
  size,
  children,
  ...anchorProps
}: React.ComponentProps<"a"> & Pick<ButtonProps, "variant" | "size">) {
  const resolvedVariant = resolveButtonVariant(variant);
  return (
    <Button
      variant={variant}
      size={size}
      nativeButton={false}
      className={cn(resolvedVariant === "link" && "h-auto p-0", className)}
      render={<a {...anchorProps} />}
    >
      {children}
    </Button>
  );
}

export { Button, ButtonLink };
