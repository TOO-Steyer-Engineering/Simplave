import type { CSSProperties } from "react";
import type { Viewport } from "next";
import { cookies } from "next/headers";
import { I18nProvider } from "@/i18n/I18nProvider";
import { getServerTranslator } from "@/i18n/server";
import { InstallerSurfaceBackground } from "@/components/backgrounds/InstallerSurfaceBackground";
import { INSTALLER_SURFACE_BASE } from "@/components/backgrounds/grainient-config";
import { INSTALLER_CHROME_COLOR } from "@/lib/theme/app-color-scheme";
import { brandLogoCssVars } from "@/lib/theme/brand-logo-colors";
import { LOGIN_BRAND_COOKIE, loginBrandColors } from "@/lib/theme/login-brand";

export const viewport: Viewport = {
  themeColor: INSTALLER_CHROME_COLOR,
};

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { locale, messages } = await getServerTranslator();
  // Firmenfarbe des zuletzt aktiven Mandanten (Cookie aus der App), sonst Standard-Blau.
  const brandHex = (await cookies()).get(LOGIN_BRAND_COOKIE)?.value;
  const brand = loginBrandColors(brandHex);
  const brandStyle = brand
    ? ({
        "--installer-cta-bg": brand.ctaBg,
        "--installer-cta-bg-hover": brand.ctaBgHover,
        "--installer-cta-border": brand.ctaBgHover,
        "--installer-cta-border-hover": brand.ctaBgHover,
        "--installer-cta-fg": brand.ctaFg,
        "--installer-link": brand.link,
      } as CSSProperties)
    : {};

  return (
    <I18nProvider locale={locale} messages={messages}>
      <div
        className="ui-installer-surface auth-viewport relative flex flex-col overflow-hidden text-white"
        style={{
          backgroundColor: brand?.color3 ?? INSTALLER_SURFACE_BASE,
          ...brandStyle,
          // Logo-Farben (Wortmarke, Marke) wie in der App.
          ...(brandLogoCssVars(brandHex) as CSSProperties),
        }}
      >
        <InstallerSurfaceBackground colors={brand} />
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </div>
    </I18nProvider>
  );
}
