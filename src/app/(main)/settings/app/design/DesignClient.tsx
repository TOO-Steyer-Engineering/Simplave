"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import { mapErrorToMessage } from "@/lib/errors/mapError";
import {
  mergePersistPhase,
  SaveCommitButton,
  useDirtySerialized,
  useSaveFeedback,
} from "@/components/save-state";
import {
  saveCompanyThemeColors,
  type CompanyBranding,
} from "@/app/(main)/company/branding/actions";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import {
  getGuiScaleCssValue,
  GUI_SCALE_PROFILES,
  isGuiScaleProfile,
  type GuiScaleProfile,
} from "@/lib/design/gui-scale";
import { applyScrollbarsVisibilityToDocument } from "@/lib/design/scrollbars";
import {
  DEFAULT_APP_THEME_PRIMARY,
  DEFAULT_SHELL_SURFACE,
  effectiveThemeToDomPropertyMap,
  resolveEffectiveThemeFromPreviewInputs,
} from "@/lib/theme/effective-theme";

/** Snapshot-Baseline für Theme-Werte (für stabile Dirty-Prüfung nach Save). */
function themeToSerialized(b: CompanyBranding | null): string {
  return JSON.stringify({
    p: b?.primary_color ?? DEFAULT_APP_THEME_PRIMARY,
    s: b?.secondary_color ?? "",
    a: b?.accent_color ?? "",
    bg: b?.background_color ?? DEFAULT_SHELL_SURFACE,
    g: (b?.gui_scale as GuiScaleProfile) ?? "standard",
    sb: b?.show_scrollbars !== false,
  });
}

