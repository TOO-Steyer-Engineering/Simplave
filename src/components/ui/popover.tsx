"use client"

import * as React from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"

import { useBrowseMobileToolsMenu } from "@/components/ui/browse-mobile-tools-menu-context"
import { cn } from "@/lib/utils"

function Popover({ children, ...props }: PopoverPrimitive.Root.Props) {
  const inline = useBrowseMobileToolsMenu()
  if (inline) return <>{children}</>
  return <PopoverPrimitive.Root data-slot="popover" {...props}>{children}</PopoverPrimitive.Root>
}

function PopoverTrigger({ ...props }: PopoverPrimitive.Trigger.Props) {
  const inline = useBrowseMobileToolsMenu()
  if (inline) return null
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverContent({
  className,
  align = "center",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  positionMethod,
  collisionBoundary,
  positionerClassName,
  anchor,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<
    PopoverPrimitive.Positioner.Props,
    | "align"
    | "alignOffset"
    | "side"
    | "sideOffset"
    | "anchor"
    | "positionMethod"
    | "collisionBoundary"
  > & {
    positionerClassName?: string;
  }) {
  const inline = useBrowseMobileToolsMenu()
  if (inline) {
    return (
      <div
        data-slot="popover-content"
        data-browse-mobile-inline-scope=""
        className="flex flex-col gap-2.5"
      >
        {props.children}
      </div>
    )
  }

  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        positionMethod={positionMethod}
        collisionBoundary={collisionBoundary}
        anchor={anchor}
        className={cn("isolate z-50", positionerClassName)}
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "z-50 flex w-72 origin-(--transform-origin) flex-col gap-2.5 rounded-[5px] bg-popover p-2.5 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className
          )}
          {...props}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-0.5 text-sm", className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, children, ...props }: PopoverPrimitive.Title.Props) {
  const inline = useBrowseMobileToolsMenu()
  if (inline) {
    return (
      <div data-slot="popover-title" className={cn("font-medium", className)}>
        {children}
      </div>
    )
  }
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={cn("font-medium", className)}
      {...props}
    >
      {children}
    </PopoverPrimitive.Title>
  )
}

function PopoverDescription({
  className,
  children,
  ...props
}: PopoverPrimitive.Description.Props) {
  const inline = useBrowseMobileToolsMenu()
  if (inline) {
    return (
      <div
        data-slot="popover-description"
        className={cn("text-muted-foreground", className)}
      >
        {children}
      </div>
    )
  }
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    >
      {children}
    </PopoverPrimitive.Description>
  )
}

export {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
