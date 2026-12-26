"use client";

import { useEffect, useState } from "react";

/**
 * Dezenter „Nur-Ansicht"-Hinweis für den eingebetteten Demo-Modus. Zusätzlich
 * fängt ein leichter fetch-Guard geblockte Änderungen (403 vom Demo-Proxy,
 * Header `x-easyerp-demo-readonly`) ab und zeigt statt eines harten Fehlers
 * kurz einen freundlichen Hinweis. Das eigentliche Daten-Sicherheitsnetz sitzt
 * im Proxy – hier geht es nur um saubere UX.
 */
export default function DemoReadonlyBanner() {
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.fetch) return;
    const original = window.fetch.bind(window);
    const patched: typeof window.fetch = async (input, init) => {
      const res = await original(input, init);
      if (res.headers.get("x-easyerp-demo-readonly") === "1") {
        setToast("Demo – Nur-Ansicht: Änderungen werden nicht gespeichert.");
        window.clearTimeout((patched as unknown as { _t?: number })._t);
        (patched as unknown as { _t?: number })._t = window.setTimeout(
          () => setToast(null),
          3500,
        );
      }
      return res;
    };
    window.fetch = patched;
    return () => {
      window.fetch = original;
    };
  }, []);

  return (
    <>
      <div
        style={{
          position: "fixed",
          bottom: 16,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 2147483000,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 16px",
          borderRadius: 999,
          background: "rgba(20, 24, 31, 0.92)",
          color: "#fff",
          fontSize: 13,
          fontWeight: 600,
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          boxShadow: "0 6px 24px rgba(0,0,0,0.28)",
          pointerEvents: "none",
        }}
        aria-hidden
      >
        <span aria-hidden>🔒</span> Demo – Nur-Ansicht
      </div>
      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 62,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 2147483000,
            padding: "10px 18px",
            borderRadius: 12,
            background: "#14181f",
            color: "#fff",
            fontSize: 13.5,
            fontWeight: 500,
            maxWidth: "min(90vw, 420px)",
            textAlign: "center",
            boxShadow: "0 8px 28px rgba(0,0,0,0.35)",
          }}
        >
          {toast}
        </div>
      )}
    </>
  );
}
