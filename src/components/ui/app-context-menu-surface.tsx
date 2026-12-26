"use client";

import * as React from "react";

import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { bindSwipeOpensMenuAppearance, SwipeOpensMenuHost } from "@/hooks/use-swipe-opens-menu";
import {
  visibleContextMenuActions,
  type AppContextMenuAction,
} from "@/lib/ui/app-context-menu-actions";
import type { SwipeOpensMenuSide } from "@/lib/ui/swipe-opens-context-menu";

/** Der eine Menü-Renderer der App — Einträge, Untermenüs, Trennlinien, Häkchen. */
export function AppContextMenuActionItems({ actions }: { actions: AppContextMenuAction[] }) {
  const visible = visibleContextMenuActions(actions);

  return (
    <>
      {visible.map((action, index) => {
        const subActions = visibleContextMenuActions(action.children);
        const separator = action.separatorBefore && index > 0 ? <ContextMenuSeparator /> : null;

        if (subActions.length > 0) {
          return (
            <React.Fragment key={action.id}>
              {separator}
              <ContextMenuSub>
                <ContextMenuSubTrigger disabled={action.disabled}>
                  {action.icon}
                  {action.label}
                </ContextMenuSubTrigger>
                <ContextMenuSubContent>
                  <AppContextMenuActionItems actions={subActions} />
                </ContextMenuSubContent>
              </ContextMenuSub>
            </React.Fragment>
          );
        }

        if (action.checked !== undefined) {
          return (
            <React.Fragment key={action.id}>
              {separator}
              <ContextMenuCheckboxItem
                checked={action.checked}
                disabled={action.disabled}
                onClick={() => action.onSelect?.()}
              >
                {action.icon}
                {action.label}
                {action.shortcut ? <ContextMenuShortcut>{action.shortcut}</ContextMenuShortcut> : null}
              </ContextMenuCheckboxItem>
            </React.Fragment>
          );
        }

        return (
          <React.Fragment key={action.id}>
            {separator}
            <ContextMenuItem
              variant={action.variant}
              disabled={action.disabled}
              onClick={() => action.onSelect?.()}
            >
              {action.icon}
              {action.label}
              {action.shortcut ? <ContextMenuShortcut>{action.shortcut}</ContextMenuShortcut> : null}
            </ContextMenuItem>
          </React.Fragment>
        );
      })}
    </>
  );
}

type Props = {
  /** Rechtsklick-Aktionen. Ohne sichtbare Aktionen bleibt das Element unverändert. */
  actions?: AppContextMenuAction[];
  /** Das Element, an das das Menü gehängt wird (Base-UI-`render`-Prop). */
  render: React.ReactElement<Record<string, unknown>>;
  /** Handy: Gmail-Wisch öffnet das Menü links (rechtswischen) bzw. rechts (linkswischen). */
  swipeOpensMenu?: boolean;
  children?: React.ReactNode;
};

export function AppContextMenuSurface({ actions, render, swipeOpensMenu = false, children }: Props) {
  const swipeOpenedRef = React.useRef(false);
  const [open, setOpen] = React.useState(false);
  const [menuSide, setMenuSide] = React.useState<SwipeOpensMenuSide | null>(null);
  const visible = visibleContextMenuActions(actions);
  const swipeEnabled = swipeOpensMenu && visible.length > 0;
  const trigger = bindSwipeOpensMenuAppearance(render, swipeEnabled, swipeOpenedRef);
  const positionerSide = menuSide === "right" ? "left" : "right";

  if (visible.length === 0) {
    // Ohne eigene Children den Inhalt von `render` behalten. cloneElement ersetzt ihn sonst durch undefined.
    return children === undefined ? trigger : React.cloneElement(trigger, undefined, children);
  }

  return (
    <SwipeOpensMenuHost
      enabled={swipeEnabled}
      openedRef={swipeOpenedRef}
      onSwipeOpen={(clientX, clientY, triggerEl, side) => {
        setMenuSide(side);
        setOpen(true);
        window.setTimeout(() => {
          triggerEl.dispatchEvent(
            new MouseEvent("contextmenu", {
              bubbles: true,
              cancelable: true,
              composed: true,
              clientX,
              clientY,
              view: window,
            }),
          );
        }, 0);
      }}
    >
      <ContextMenu
        {...(swipeEnabled
          ? {
              open,
              onOpenChange: (next: boolean) => {
                setOpen(next);
                if (!next) setMenuSide(null);
              },
            }
          : {})}
      >
        <ContextMenuTrigger render={trigger}>{children}</ContextMenuTrigger>
        <ContextMenuContent
          side={positionerSide}
          {...(menuSide ? { collisionAvoidance: { side: "none" as const, align: "shift" as const } } : {})}
        >
          <AppContextMenuActionItems actions={visible} />
        </ContextMenuContent>
      </ContextMenu>
    </SwipeOpensMenuHost>
  );
}
