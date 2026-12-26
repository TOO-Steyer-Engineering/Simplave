"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { driver, type Driver } from "driver.js";
import "driver.js/dist/driver.css";

import { useI18n } from "@/i18n/I18nProvider";
import { DEMO_TOUR_STEPS, DEMO_TOUR_CHAPTERS } from "@/lib/demo/demo-tour-steps";

/**
 * Geführte Demo-Tour (nur im Demo-Modus gemountet). Läuft im (main)-Layout und
 * überlebt Routenwechsel → EINE Instanz über die ganze Session.
 * - Zeigt mit Spotlight + Pfeil auf das jeweilige Sidebar-Element.
 * - Wegklicken minimiert die Tour zu einem Seiten-Reiter (sichtbar, wieder einblendbar).
 * - Auto-Start beim ersten Öffnen (localStorage-gated), Kapitel-Start via postMessage.
 * Alle Texte kommen aus den Sprachdateien (demoTour.*) → mehrsprachig.
 */
const STORAGE_KEY = "easyerp-demo-tour";

type TourState = { activeStep?: number; minimized?: boolean; completed?: boolean };

function loadState(): TourState {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as TourState;
  } catch {
    return {};
  }
}
function saveState(s: TourState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

// Wartet, bis das Element SICHTBAR (nicht display:none / height>0) UND in seiner
// Position STABIL ist – also die Menü-Aufklapp-Animation abgeschlossen ist.
// Erst dann sitzt der Spotlight/Pfeil korrekt.
// Bewusst setTimeout-basiert (NICHT requestAnimationFrame): rAF pausiert in
// nicht sichtbaren/gedrosselten Tabs, wodurch das Promise hängen bliebe. setTimeout
// feuert immer – und ein harter Timeout löst garantiert auf.
function waitForStableEl(selector: string, timeout = 4000): Promise<HTMLElement | null> {
  return new Promise((resolve) => {
    const start = Date.now();
    let lastTop = NaN;
    let lastLeft = NaN;
    let stable = 0;
    let settled = false;
    const done = (el: HTMLElement | null) => {
      if (settled) return;
      settled = true;
      resolve(el);
    };
    const tick = () => {
      if (settled) return;
      const el = document.querySelector<HTMLElement>(selector);
      const visible = !!el && el.offsetParent !== null && el.getBoundingClientRect().height > 4;
      if (visible) {
        const r = el!.getBoundingClientRect();
        if (Math.abs(r.top - lastTop) < 1 && Math.abs(r.left - lastLeft) < 1) {
          if (++stable >= 2) return done(el); // 2 stabile Messungen = ausgeklappt
        } else {
          stable = 0;
        }
        lastTop = r.top;
        lastLeft = r.left;
      }
      if (Date.now() - start > timeout) return done(el ?? null);
      setTimeout(tick, 60);
    };
    // Harte Sicherung: selbst wenn der Tab extrem gedrosselt wird, nach `timeout`
    // auf jeden Fall auflösen, damit der Tour-Übergang nie stecken bleibt.
    setTimeout(() => done(document.querySelector<HTMLElement>(selector)), timeout + 200);
    tick();
  });
}

// Gebrandete, theme-neutrale Popover-Optik (helle Sprechblase in beiden Modi →
// Pfeil passt automatisch). Nur Button/Progress in Markenfarbe.
const TOUR_CSS = `
.easyerp-tour-popover.driver-popover { border-radius: 14px; box-shadow: 0 16px 48px rgba(10,15,25,0.32); max-width: 340px; padding: 18px 18px 14px; }
.easyerp-tour-popover .driver-popover-title { font-size: 16px; font-weight: 800; letter-spacing: -0.01em; }
.easyerp-tour-popover .driver-popover-description { font-size: 14px; line-height: 1.5; color: #4b5563; }
.easyerp-tour-popover .driver-popover-progress-text { color: #2f57c4; font-weight: 700; }
.easyerp-tour-popover .driver-popover-footer-btn.driver-popover-next-btn { background: #2f57c4; color: #fff; border: 0; text-shadow: none; font-weight: 600; border-radius: 8px; padding: 6px 14px; }
.easyerp-tour-popover .driver-popover-footer-btn.driver-popover-next-btn:hover { background: #244a9e; }
.easyerp-tour-popover .driver-popover-footer-btn.driver-popover-prev-btn { border-radius: 8px; text-shadow: none; }
.driver-active-element { border-radius: 8px; }
`;

export default function DemoTour() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  const driverRef = useRef<Driver | null>(null);
  const idxRef = useRef(0);
  const busyRef = useRef(false);
  const [active, setActive] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [completed, setCompleted] = useState(false);

  // driverRef ZUERST leeren, dann zerstören – so löst ein programmatisches
  // destroy() keine erneute onDestroyStarted-Schleife aus.
  const teardown = () => {
    const d = driverRef.current;
    driverRef.current = null;
    d?.destroy();
  };

  const finish = useCallback(() => {
    teardown();
    setActive(false);
    setMinimized(false);
    setCompleted(true);
    saveState({ completed: true });
  }, []);

  // Wegklicken: Tour zur Seite minimieren (NICHT beenden) → Reiter bleibt sichtbar.
  const minimize = useCallback(() => {
    teardown();
    setActive(false);
    setMinimized(true);
    saveState({ activeStep: idxRef.current, minimized: true });
  }, []);

  // Route wechseln, warten bis das Ziel-Element sichtbar UND positions-stabil ist
  // (Menü aufgeklappt, Animation fertig) und ERST DANN den driver-Schritt setzen
  // (drive/moveNext/movePrevious). Das Warten passiert vor dem Sprung → Spotlight
  // landet nie im leeren Raum. Der `mover` führt den eigentlichen driver-Schritt aus.
  const navigateAndMove = useCallback(
    async (targetIdx: number, mover: () => void) => {
      if (targetIdx < 0 || targetIdx >= DEMO_TOUR_STEPS.length) return;
      if (busyRef.current) return; // laufenden Übergang nicht überholen
      busyRef.current = true;
      try {
        const step = DEMO_TOUR_STEPS[targetIdx];
        if (step.route && step.route !== pathRef.current) {
          router.push(step.route);
        }
        if (step.element) {
          await waitForStableEl(step.element);
        } else {
          await new Promise((r) => setTimeout(r, 250)); // zentriertes Popover
        }
        idxRef.current = targetIdx;
        mover();
        saveState({ activeStep: targetIdx, minimized: false });
      } finally {
        busyRef.current = false;
      }
    },
    [router],
  );

  const start = useCallback(
    (fromStep = 0) => {
      teardown();
      setMinimized(false);
      const steps = DEMO_TOUR_STEPS.map((step, i) => ({
        element: step.element,
        popover: {
          title: t(`demoTour.steps.${step.key}.title`),
          description: t(`demoTour.steps.${step.key}.body`),
          showButtons: (i === 0
            ? ["next", "close"]
            : ["next", "previous", "close"]) as ("next" | "previous" | "close")[],
        },
      }));
      const d = driver({
        allowClose: true,
        smoothScroll: false,
        stagePadding: 6,
        stageRadius: 10,
        overlayColor: "rgba(15, 20, 30, 0.55)",
        popoverClass: "easyerp-tour-popover",
        prevBtnText: t("demoTour.prev"),
        nextBtnText: t("demoTour.next"),
        doneBtnText: t("demoTour.done"),
        steps,
        // Eigene Navigation: Wir rücken den Schritt erst vor, wenn Route +
        // Menü-Aufklappen fertig sind. Bis dahin bleibt das aktuelle Popover
        // stehen (kein Leer-Blitz).
        onNextClick: (_el, _step, { driver: drv }) => {
          const cur = drv.getActiveIndex() ?? idxRef.current;
          const nextIdx = cur + 1;
          if (nextIdx >= DEMO_TOUR_STEPS.length) {
            finish();
            return;
          }
          void navigateAndMove(nextIdx, () => drv.moveNext());
        },
        onPrevClick: (_el, _step, { driver: drv }) => {
          const cur = drv.getActiveIndex() ?? idxRef.current;
          void navigateAndMove(cur - 1, () => drv.movePrevious());
        },
        onCloseClick: () => minimize(),
        // Overlay-Klick / Escape → wie Wegklicken behandeln (Reiter bleibt).
        onDestroyStarted: () => {
          if (!driverRef.current) return;
          minimize();
        },
      });
      driverRef.current = d;
      setActive(true);
      void navigateAndMove(fromStep, () => d.drive(fromStep));
    },
    [finish, minimize, navigateAndMove, t],
  );

  // Auto-Start beim ersten Öffnen (einmalig).
  useEffect(() => {
    const st = loadState();
    if (st.completed) {
      setCompleted(true);
      return;
    }
    if (st.minimized) {
      setMinimized(true); // Reiter zeigen, nicht automatisch starten
      return;
    }
    // Immer von vorn (Willkommen) – eine durchgehende Tour, nicht mitten drin.
    const timer = setTimeout(() => start(0), 900);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Kapitel-Start von der Marketing-Site via postMessage.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data;
      if (!data || data.source !== "easyerp-marketing" || data.type !== "demo-tour") return;
      if (data.action === "start") {
        start(data.chapter ? (DEMO_TOUR_CHAPTERS[data.chapter] ?? 0) : 0);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [start]);

  useEffect(() => () => teardown(), []);

  // Button startet die Tour immer von vorn (eine durchgehende Tour).
  const reopen = () => start(0);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: TOUR_CSS }} />
      {!active && (
        <button
          type="button"
          onClick={reopen}
          title={t("demoTour.startButton")}
          style={{
            position: "fixed",
            right: 16,
            bottom: 16,
            zIndex: 2147482000,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 18px",
            borderRadius: 999,
            border: "none",
            background: "#2f57c4",
            color: "#ffffff",
            fontSize: 14,
            fontWeight: 600,
            fontFamily: "inherit",
            boxShadow: "0 8px 28px rgba(0,0,0,0.28)",
            cursor: "pointer",
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M9 18l6-6-6-6" />
          </svg>
          {t("demoTour.startButton")}
        </button>
      )}
    </>
  );
}
