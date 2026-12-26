"use client";

import * as React from "react";

import { BRAND_NAME } from "@/lib/brand";
import { bindBrandSvgToCssVars, prefixSvgIds } from "@/lib/theme/brand-logo-colors";

import { MARK_LIGHT_SVG, MARK_SVG, WORDMARK_LIGHT_SVG, WORDMARK_SVG } from "./brand-svgs.generated";

/**
 * Logo als eingebettete SVG: die Blautöne folgen der Themenfarbe (CSS-Variablen --brand-logo-*).
 * Tone-Steuerung für Kontrast — Vektor-Assets, kein CSS-Invert:
 *  - "auto"  → Farb-Wortmarke hell, Invers-Wortmarke im Dark-Mode
 *  - "dark"  → Farb-Wortmarke (helle Hintergründe)
 *  - "light" → Invers-Wortmarke (dunkle Hintergründe)
 */
type BrandLogoTone = "auto" | "dark" | "light";

type BrandLogoCommonProps = {
  className?: string;
  /** Höhe in px für das gerenderte Logo (Breite wird per `width: auto` skaliert). */
  height?: number;
  tone?: BrandLogoTone;
  priority?: boolean;
  /** Nur Anzeige – kein Klick, kein Drag, kein Kontextmenü zum Speichern. */
  decorative?: boolean;
};

const DECORATIVE_WRAPPER_CLASS =
  "inline-flex select-none pointer-events-none [-webkit-user-drag:none]";

/** viewBox der Original-Wortmarke `public/simplave-logo.svg`. */
const WORDMARK_W = 95;
const WORDMARK_H = 32;
const MARK_SIZE = 32;

/** SVG-Quelltext mit Farben als CSS-Variablen und Wurzel auf 100 % (einmal je Datei). */
function prepare(svg: string): string {
  return bindBrandSvgToCssVars(svg).replace(/<svg\b([^>]*?)\swidth="[^"]*"\sheight="[^"]*"/, '<svg$1 width="100%" height="100%"');
}

const WORDMARK_SRC = {
  color: prepare(WORDMARK_SVG),
  invers: prepare(WORDMARK_LIGHT_SVG),
} as const;

const MARK_SRC = {
  color: prepare(MARK_SVG),
  invers: prepare(MARK_LIGHT_SVG),
} as const;

function wrapDecorative(node: React.ReactNode, decorative: boolean) {
  if (!decorative) return node;
  return <span className={DECORATIVE_WRAPPER_CLASS}>{node}</span>;
}

/** Sichtbarkeit inkl. Anzeigeart, damit „hidden“ nicht mit einer zweiten display-Klasse kollidiert. */
function tonePairClass(tone: BrandLogoTone, variant: "color" | "invers"): string {
  if (tone === "auto") {
    return variant === "color" ? "inline-block dark:hidden" : "hidden dark:inline-block";
  }
  if (tone === "light") {
    return variant === "invers" ? "inline-block" : "hidden";
  }
  return variant === "color" ? "inline-block" : "hidden";
}

function BrandSvgImg({
  src,
  alt,
  width,
  height,
  renderHeight,
  square,
  className,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  renderHeight: number;
  square?: boolean;
  className: string;
  priority?: boolean;
}) {
  // Eigene Ids je Logo: zwei Logos auf einer Seite dürfen sich Filter nicht teilen.
  const id = React.useId();
  const html = React.useMemo(() => prefixSvgIds(src, `bl${id}`), [src, id]);
  const renderWidth = square ? renderHeight : Math.round((renderHeight * width) / height);
  return (
    <span
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      data-brand-logo
      className={`shrink-0 select-none [&>svg]:block ${className}`.trim()}
      style={{ height: renderHeight, width: renderWidth }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Wort-Marke "simplave" als SVG (Inter-Pfade + Haus über dem i).
 */
export function BrandWordmark({
  className = "",
  height = 32,
  tone = "auto",
  priority = false,
  decorative = false,
}: BrandLogoCommonProps) {
  const images = (
    <span className="inline-flex items-center">
      <BrandSvgImg
        src={WORDMARK_SRC.color}
        alt={decorative ? "" : BRAND_NAME}
        width={WORDMARK_W}
        height={WORDMARK_H}
        renderHeight={height}
        className={`${tonePairClass(tone, "color")} ${className}`.trim()}
        priority={priority}
      />
      <BrandSvgImg
        src={WORDMARK_SRC.invers}
        alt=""
        width={WORDMARK_W}
        height={WORDMARK_H}
        renderHeight={height}
        className={`${tonePairClass(tone, "invers")} ${className}`.trim()}
        priority={priority}
      />
    </span>
  );
  return wrapDecorative(images, decorative);
}

/** Kompakte Marke (Hexagon mit S). */
export function BrandMark({
  className = "",
  height = 32,
  tone = "auto",
  priority = false,
  decorative = false,
}: BrandLogoCommonProps) {
  const images = (
    <span className="inline-flex items-center">
      <BrandSvgImg
        src={MARK_SRC.color}
        alt={decorative ? "" : BRAND_NAME}
        width={MARK_SIZE}
        height={MARK_SIZE}
        renderHeight={height}
        square
        className={`${tonePairClass(tone, "color")} ${className}`.trim()}
        priority={priority}
      />
      <BrandSvgImg
        src={MARK_SRC.invers}
        alt=""
        width={MARK_SIZE}
        height={MARK_SIZE}
        renderHeight={height}
        square
        className={`${tonePairClass(tone, "invers")} ${className}`.trim()}
        priority={priority}
      />
    </span>
  );
  return wrapDecorative(images, decorative);
}
