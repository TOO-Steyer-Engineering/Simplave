"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronsUpDown,
  LogOut,
  MoonIcon,
  Settings,
  SunIcon,
  Upload,
} from "lucide-react";
import { logoutAction } from "@/app/(main)/actions/logout";
import { setLocaleOverrideAction } from "@/app/(main)/actions/localeOverride";
import { uploadUserAvatar } from "@/app/(main)/actions/user-avatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { FLAG_LOCALES, type FlagLocale } from "@/components/system/FlagIcon";
import { useI18n } from "@/i18n/I18nProvider";
import { AVATAR_ALLOWED_MIME, AVATAR_MAX_BYTES } from "@/lib/user-avatar/limits";
import { resolveAvatarUploadError } from "@/lib/user-avatar/resolve-avatar-upload-error";
import { Routes } from "@/lib/routes";
import {
  APP_THEME_STORAGE_KEY,
  applyColorSchemeToDocument,
  DEFAULT_APP_COLOR_SCHEME,
  readStoredColorScheme,
  resolveColorScheme,
  writeColorSchemeCookie,
  type AppColorScheme,
} from "@/lib/theme/app-color-scheme";
import { useIsMobile } from "@/hooks/use-mobile";
import { sidebarUserDisplayName, sidebarUserInitials } from "@/lib/hr/sidebar-user-display-name";
import { cn } from "@/lib/utils";

const AVATAR_ERROR_CLEAR_MS = 6000;

const LABEL_COLLAPSE_HIDE = "truncate group-data-[collapsible=icon]:hidden";

const LOCALE_LABELS: Record<FlagLocale, string> = {
  de: "Deutsch",
  en: "English",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  nl: "Nederlands",
  pl: "Polski",
  ru: "Русский",
};

function getLangCode(locale: string): FlagLocale {
  const lower = (locale || "").toLowerCase();
  for (const candidate of FLAG_LOCALES) {
    if (lower.startsWith(candidate)) return candidate;
  }
  return "de";
}

function UserAvatar({
  avatarUrl,
  initials,
  className,
}: {
  avatarUrl?: string | null;
  initials: string;
  className?: string;
}) {
  const rounded = className?.includes("rounded-full") ? "rounded-full" : "rounded-lg";
  return (
    <Avatar className={cn("size-8", rounded, className)}>
      {avatarUrl ? <AvatarImage src={avatarUrl} alt="" className={cn(rounded, "object-cover")} /> : null}
      <AvatarFallback className={cn(rounded, "text-xs font-medium")}>{initials}</AvatarFallback>
    </Avatar>
  );
}

type SidebarUserFooterProps = {
  userEmail: string | undefined;
  userDisplayName?: string | null;
  userAvatarUrl?: string | null;
  currentLocale?: string;
  placement?: "footer" | "header" | "rail" | "launcher";
  labels?: {
    account?: string;
    settings?: string;
    logout?: string;
    theme?: string;
    language?: string;
    uploadAvatar?: string;
  };
  triggerClassName?: string;
};