export function DesignClient({
  initialBranding,
}: {
  initialBranding: CompanyBranding | null;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [primaryColor, setPrimaryColor] = useState(
    initialBranding?.primary_color ?? DEFAULT_APP_THEME_PRIMARY
  );
  const [secondaryColor, setSecondaryColor] = useState(
    initialBranding?.secondary_color ?? ""
  );
  const [accentColor, setAccentColor] = useState(
    initialBranding?.accent_color ?? ""
  );
  const [backgroundColor, setBackgroundColor] = useState(
    initialBranding?.background_color ?? DEFAULT_SHELL_SURFACE
  );
  const [guiScale, setGuiScale] = useState<GuiScaleProfile>(
    initialBranding?.gui_scale ?? "standard"
  );
  const [showScrollbars, setShowScrollbars] = useState(
    initialBranding?.show_scrollbars !== false
  );
  const [saving, setSaving] = useState(false);

  /**
   * Gespeicherte Baseline: Nach erfolgreichem Save gilt dieser Stand als neue Wahrheit.
   * Verhindert, dass verspätete/verzögerte initialBranding-Props den Editor-State überschreiben
   * (Root-Cause des Rücksprungs: router.refresh() bringt teils alten Cache, der blind
   * den State zurücksetzte).
   */
  const savedBaselineRef = useRef<string | null>(null);

  /**
   * Props-Sync: Nur bei Erstinitialisierung (savedBaselineRef leer).
   * Kein blindes Überschreiben bei jedem Prop-Wechsel – das war die Ursache des Bugs.
   * Nach Save bleibt savedBaselineRef gesetzt; verspätete/verzögerte Props werden
   * ignoriert. Bei Navigation weg und zurück: Remount → ref neu → frischer Sync.
   */
  useEffect(() => {
    if (!initialBranding || savedBaselineRef.current !== null) return;
    setPrimaryColor(initialBranding.primary_color ?? DEFAULT_APP_THEME_PRIMARY);
    setSecondaryColor(initialBranding.secondary_color ?? "");
    setAccentColor(initialBranding.accent_color ?? "");
    setBackgroundColor(
      initialBranding.background_color ?? DEFAULT_SHELL_SURFACE
    );
    setGuiScale((initialBranding.gui_scale as GuiScaleProfile) ?? "standard");
    setShowScrollbars(initialBranding.show_scrollbars !== false);
  }, [initialBranding]);

  /**
   * Live-Vorschau: gleiche Property-Map wie SSR + DocumentThemeSync (inkl. GUI-Scale),
   * damit Shell, Tabs und Primär-Buttons identisch zur gespeicherten Kette reagieren.
   */
  useEffect(() => {
    const root = document.documentElement;
    const map = effectiveThemeToDomPropertyMap(
      resolveEffectiveThemeFromPreviewInputs(
        primaryColor,
        secondaryColor,
        accentColor,
        backgroundColor
      ),
      getGuiScaleCssValue(guiScale)
    );
    for (const [key, value] of Object.entries(map)) {
      root.style.setProperty(key, value);
    }
    applyScrollbarsVisibilityToDocument(root, showScrollbars);
  }, [
    primaryColor,
    secondaryColor,
    accentColor,
    backgroundColor,
    guiScale,
    showScrollbars,
  ]);

  /** Kein Cleanup: nach Save setzen Layout + DocumentThemeSync die Serverwerte erneut. */

  const initialSerialized = useMemo(
    () => themeToSerialized(initialBranding),
    [initialBranding]
  );

  const currentSerialized = useMemo(
    () =>
      JSON.stringify({
        p: primaryColor,
        s: secondaryColor,
        a: accentColor,
        bg: backgroundColor,
        g: guiScale,
        sb: showScrollbars,
      }),
    [
      primaryColor,
      secondaryColor,
      accentColor,
      backgroundColor,
      guiScale,
      showScrollbars,
    ]
  );

  const { phase: basePhase, commitSuccess } = useDirtySerialized(initialSerialized, currentSerialized);
  const buttonPhase = mergePersistPhase(basePhase, saving);

  async function handleSave() {
    setSaving(true);
    const payload = {
      primary_color: primaryColor,
      secondary_color: secondaryColor || undefined,
      accent_color: accentColor || undefined,
      background_color: backgroundColor || undefined,
      gui_scale: guiScale,
      show_scrollbars: showScrollbars,
    };
    const res = await saveCompanyThemeColors(payload);
    setSaving(false);
    if (res.ok) {
      savedBaselineRef.current = JSON.stringify({
        p: payload.primary_color,
        s: payload.secondary_color ?? "",
        a: payload.accent_color ?? "",
        bg: payload.background_color ?? DEFAULT_SHELL_SURFACE,
        g: payload.gui_scale,
        sb: payload.show_scrollbars,
      });
      commitSuccess();
      showPersistSuccess();
      router.refresh();
    } else {
      showPersistError(
        mapErrorToMessage(t, {
          error_code: res.error_code,
          error_message: res.error,
        })
      );
    }
  }

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-sm mb-1">
              {t("company.branding.colors.primary")}
            </label>
            <input
              type="color"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-10 w-full cursor-pointer overflow-hidden rounded-[5px] border p-0"
            />
            <input
              type="text"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="mt-1 w-full rounded-[5px] border px-2 py-1 text-sm font-mono dark:bg-gray-800"
            />
          </div>
          <div>
            <label className="block text-sm mb-1">
              {t("company.branding.colors.secondary")}
            </label>
            <input
              type="color"
              value={secondaryColor || "#000000"}
              onChange={(e) => setSecondaryColor(e.target.value)}
              className="h-10 w-full cursor-pointer overflow-hidden rounded-[5px] border p-0"
            />
            <input
              type="text"
              value={secondaryColor}
              onChange={(e) => setSecondaryColor(e.target.value)}
              placeholder={t("company.branding.colors.hexPlaceholder")}
              className="mt-1 w-full rounded-[5px] border px-2 py-1 text-sm font-mono dark:bg-gray-800"
            />
          </div>
          <div>
            <label className="block text-sm mb-1">
              {t("company.branding.colors.accent")}
            </label>
            <input
              type="color"
              value={accentColor || "#000000"}
              onChange={(e) => setAccentColor(e.target.value)}
              className="h-10 w-full cursor-pointer overflow-hidden rounded-[5px] border p-0"
            />
            <input
              type="text"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              placeholder={t("company.branding.colors.hexPlaceholder")}
              className="mt-1 w-full rounded-[5px] border px-2 py-1 text-sm font-mono dark:bg-gray-800"
            />
          </div>
          <div>
            <label className="block text-sm mb-1">
              {t("company.branding.colors.background")}
            </label>
            <input
              type="color"
              value={backgroundColor || DEFAULT_SHELL_SURFACE}
              onChange={(e) => setBackgroundColor(e.target.value)}
              className="h-10 w-full cursor-pointer overflow-hidden rounded-[5px] border p-0"
            />
            <input
              type="text"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              placeholder={t("company.branding.colors.hexPlaceholder")}
              className="mt-1 w-full rounded-[5px] border px-2 py-1 text-sm font-mono dark:bg-gray-800"
            />
          </div>
        </div>
      </section>

      <FieldGroup>
        <FieldSeparator />

        <FieldSet>
          <FieldLegend>{t("settings.design.guiScale.title")}</FieldLegend>
          <FieldDescription>{t("settings.design.guiScale.desc")}</FieldDescription>
          <RadioGroup
            value={guiScale}
            onValueChange={(value) => {
              if (isGuiScaleProfile(value)) setGuiScale(value);
            }}
            className="grid w-full gap-3 sm:grid-cols-3"
          >
            {GUI_SCALE_PROFILES.map((profile) => (
              <FieldLabel
                key={profile}
                htmlFor={`gui-scale-${profile}`}
                onClick={() => setGuiScale(profile)}
              >
                <Field orientation="horizontal">
                  <RadioGroupItem value={profile} id={`gui-scale-${profile}`} />
                  <FieldContent>
                    <FieldTitle>
                      {t(`settings.design.guiScale.profiles.${profile}`)}
                    </FieldTitle>
                    <FieldDescription>
                      {t(`settings.design.guiScale.profiles.${profile}Hint`)}
                    </FieldDescription>
                  </FieldContent>
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
        </FieldSet>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend>{t("settings.design.scrollbars.title")}</FieldLegend>
          <FieldDescription>{t("settings.design.scrollbars.desc")}</FieldDescription>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>{t("settings.design.scrollbars.enabled")}</FieldTitle>
              <FieldDescription>
                {t("settings.design.scrollbars.enabledHint")}
              </FieldDescription>
            </FieldContent>
            <Switch
              checked={showScrollbars}
              onCheckedChange={setShowScrollbars}
              aria-label={t("settings.design.scrollbars.enabled")}
            />
          </Field>
        </FieldSet>
      </FieldGroup>

      <SaveCommitButton phase={buttonPhase} type="button" onClick={handleSave} />
    </div>
  );
}
