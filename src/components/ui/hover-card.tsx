"use client"

import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react"
import { PreviewCard as PreviewCardPrimitive } from "@base-ui/react/preview-card"

import { useBrowseMobileToolsMenu } from "@/components/ui/browse-mobile-tools-menu-context"
import { cn } from "@/lib/utils"

function ariaLabelFromNode(node: unknown): string | undefined {
  if (!isValidElement(node)) return undefined
  const props = node.props as { "aria-label"?: string; render?: unknown }
  if (typeof props["aria-label"] === "string" && props["aria-label"]) {
    return props["aria-label"]
  }
  return ariaLabelFromNode(props.render)
}

function withVisibleAriaLabel(
  node: ReactElement,
  children: ReactNode,
  label?: string,
): ReactElement {
  const labeledChildren = (
    <>
      {children}
      {label ? <span>{label}</span> : null}
    </>
  );
  const props = node.props as { render?: unknown; children?: ReactNode };
  if (isValidElement(props.render)) {
    return cloneElement(node, {
      render: cloneElement(props.render as ReactElement<{ children?: ReactNode }>, {
        children: labeledChildren,
      }),
      children: labeledChildren,
    } as never);
  }
  return cloneElement(node, { children: labeledChildren } as never);
}

function PopoverLikeLabeledTrigger({
  render,
  children,
}: {
  render?: ReactElement;
  children?: ReactNode;
}) {
  const label = ariaLabelFromNode(render);
  if (isValidElement(render)) {
    return withVisibleAriaLabel(render, children, label);
  }
  return (
    <>
      {children}
      {label ? <span>{label}</span> : null}
    </>
  );
}

function HoverCard({ children, ...props }: PreviewCardPrimitive.Root.Props) {
  const inline = useBrowseMobileToolsMenu()
  if (inline) return <>{children}</>
  return <PreviewCardPrimitive.Root data-slot="hover-card" {...props}>{children}</PreviewCardPrimitive.Root>
}

function HoverCardTrigger({
  children,
  render,
  ...props
}: PreviewCardPrimitive.Trigger.Props) {
  const inline = useBrowseMobileToolsMenu()
  if (inline) {
    return (
      <PopoverLikeLabeledTrigger render={render as ReactElement | undefined}>
        {children}
      </PopoverLikeLabeledTrigger>
    )
  }
  return (
    <PreviewCardPrimitive.Trigger data-slot="hover-card-trigger" render={render} {...props}>
      {children}
    </PreviewCardPrimitive.Trigger>
  )
}

function HoverCardContent({
  className,
  side = "bottom",
  sideOffset = 4,
  align = "center",
  alignOffset = 4,
  positionerClassName,
  ...props
}: PreviewCardPrimitive.Popup.Props &
  Pick<
    PreviewCardPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset"
  > & {
    positionerClassName?: string;
  }) {
  const inline = useBrowseMobileToolsMenu()
  if (inline) return null
  return (
    <PreviewCardPrimitive.Portal data-slot="hover-card-portal">
      <PreviewCardPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className={cn("isolate z-50", positionerClassName)}
      >
        <PreviewCardPrimitive.Popup
          data-slot="hover-card-content"
          className={cn(
            "z-50 w-64 origin-(--transform-origin) rounded-[5px] bg-popover p-2.5 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className
          )}
          {...props}
        />
      </PreviewCardPrimitive.Positioner>
    </PreviewCardPrimitive.Portal>
  )
}

export { HoverCard, HoverCardTrigger, HoverCardContent }