export function SidebarUserFooter({
  userEmail,
  userDisplayName,
  userAvatarUrl: initialAvatarUrl,
  currentLocale = "de",
  placement = "footer",
  labels,
  triggerClassName,
}: SidebarUserFooterProps) {
  const router = useRouter();
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [theme, setTheme] = React.useState<AppColorScheme>(DEFAULT_APP_COLOR_SCHEME);
  const [avatarUrl, setAvatarUrl] = React.useState<string | null | undefined>(initialAvatarUrl);
  const [avatarUploading, setAvatarUploading] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = React.useState(false);
  const [localePending, startLocaleTransition] = React.useTransition();
  const currentLang = getLangCode(currentLocale);

  React.useEffect(() => {
    setAvatarUrl(initialAvatarUrl);
  }, [initialAvatarUrl]);

  React.useEffect(() => {
    if (!avatarError) return;
    const timer = window.setTimeout(() => setAvatarError(null), AVATAR_ERROR_CLEAR_MS);
    return () => window.clearTimeout(timer);
  }, [avatarError]);

  React.useEffect(() => {
    const initial = resolveColorScheme(readStoredColorScheme());
    setTheme(initial);
    applyColorSchemeToDocument(initial);
    writeColorSchemeCookie(initial);
  }, []);

  const toggleTheme = React.useCallback(() => {
    const next: AppColorScheme = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem(APP_THEME_STORAGE_KEY, next);
    writeColorSchemeCookie(next);
    applyColorSchemeToDocument(next);
  }, [theme]);

  const handleLocaleSelect = React.useCallback(
    (locale: FlagLocale) => {
      if (locale === currentLang || localePending) return;
      startLocaleTransition(async () => {
        await setLocaleOverrideAction(locale);
        router.refresh();
      });
    },
    [currentLang, localePending, router],
  );

  const handleAvatarChange = React.useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;

      setAvatarError(null);

      if (!AVATAR_ALLOWED_MIME.includes(file.type as (typeof AVATAR_ALLOWED_MIME)[number])) {
        setAvatarError(resolveAvatarUploadError(t, "INVALID_FILE_TYPE"));
        setAccountMenuOpen(true);
        return;
      }
      if (file.size > AVATAR_MAX_BYTES) {
        setAvatarError(resolveAvatarUploadError(t, "FILE_TOO_LARGE"));
        setAccountMenuOpen(true);
        return;
      }

      setAvatarUploading(true);
      try {
        const fd = new FormData();
        fd.append("avatar", file);
        const res = await uploadUserAvatar(fd);
        if (res.ok) {
          setAvatarUrl(res.avatarUrl);
          setAvatarError(null);
          router.refresh();
        } else {
          const message = resolveAvatarUploadError(t, res);
          setAvatarError(message);
          setAccountMenuOpen(true);
        }
      } catch (err) {
        setAvatarError(resolveAvatarUploadError(t, err instanceof Error ? err : "UPLOAD_FAILED"));
        setAccountMenuOpen(true);
      } finally {
        setAvatarUploading(false);
      }
    },
    [router, t],
  );

  const displayName = sidebarUserDisplayName({
    displayName: userDisplayName,
    email: userEmail,
  });
  const initials = sidebarUserInitials(displayName);
  const uploadLabel = labels?.uploadAvatar ?? t("nav.account.uploadAvatar");
  const avatarHoverLabel = avatarError ?? uploadLabel;
  const isHeader = placement === "header";
  const isRail = placement === "rail";
  const isLauncher = placement === "launcher";
  const avatarOnly = isHeader || isRail;
  const triggerId = isHeader ? "shell-header-user-menu-trigger" : "sidebar-user-menu-trigger";

  return (
    <SidebarMenu className={avatarOnly ? "w-auto" : undefined}>
      <SidebarMenuItem className={avatarOnly ? "w-auto" : undefined}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={(e) => void handleAvatarChange(e)}
        />
        <DropdownMenu
          open={accountMenuOpen}
          onOpenChange={(open) => {
            setAccountMenuOpen((prev) => (prev === open ? prev : open));
          }}
        >
          <DropdownMenuTrigger
            id={triggerId}
            aria-label={displayName}
            render={
              <SidebarMenuButton
                size={avatarOnly ? "default" : "lg"}
                tooltip={displayName}
                className={cn(
                  isHeader
                    ? "size-8 justify-center overflow-visible rounded-full border border-transparent bg-transparent p-0 shadow-none hover:bg-transparent"
                    : isRail
                      ? "size-10 justify-center overflow-visible rounded-full border border-transparent bg-transparent p-0 shadow-none"
                    : cn(
                        "data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground",
                        triggerClassName,
                      ),
                )}
              />
            }
          >
            <UserAvatar
              avatarUrl={avatarUrl}
              initials={initials}
              className={avatarOnly ? "size-8 rounded-full" : undefined}
            />
            {avatarOnly ? null : (
              <>
                <div className={cn("grid min-w-0 flex-1 text-left text-sm leading-tight", LABEL_COLLAPSE_HIDE)}>
                  <span className="truncate font-semibold">{displayName}</span>
                </div>
                <ChevronsUpDown
                  className={cn("ml-auto size-4 shrink-0", LABEL_COLLAPSE_HIDE)}
                  aria-hidden="true"
                />
              </>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[--radix-popper-anchor-width] min-w-56 rounded-lg"
            align="end"
            side={isHeader ? "bottom" : "top"}
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <button
                    type="button"
                    disabled={avatarUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      "group/avatar-btn relative shrink-0 overflow-hidden rounded-lg border-0 bg-transparent p-0",
                      avatarError &&
                        "ring-2 ring-destructive ring-offset-1 ring-offset-popover",
                    )}
                    aria-label={avatarHoverLabel}
                    title={avatarHoverLabel}
                  >
                    <UserAvatar avatarUrl={avatarUrl} initials={initials} />
                    <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45 opacity-0 transition-opacity group-hover/avatar-btn:opacity-100">
                      <Upload className="size-4 text-white" aria-hidden="true" />
                    </span>
                  </button>
                  <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{displayName}</span>
                    {avatarError ? (
                      <span className="truncate text-xs text-destructive">{avatarError}</span>
                    ) : null}
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {FLAG_LOCALES.map((locale) => (
                <DropdownMenuItem
                  key={locale}
                  disabled={localePending}
                  data-active={locale === currentLang ? true : undefined}
                  onClick={() => handleLocaleSelect(locale)}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span>{LOCALE_LABELS[locale]}</span>
                    {locale === currentLang ? (
                      <span className="text-xs text-muted-foreground">
                        {labels?.language ?? "Sprache"}
                      </span>
                    ) : null}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {!isMobile && !isLauncher ? (
                <DropdownMenuItem render={<Link href={Routes.settings.app.locale} />}>
                  <Settings aria-hidden="true" />
                  {labels?.settings ?? "Einstellungen"}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onClick={toggleTheme}>
                {theme === "light" ? (
                  <MoonIcon aria-hidden="true" />
                ) : (
                  <SunIcon aria-hidden="true" />
                )}
                {labels?.theme ?? "Design"}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <form action={logoutAction} className="contents">
                <DropdownMenuItem
                  variant="destructive"
                  nativeButton
                  render={<button type="submit" className="w-full" />}
                >
                  <LogOut aria-hidden="true" />
                  {labels?.logout ?? "Abmelden"}
                </DropdownMenuItem>
              </form>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
