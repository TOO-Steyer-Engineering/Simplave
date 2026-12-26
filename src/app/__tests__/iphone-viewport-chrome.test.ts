import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("iPhone viewport chrome", () => {
  it("hält die PWA-Statusleiste opak, damit Liquid Glass die Knöpfe nicht frosted", () => {
    const src = readFileSync(new URL("../layout.tsx", import.meta.url), "utf8");
    expect(src).toContain('statusBarStyle: "default"');
    expect(src).not.toContain('statusBarStyle: "black-translucent"');
    expect(src).toContain("viewportFit: \"cover\"");
    expect(src).toContain('(max-width: 767px) and (prefers-color-scheme: light)", color: "#ffffff"');
    expect(src).not.toMatch(
      /media: "\(prefers-color-scheme: light\)", color: "#f2f2f3"/,
    );

    const manifest = readFileSync(
      new URL("../../../public/manifest.webmanifest", import.meta.url),
      "utf8",
    );
    expect(manifest).toContain('"theme_color": "#ffffff"');
    expect(manifest).not.toContain('"theme_color": "#364252"');
  });

  it("hält die App-Shell auf der dynamischen Viewport-Höhe statt 100vh", () => {
    const src = readFileSync(new URL("../(main)/layout.tsx", import.meta.url), "utf8");
    expect(src).toContain("h-dvh");
    expect(src).toContain("max-h-dvh");
    expect(src).not.toMatch(/className="flex h-svh min-h-0 flex-col/);
  });

  it("füllt den Bildschirm ohne leeren Safe-Area-Balken; Island-Padding sitzt am ersten Chrome", () => {
    const css = readFileSync(new URL("../globals.css", import.meta.url), "utf8");
    expect(css).toContain("[data-mail-compact-header]");
    expect(css).toContain("[data-shell-header]");
    expect(css).toContain("[data-mobile-chrome-header]");
    expect(css).not.toMatch(
      /\[data-mobile-chrome-header\][\s\S]{0,280}padding-top:\s*var\(--mobile-chrome-top\)/,
    );
    expect(css).toContain("touch-action: manipulation");
    expect(css).toContain("[data-shell-content-scroll]");
    expect(css).toContain("[data-mobile-first-chrome]");
    expect(css).toMatch(
      /\[data-mobile-nav-hub\] \[data-mobile-first-chrome\][\s\S]{0,160}padding-top:\s*calc\(var\(--mobile-chrome-top\) \+ 0\.75rem\)/,
    );
    expect(css).toContain("[data-mobile-scroll-safe-top]");
    expect(css).toMatch(
      /\[data-mobile-scroll-safe-top\][\s\S]{0,200}background-color:\s*var\(--shell-main-bg\)/,
    );
    expect(css).toMatch(
      /\[data-shell-content-body\] :is\([\s\S]{0,280}\[data-mobile-first-chrome\][\s\S]{0,80}padding-top:\s*0/,
    );
    expect(css).toContain("--mobile-overlay-top");
    expect(css).toContain("--mobile-chrome-top");
    expect(css).toContain("calc(min(47px, env(safe-area-inset-top, 0px)) + 3px)");
    expect(css).toMatch(/--mobile-overlay-top:\s*var\(--mobile-chrome-top\)/);
    expect(css).not.toContain("max(47px, env(safe-area-inset-top, 0px))");
    expect(css).not.toContain("--mobile-overlay-top: env(safe-area-inset-top, 0px)");
    expect(css).not.toContain("min(72px, env(safe-area-inset-top, 0px))");
    expect(css).not.toContain("max(47px, min(72px, env(safe-area-inset-top, 0px)))");
    expect(css).not.toContain("max(47px, min(47px, env(safe-area-inset-top, 0px)))");
    expect(css).not.toContain("--mobile-island-top");
    expect(css).not.toContain("min(59px, env(safe-area-inset-top");
    expect(css).not.toMatch(/\[data-shell-safe-top\][\s\S]{0,80}padding-top/);
    expect(css).toContain("[data-sidebar=\"sidebar\"][data-mobile=\"true\"]");
    expect(css).toContain(".mobile-overlay-safe");
    expect(css).toContain(".mobile-overlay-chrome-flush");
    expect(css).toContain(".mobile-overlay-footer-flush");
    expect(css).toMatch(
      /\.mobile-overlay-safe\s+\.mobile-overlay-footer-flush[\s\S]{0,280}margin-left:\s*calc\(-1 \* max\(1rem, env\(safe-area-inset-left, 0px\)\)\)/,
    );
    expect(css).toMatch(
      /\.mobile-overlay-close \{[\s\S]*top:\s*calc\(var\(--mobile-overlay-top\) \+ 0\.5rem\)/,
    );
    expect(css).toMatch(/\.mobile-overlay-close \{[\s\S]*right:\s*0\.75rem/);
    expect(css).not.toMatch(
      /\.mobile-overlay-close \{[\s\S]*top:\s*calc\(var\(--mobile-overlay-top\) \+ 0\.25rem\)/,
    );
    expect(css).toContain("[data-mobile-status-scrim]");
    expect(css).toMatch(
      /\[data-mobile-status-scrim\][\s\S]{0,400}background-color:\s*var\(--shell-main-bg\)/,
    );
    expect(css).toMatch(/\[data-mobile-status-scrim\][\s\S]{0,400}backdrop-filter:\s*none/);
    expect(css).not.toMatch(/\[data-mobile-status-scrim\][\s\S]{0,400}backdrop-filter:\s*blur/);
    expect(css).toContain("[class*=\"backdrop-blur\"]");
    expect(css).toContain("backdrop-filter: none");
    expect(css).toMatch(/body\s*\{[^}]*background:\s*var\(--shell-main-bg\)/);
    expect(css).toContain("[data-shell-content-body]");
    expect(css).toMatch(/\[data-shell-content-body\]\s*\{[^}]*padding:\s*0\.75rem\s*!important/);
    expect(css).toContain("[data-shell-content-body] .rounded-xl");
    expect(css).toContain("[data-shell-content-body] .ui-card");
    expect(css).toContain("[data-shell-content-body] .org-chart-canvas");
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*:root \{[\s\S]*--shell-main-bg: #ffffff/,
    );
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*html\.dark \{[\s\S]*--shell-main-bg: #000000/,
    );
    expect(css).toContain("border-radius: 0");
    expect(css).not.toMatch(/\.ui-card,[\s\S]{0,80}border-radius: 1\.25rem/);
  });

  it("lässt NativeSelect auf iOS das Option-Label statt der value-ID zeigen", () => {
    const src = readFileSync(
      new URL("../../components/ui/native-select.tsx", import.meta.url),
      "utf8",
    );
    expect(src).not.toMatch(/appearance-none[^"]*select-none/);
  });

  it("hält den Home-Indikator stabil und stapelt oben keine zweite Notch-Lücke", () => {
    const css = readFileSync(new URL("../globals.css", import.meta.url), "utf8");
    expect(css).toContain("max(34px, env(safe-area-inset-bottom");
    expect(css).not.toContain("clamp(47px, env(safe-area-inset-top, 47px), 62px)");
    expect(css).not.toContain("max(env(safe-area-inset-top, 0px), 47px)");
    expect(css).toContain(".auth-viewport");
    expect(css).toContain(".auth-safe-frame");
    expect(css).toContain("html:has(.ui-installer-surface)");
    expect(css).not.toContain("max(26px, env(safe-area-inset-bottom");

    const scheme = readFileSync(
      new URL("../../lib/theme/app-color-scheme.ts", import.meta.url),
      "utf8",
    );
    expect(scheme).toContain('INSTALLER_CHROME_COLOR = "#020610"');
    expect(scheme).toContain("syncThemeColorMeta");
  });

  it("erzwingt für das Sidebar-Sheet kein Overlay-Padding am Panel-Rand", () => {
    const src = readFileSync(new URL("../../components/ui/sidebar.tsx", import.meta.url), "utf8");
    expect(src).toContain("!p-0");
    expect(src).toContain("!inset-y-0");
    expect(src).toContain("!right-auto");
    expect(src).toContain("MOBILE_SIDEBAR_SHEET_INNER_ATTR");
  });

  it("hebt den Tap-Highlight der Fußleiste auf und macht Sidebar-Zeilen 32px hoch", () => {
    const css = readFileSync(new URL("../globals.css", import.meta.url), "utf8");
    expect(css).toContain("[data-mobile-tab-bar]");
    expect(css).toContain("-webkit-tap-highlight-color: transparent");
    expect(css).toMatch(
      /\[data-phone-keyboard-open\] \.mobile-overlay-safe[\s\S]{0,80}padding-bottom:\s*0/,
    );
    expect(css).not.toMatch(
      /\[data-phone-keyboard-open\] \[data-mobile-chrome-dock\][\s\S]{0,80}display:\s*none/,
    );

    const sidebar = readFileSync(new URL("../../components/ui/sidebar.tsx", import.meta.url), "utf8");
    expect(sidebar).toContain("h-8 min-h-8");
    expect(sidebar).not.toContain("h-[44px] min-h-[44px]");
  });
});
