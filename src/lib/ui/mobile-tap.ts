/** 44 CSS-Pixel — unabhängig von `--gui-scale` (compact macht `h-11` zu 40px). */
export const MOBILE_TAP_TARGET_CLASS = "h-[44px] min-h-[44px] min-w-[44px] w-[44px]";

/** Volle Breite, 44px hoch — primäre CTAs (Menü, Neu). */
export const MOBILE_TAP_ROW_CLASS = "h-[44px] min-h-[44px] min-w-[44px]";

/** Select/Input: überschreibt `data-[size=*]:h-7/h-8`. */
export const MOBILE_TAP_CONTROL_CLASS = "!h-[44px] min-h-[44px]";

/** Zeilen (Ordner, Nav), Höhe mindestens 44px, Inhalt darf umbrechen. */
export const MOBILE_TAP_MIN_ROW_CLASS = "min-h-[44px]";

/** Sekundäres Chrome (Suche, Filter, Ansicht, Dialog-Schließen) — 32px wie `size-8` / CloseButton. */
export const MOBILE_TAP_SECONDARY_TARGET_CLASS = "h-[32px] min-h-[32px] min-w-[32px] w-[32px]";

/** 32px-Icon, leicht eckig — Mail/Kalender-Chrome, nicht kreisrund. */
export const MOBILE_CHROME_ICON_CLASS = `${MOBILE_TAP_SECONDARY_TARGET_CLASS} rounded-md`;

/** Mehr-Menü: Stern neben 32px-Zeilen, nicht 44px (sonst klafft der Spalt). */
export const MOBILE_NAV_ROW_ICON_CLASS = "h-8 min-h-8 min-w-8 w-8";

/** Handy: Icon-Buttons ohne ausgeschriebenes Label — sonst überlappen sie in der Kopfzeile. */
export const MOBILE_ICON_ONLY_ACTIONS_CLASS = [
  "max-sm:[&_:is(button,a):has(svg):not([data-keep-mobile-label])]:h-[32px]",
  "max-sm:[&_:is(button,a):has(svg):not([data-keep-mobile-label])]:min-h-[32px]",
  "max-sm:[&_:is(button,a):has(svg):not([data-keep-mobile-label])]:w-[32px]",
  "max-sm:[&_:is(button,a):has(svg):not([data-keep-mobile-label])]:min-w-[32px]",
  "max-sm:[&_:is(button,a):has(svg):not([data-keep-mobile-label])]:justify-center",
  "max-sm:[&_:is(button,a):has(svg):not([data-keep-mobile-label])]:gap-0",
  "max-sm:[&_:is(button,a):has(svg):not([data-keep-mobile-label])]:overflow-hidden",
  "max-sm:[&_:is(button,a):has(svg):not([data-keep-mobile-label])]:px-0",
  "max-sm:[&_:is(button,a):has(svg):not([data-keep-mobile-label])]:text-[0px]",
].join(" ");

export const MOBILE_TAP_SECONDARY_ROW_CLASS = "h-[32px] min-h-[32px] min-w-[32px]";

export const MOBILE_TAP_SECONDARY_CONTROL_CLASS = "!h-[32px] min-h-[32px]";

export const MOBILE_TAP_SECONDARY_MIN_ROW_CLASS = "min-h-[32px]";
