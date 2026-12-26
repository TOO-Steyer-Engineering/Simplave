"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

import { cn } from "@/lib/utils"
import { Button, FooterImplicitPrimary } from "@/components/ui/button"
import { CloseButton } from "@/components/ui/close-button"
import { Maximize2, Minimize2 } from "lucide-react"
import { useT } from "@/i18n/useT"
import { useIsMobile } from "@/hooks/use-mobile"
import { MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap"
import {
  MOBILE_DIALOG_ACTIONS_OFFSET_CLASS,
  MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS,
  MOBILE_OVERLAY_FOOTER_FLUSH_CLASS,
  MOBILE_OVERLAY_SAFE_AREA_CLASS,
  MOBILE_OVERLAY_SURFACE_CLASS,
} from "@/lib/ui/mobile-viewport"
import {
  dialogActiveFullscreenClass,
} from "@/lib/ui/dialog-form-patterns"

const dialogPopupBaseClass =
  "fixed z-50 flex min-h-0 flex-col gap-4 overflow-y-auto bg-white p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none dark:bg-[var(--color-surface)] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"

const dialogPopupDefaultClass =
  "top-1/2 left-1/2 w-full max-h-[min(90vh,720px)] max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-[5px] sm:max-w-sm data-open:zoom-in-95 data-closed:zoom-out-95"

/** Handy: zentriertes Modal statt Vollbild-Sheet. */
const dialogPopupMobileCenteredClass =
  "top-1/2 left-1/2 w-[min(92vw,24rem)] max-h-[min(85dvh,34rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl data-open:zoom-in-95 data-closed:zoom-out-95"

/** Handy: Vollbild-Sheet statt zentriertem Modal (Breakpoint < 768px). */
const dialogPopupMobileClass =
  "inset-0 h-dvh max-w-none rounded-none !top-0 !left-0 !-translate-x-0 !-translate-y-0 data-open:slide-in-from-bottom data-closed:slide-out-to-bottom"

/** Vollbild Position — zentriert, Größe aus `dialogActiveFullscreenClass`. */
const dialogPopupFullscreenPositionClass =
  "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[5px] data-open:zoom-in-95 data-closed:zoom-out-95";

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  showFullscreenButton = true,
  headerActions,
  actionsClassName,
  open: openProp,
  mobileLayout = "fullscreen",
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
  /** Vollbild-Toggle neben Schließen (Standard: an). */
  showFullscreenButton?: boolean
  /** Extra-Aktionen links neben Vollbild, z. B. Zoom. */
  headerActions?: React.ReactNode
  /** Position der Kopf-Aktionen, wenn sie nicht oben rechts kleben sollen. */
  actionsClassName?: string
  /** Optional: Vollbild beim Schließen zurücksetzen (z. B. von InstallerConfigDialog). */
  open?: boolean
  /** Handy: `fullscreen` (Standard) oder zentriertes Popup. */
  mobileLayout?: "fullscreen" | "centered"
}) {
  const t = useT()
  const isMobile = useIsMobile()
  const useMobileFullscreen = isMobile && mobileLayout === "fullscreen"
  const useMobileCentered = isMobile && mobileLayout === "centered"
  const [fullscreen, setFullscreen] = React.useState(false)

  React.useEffect(() => {
    if (openProp === false) {
      setFullscreen(false)
    }
  }, [openProp])

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        data-fullscreen={fullscreen ? "true" : undefined}
        className={cn(
          "group/dialog",
          dialogPopupBaseClass,
          useMobileFullscreen
            ? dialogPopupMobileClass
            : useMobileCentered
              ? dialogPopupMobileCenteredClass
              : fullscreen
                ? dialogPopupFullscreenPositionClass
                : dialogPopupDefaultClass,
          className,
          fullscreen && !isMobile && dialogActiveFullscreenClass,
          useMobileFullscreen && "!h-dvh !max-h-dvh !max-w-none !w-full !rounded-none",
          useMobileFullscreen && MOBILE_OVERLAY_SAFE_AREA_CLASS,
          (useMobileFullscreen || useMobileCentered) && MOBILE_OVERLAY_SURFACE_CLASS,
        )}
        {...props}
      >
        {children}
        {headerActions || showCloseButton || (showFullscreenButton && !isMobile) ? (
          <div
            className={cn(
              "absolute flex items-center gap-1",
              useMobileFullscreen || useMobileCentered
                ? MOBILE_DIALOG_ACTIONS_OFFSET_CLASS
                : actionsClassName ?? "top-2 right-2",
            )}
          >
            {headerActions}
            {showFullscreenButton && !isMobile ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-pressed={fullscreen}
                aria-label={
                  fullscreen ? t("common.dialogExitFullscreen") : t("common.dialogExpandFullscreen")
                }
                onClick={() => setFullscreen((prev) => !prev)}
              >
                {fullscreen ? <Minimize2 /> : <Maximize2 />}
              </Button>
            ) : null}
            {showCloseButton ? (
              <DialogPrimitive.Close
                data-slot="dialog-close"
                render={
                  <CloseButton
                    aria-label={t("common.close")}
                    className={isMobile ? MOBILE_TAP_SECONDARY_TARGET_CLASS : undefined}
                  />
                }
              />
            ) : null}
          </div>
        ) : null}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2 pr-16", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  bleed = true,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
  /** false = kein -mx/-mb; für Footer außerhalb des Dialog-Paddings in Scroll-Formularen */
  bleed?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex shrink-0 rounded-b-[5px] border-t bg-muted/50 p-4 [&>[data-slot=button]]:min-w-0",
        MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS,
        MOBILE_OVERLAY_FOOTER_FLUSH_CLASS,
        bleed && "-mx-4 -mb-4",
        className
      )}
      {...props}
    >
      <FooterImplicitPrimary>{children}</FooterImplicitPrimary>
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-none font-medium",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
