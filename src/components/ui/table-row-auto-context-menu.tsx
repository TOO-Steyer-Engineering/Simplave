"use client";

import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Link2, SquareArrowOutUpRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

/**
 * Rechtsklick für jede Tabellenzeile der App, die (noch) kein eigenes Menü hat: Öffnen,
 * In neuem Tab öffnen, Link kopieren, Zeile kopieren, markierten Text kopieren.
 * Zeilen mit eigenem Menü (AppTableContextRow & Co.) setzen preventDefault und bleiben unberührt.
 * Abschalten pro Bereich: `data-native-context-menu` am Element oder einem Vorfahren.
 */

type MenuItem = { id: string; label: string; icon: ReactNode; run: () => void };
type MenuState = { x: number; y: number; items: MenuItem[] };

const EDITABLE = "input, textarea, select, [contenteditable=''], [contenteditable='true']";

/** Erster sinnvoller Link der Zeile: explizites data-href, sonst der erste interne <a>. */
export function rowPrimaryHref(row: Element): string | null {
  const explicit = row.getAttribute("data-href");
  if (explicit) return explicit;
  const anchors = Array.from(row.querySelectorAll<HTMLAnchorElement>("a[href]"));
  const internal = anchors.find((a) => {
    const href = a.getAttribute("href") ?? "";
    return href.startsWith("/") && !href.startsWith("//");
  });
  const pick = internal ?? anchors.find((a) => /^https?:/i.test(a.getAttribute("href") ?? ""));
  return pick?.getAttribute("href") ?? null;
}

/** Zeileninhalt als tabgetrennter Text (wie beim Kopieren aus einer Tabellenkalkulation). */
export function rowPlainText(row: Element): string {
  const cells = Array.from(row.querySelectorAll("td, th, [role='cell'], [role='gridcell']"));
  const parts = (cells.length > 0 ? cells : [row])
    .map((cell) => (cell.textContent ?? "").replace(/\s+/g, " ").trim())
    .filter((text) => text.length > 0);
  return parts.join("\t");
}

function copy(text: string, done: string) {
  if (!text || !navigator.clipboard) return;
  void navigator.clipboard.writeText(text).then(
    () => appToast.success(done),
    () => undefined,
  );
}

export function TableRowAutoContextMenu() {
  const t = useT();
  const router = useRouter();
  const [menu, setMenu] = useState<MenuState | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const close = useCallback(() => setMenu(null), []);

  useEffect(() => {
    function onContextMenu(event: MouseEvent) {
      if (event.defaultPrevented || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target.closest(EDITABLE) || target.closest("[data-native-context-menu]")) return;
      const row = target.closest("tbody tr, [role='row']");
      if (!row || row.closest("thead")) return;

      const href = rowPrimaryHref(row);
      const selection = window.getSelection()?.toString().trim() ?? "";
      const rowText = rowPlainText(row);
      const items: MenuItem[] = [];
      if (selection) {
        items.push({ id: "copy-selection", label: t("contextMenu.auto.copySelection"), icon: <Copy />, run: () => copy(selection, t("contextMenu.auto.copied")) });
      }
      if (href) {
        const absolute = new URL(href, window.location.origin).toString();
        const external = !href.startsWith("/");
        items.push({
          id: "open",
          label: t("contextMenu.auto.open"),
          icon: <ExternalLink />,
          run: () => (external ? window.open(absolute, "_blank", "noopener") : router.push(href)),
        });
        items.push({
          id: "open-tab",
          label: t("contextMenu.auto.openNewTab"),
          icon: <SquareArrowOutUpRight />,
          run: () => window.open(absolute, "_blank", "noopener"),
        });
        items.push({ id: "copy-link", label: t("contextMenu.auto.copyLink"), icon: <Link2 />, run: () => copy(absolute, t("contextMenu.auto.copied")) });
      }
      if (rowText) {
        items.push({ id: "copy-row", label: t("contextMenu.auto.copyRow"), icon: <Copy />, run: () => copy(rowText, t("contextMenu.auto.copied")) });
      }
      if (items.length === 0) return;
      event.preventDefault();
      setMenu({ x: event.clientX, y: event.clientY, items });
    }
    document.addEventListener("contextmenu", onContextMenu);
    return () => document.removeEventListener("contextmenu", onContextMenu);
  }, [router, t]);

  useEffect(() => {
    if (!menu) return;
    function onPointer(event: PointerEvent) {
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) return;
      close();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menu, close]);

  // Im Fenster halten (rechts/unten nicht abschneiden).
  useEffect(() => {
    const el = menuRef.current;
    if (!menu || !el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(4, Math.min(menu.x, window.innerWidth - rect.width - 4));
    const y = Math.max(4, Math.min(menu.y, window.innerHeight - rect.height - 4));
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }, [menu]);

  if (!menu || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      data-auto-context-menu
      className="fixed z-50 min-w-44 rounded-[5px] bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10"
      style={{ left: menu.x, top: menu.y }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === "ArrowDown" ? index + 1 : index - 1;
        buttons[(next + buttons.length) % buttons.length]?.focus();
      }}
    >
      {menu.items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          data-auto-context-item={item.id}
          className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent [&_svg]:size-4 [&_svg]:shrink-0"
          onClick={() => {
            close();
            item.run();
          }}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>,
    document.body,
  );
}
