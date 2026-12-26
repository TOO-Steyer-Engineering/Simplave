"use client";

import { useEffect, useState } from "react";
import Grainient from "@/components/backgrounds/Grainient";
import { INSTALLER_GRAINIENT_PROPS } from "@/components/backgrounds/grainient-config";

type InstallerColors = { color1: string; color2: string; color3: string };

/** Reiner CSS-Hintergrund – Tablet/Telefon, kein WebGL/JS-Animation. */
function StaticInstallerBackground({ colors }: { colors: InstallerColors }) {
  const { color1, color2, color3 } = colors;

  return (
    <div
      className="absolute inset-0"
      style={{
        backgroundColor: color3,
        backgroundImage: [
          `radial-gradient(ellipse 120% 85% at 18% 12%, color-mix(in srgb, ${color1} 14%, transparent), transparent 52%)`,
          `radial-gradient(ellipse 95% 75% at 88% 92%, color-mix(in srgb, ${color2} 70%, transparent), transparent 58%)`,
          `linear-gradient(145deg, ${color3} 0%, ${color2} 52%, ${color3} 100%)`,
        ].join(", "),
      }}
      aria-hidden
    />
  );
}

/**
 * Installer-Hintergrund: Desktop (≥1024px) animiertes Grainient (WebGL),
 * Tablet/Telefon statischer CSS-Verlauf ohne JavaScript-Animation.
 */
export function InstallerSurfaceBackground({
  colors,
}: {
  /** Getönt aus der Firmenfarbe des zuletzt aktiven Mandanten (Login); sonst Standard-Blau. */
  colors?: InstallerColors | null;
} = {}) {
  const palette: InstallerColors = colors ?? INSTALLER_GRAINIENT_PROPS;
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Immer als Fallback (auch Desktop), falls WebGL/Grainient scheitert */}
      <div className="absolute inset-0">
        <StaticInstallerBackground colors={palette} />
      </div>
      {isDesktop ? (
        <div className="absolute inset-0 hidden lg:block">
          <Grainient
            {...INSTALLER_GRAINIENT_PROPS}
            color1={palette.color1}
            color2={palette.color2}
            color3={palette.color3}
            className="h-full w-full"
          />
        </div>
      ) : null}
    </div>
  );
}
