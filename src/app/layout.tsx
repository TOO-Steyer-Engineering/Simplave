import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppUiProviders } from "@/components/ui/app-ui-providers";
import { ThemeColorSync } from "@/components/theme/ThemeColorSync";
import { colorSchemeInitScript } from "@/lib/theme/app-color-scheme";
import { RUNTIME_PUBLIC_CONFIG_WINDOW_KEY } from "@/lib/database/config";
import { getPublicDatabaseRuntimeConfig } from "@/lib/database/runtime.server";
import { BRAND_DESCRIPTION, BRAND_NAME } from "@/lib/brand";

const fontSans = Barlow({
  variable: "--font-barlow",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const fontHeading = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const fontMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

const APP_NAME = BRAND_NAME;
const APP_DESCRIPTION = BRAND_DESCRIPTION;

export const metadata: Metadata = {
  applicationName: APP_NAME,
  title: {
    default: APP_NAME,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  manifest: "/manifest.webmanifest",
  icons: {
    // Hell und dunkel vom Inhaber; der Browser wählt nach seinem Farbmodus.
    icon: [
      { url: "/FavIcon.svg", type: "image/svg+xml", media: "(prefers-color-scheme: light)" },
      { url: "/FavIcon-dark.svg", type: "image/svg+xml", media: "(prefers-color-scheme: dark)" },
    ],
    shortcut: ["/FavIcon.svg"],
    apple: [{ url: "/AppIcon.svg", sizes: "420x420", type: "image/svg+xml" }],
  },
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    // Opak: sonst legt iOS 26 Liquid Glass die Statusleiste über die
    // ersten Knöpfe und frosted sie. viewport-fit:cover bleibt für den Home-Indikator.
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(max-width: 767px) and (prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(max-width: 767px) and (prefers-color-scheme: dark)", color: "#000000" },
    { media: "(min-width: 768px) and (prefers-color-scheme: light)", color: "#f2f2f3" },
    { media: "(min-width: 768px) and (prefers-color-scheme: dark)", color: "#161b21" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const publicDatabaseConfig = await getPublicDatabaseRuntimeConfig();
  const runtimePayload = JSON.stringify({
    database: publicDatabaseConfig,
  }).replace(/</g, "\\u003c");

  return (
    <html
      lang="de"
      className={`${fontSans.variable} ${fontHeading.variable} ${fontMono.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased">
        <script
          dangerouslySetInnerHTML={{
            __html: colorSchemeInitScript(),
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.${RUNTIME_PUBLIC_CONFIG_WINDOW_KEY} = ${runtimePayload};`,
          }}
        />
        <ThemeColorSync />
        <AppUiProviders>{children}</AppUiProviders>
      </body>
    </html>
  );
}
