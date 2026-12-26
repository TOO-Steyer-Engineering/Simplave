"use client"

import * as React from "react"
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog"

import { useIsMobile } from "@/hooks/use-mobile"
import { MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap"
import {
  MOBILE_OVERLAY_CLOSE_OFFSET_CLASS,
  MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS,
  MOBILE_OVERLAY_SAFE_AREA_CLASS,
  MOBILE_OVERLAY_SURFACE_CLASS,
} from "@/lib/ui/mobile-viewport"
import { cn } from "@/lib/utils"
import { CloseButton } from "@/components/ui/close-button"
import { FooterImplicitPrimary } from "@/components/ui/button"
import { useT } from "@/i18n/useT"

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/10 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs",
        className
      )}
      {...props}
    />
  )
}

const sheetPopupMobileClass =
  `inset-0 h-dvh w-full max-w-none rounded-none border-0 shadow-none ${MOBILE_OVERLAY_SAFE_AREA_CLASS}`

/** Handy: linkes Drawer-Panel (z. B. Mail-Ordner) statt Vollbild. */
const sheetPopupMobileDrawerClass = [
  "inset-y-0 left-0 h-dvh w-[70vw] max-w-[70vw] rounded-none border-0 border-r",
  "border-[var(--color-divider,var(--shell-border-subtle))] shadow-lg",
  "data-starting-style:-translate-x-full data-ending-style:-translate-x-full",
  MOBILE_OVERLAY_SAFE_AREA_CLASS,
].join(" ")

const sheetPopupDesktopClass =
  "data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:border-t data-[side=bottom]:data-ending-style:translate-y-[2.5rem] data-[side=bottom]:data-starting-style:translate-y-[2.5rem] data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:data-ending-style:translate-x-[-2.5rem] data-[side=left]:data-starting-style:translate-x-[-2.5rem] data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:data-ending-style:translate-x-[2.5rem] data-[side=right]:data-starting-style:translate-x-[2.5rem] data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=top]:data-ending-style:translate-y-[-2.5rem] data-[side=top]:data-starting-style:translate-y-[-2.5rem] data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm"

const sheetPopupDesktopHugRightClass =
  "data-[side=right]:top-1/2 data-[side=right]:right-0 data-[side=right]:h-auto data-[side=right]:max-h-[90dvh] data-[side=right]:w-3/4 data-[side=right]:!overflow-hidden data-[side=right]:rounded-l-xl data-[side=right]:rounded-r-none data-[side=right]:border-l data-[side=right]:-translate-y-1/2 data-[side=right]:data-starting-style:translate-x-[2.5rem] data-[side=right]:data-starting-style:-translate-y-1/2 data-[side=right]:data-ending-style:translate-x-[2.5rem] data-[side=right]:data-ending-style:-translate-y-1/2 sm:max-w-sm"

function SheetContent({
  className,
  children,
  side = "right",
  fit = "full",
  showCloseButton = true,
  mobileLayout = "fullscreen",
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: "top" | "right" | "bottom" | "left"
  fit?: "full" | "hug"
  showCloseButton?: boolean
  /** Handy: `fullscreen` (Standard) oder linkes Drawer (70vw). */
  mobileLayout?: "fullscreen" | "drawer"
}) {
  const t = useT()
  const isMobile = useIsMobile()
  const useMobileFullscreen = isMobile && mobileLayout === "fullscreen"
  const useMobileDrawer = isMobile && mobileLayout === "drawer"
  const useHugRight = !isMobile && fit === "hug" && side === "right"

  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-side={side}
        data-fit={fit}
        className={cn(
          "fixed z-50 flex min-h-0 flex-col gap-4 bg-white bg-clip-border text-sm text-popover-foreground shadow-lg transition duration-200 ease-in-out dark:bg-[var(--color-surface)] data-ending-style:opacity-0 data-starting-style:opacity-0",
          useHugRight ? "overflow-hidden" : "overflow-y-auto",
          useMobileFullscreen
            ? sheetPopupMobileClass
            : useMobileDrawer
              ? sheetPopupMobileDrawerClass
              : useHugRight
                ? sheetPopupDesktopHugRightClass
                : sheetPopupDesktopClass,
          (useMobileFullscreen || useMobileDrawer) && MOBILE_OVERLAY_SURFACE_CLASS,
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={
              <CloseButton
                aria-label={t("common.close")}
                className={cn(
                  "absolute z-10",
                  useMobileFullscreen || useMobileDrawer
                    ? MOBILE_OVERLAY_CLOSE_OFFSET_CLASS
                    : "top-2 right-2",
                  (useMobileFullscreen || useMobileDrawer) && MOBILE_TAP_SECONDARY_TARGET_CLASS,
                )}
              />
            }
          />
        )}
      </SheetPrimitive.Popup>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-0.5 p-4 pr-14", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        "mt-auto p-4",
        MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS,
        className,
      )}
      {...props}
    >
      <FooterImplicitPrimary>{children}</FooterImplicitPrimary>
    </div>
  )
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn(
        "font-heading text-base font-medium text-foreground",
        className
      )}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
