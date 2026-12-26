import * as React from "react"
import {
  SIMPLAVE_PHONE_MAX_PX,
  simplaveLayoutForWidth,
  simplaveShowDayColumn,
  type SimplaveLayout,
} from "@/lib/ui/simplave-breakpoints"

const MOBILE_BREAKPOINT = SIMPLAVE_PHONE_MAX_PX
const TABLET_BREAKPOINT = 1024

function getIsMobile(): boolean {
  if (typeof window === "undefined") return false
  return window.innerWidth < MOBILE_BREAKPOINT
}

export function useIsMobile() {
  return React.useSyncExternalStore(
    (onStoreChange) => {
      const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
      mql.addEventListener("change", onStoreChange)
      return () => mql.removeEventListener("change", onStoreChange)
    },
    getIsMobile,
    () => false,
  )
}

function getIsTablet(): boolean {
  if (typeof window === "undefined") return false
  return window.innerWidth >= MOBILE_BREAKPOINT && window.innerWidth < TABLET_BREAKPOINT
}

/** True wenn Viewport unter maxWidth (exkl.). SSR: false. */
export function useMaxWidth(maxWidth: number) {
  const query = `(max-width: ${maxWidth - 1}px)`
  return React.useSyncExternalStore(
    (onStoreChange) => {
      const mql = window.matchMedia(query)
      mql.addEventListener("change", onStoreChange)
      return () => mql.removeEventListener("change", onStoreChange)
    },
    () => {
      if (typeof window === "undefined") return false
      return window.innerWidth < maxWidth
    },
    () => false,
  )
}

/** True wenn beobachtetes Element schmaler als minWidth ist. */
export function useElementWidthBelow(
  ref: React.RefObject<Element | null>,
  minWidth: number,
) {
  const [isBelow, setIsBelow] = React.useState(false)

  React.useEffect(() => {
    const el = ref.current
    if (!el) return

    const update = () => {
      setIsBelow(el.getBoundingClientRect().width < minWidth)
    }

    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, minWidth])

  return isBelow
}

/** True für Tablet-Breiten (>= 768px und < 1024px). */
export function useIsTablet() {
  return React.useSyncExternalStore(
    (onStoreChange) => {
      const mql = window.matchMedia(
        `(min-width: ${MOBILE_BREAKPOINT}px) and (max-width: ${TABLET_BREAKPOINT - 1}px)`,
      )
      mql.addEventListener("change", onStoreChange)
      return () => mql.removeEventListener("change", onStoreChange)
    },
    getIsTablet,
    () => false,
  )
}

function subscribeWidth(onStoreChange: () => void) {
  window.addEventListener("resize", onStoreChange)
  return () => window.removeEventListener("resize", onStoreChange)
}

function readWidth(): number {
  return typeof window === "undefined" ? 1440 : window.innerWidth
}

export function useSimplaveLayout(): SimplaveLayout {
  return React.useSyncExternalStore(
    subscribeWidth,
    () => simplaveLayoutForWidth(readWidth()),
    () => "desktop",
  )
}

export function useShowDayColumn(): boolean {
  return React.useSyncExternalStore(
    subscribeWidth,
    () => simplaveShowDayColumn(readWidth()),
    () => false,
  )
}

export function useIsSimplaveTablet(): boolean {
  return useSimplaveLayout() === "tablet"
}
