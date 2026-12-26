/**
 * Einheitliche Layout- und Formular-Klassen für shadcn-Dialoge (Create / Edit).
 * Referenz-Doku: `00_Entwicklung/ui/MODAL_DIALOG_PATTERN.md`
 * Goldstandard-Implementierung: `ProjectCreateDialog.tsx`
 */

/** Marker in `formDialogContentClass` — erkennt Form-Shell in `DialogContent` für Vollbild-Layout. */
export const FORM_DIALOG_SHELL_MARKER = "form-dialog-shell";

/** Vollbild auf `group/dialog` (data-fullscreen am Popup). */
export const dialogActiveFullscreenGroupClass =
  "group-data-[fullscreen=true]/dialog:!flex group-data-[fullscreen=true]/dialog:!flex-col group-data-[fullscreen=true]/dialog:!h-[calc(100svh-2rem)] group-data-[fullscreen=true]/dialog:!max-h-[calc(100svh-2rem)] group-data-[fullscreen=true]/dialog:min-h-0 group-data-[fullscreen=true]/dialog:!overflow-hidden group-data-[fullscreen=true]/dialog:!w-[calc(100vw-2rem)] group-data-[fullscreen=true]/dialog:!max-w-[calc(100vw-2rem)]";

/**
 * Vollbild-Override auf dem Popup (nach `className`, mit !important).
 * Gilt für alle Dialoge — unabhängig von Form-/View-Shell.
 */
export const dialogActiveFullscreenClass =
  "!flex !flex-col !h-[calc(100svh-2rem)] !max-h-[calc(100svh-2rem)] min-h-0 !overflow-hidden !w-[calc(100vw-2rem)] !max-w-[calc(100vw-2rem)]";

/** @deprecated Alias — bitte `dialogActiveFullscreenClass` verwenden. */
export const formDialogActiveFullscreenClass = dialogActiveFullscreenClass;

/**
 * Einheitliche Referenzgröße aller Modal-Dialoge im Projekt (fest, nicht inhaltsabhängig).
 * Breite ~896 px, Höhe min(90vh, 720px). Vollbild via `dialogActiveFullscreenGroupClass`.
 */
export const modalDialogSizeClass =
  "h-[min(90vh,720px)] max-h-[min(90vh,720px)] min-h-0 w-full max-w-[calc(100%-2rem)] sm:max-w-[min(56rem,calc(100vw-2rem))]";

/** Form-/Create-/Edit-Dialoge (Goldstandard-Shell). */
export const formDialogContentClass =
  `${FORM_DIALOG_SHELL_MARKER} flex flex-col !overflow-hidden ${modalDialogSizeClass} ${dialogActiveFullscreenGroupClass}`;

/** Alias — gleiche Shell wie `formDialogContentClass`. */
export const modalDialogContentClass = formDialogContentClass;

/** @deprecated Alias — Nested-Dialoge nutzen dieselbe Größe wie Haupt-Modals. */
export const formDialogNestedContentClass = formDialogContentClass;

/** View-/Read-only-Dialoge (p-0, Header/Body/Footer mit eigenem Padding). */
export const modalDialogViewContentClass =
  `flex flex-col gap-0 !overflow-hidden p-0 ${modalDialogSizeClass} ${dialogActiveFullscreenGroupClass}`;

/** View-Dialog-Body: äußere Shell (kein Scroll). */
export const financeViewDialogBodyOuterClass =
  "flex min-h-0 flex-1 flex-col overflow-hidden px-7 py-6 sm:px-8 sm:py-8";

/** Scroll-Container im Modal-Body. Nur senkrecht — overflow-y-auto allein macht overflow-x: auto. */
export const modalDialogBodyScrollClass =
  "min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain";

/**
 * Innere Spalte: Inhalt oben ausgerichtet, damit kurze Dialoge nicht
 * als gequetschter Block in der Mitte wirken. Bei Überlauf scrollt der Parent.
 */
export const modalDialogBodyInnerClass =
  "flex min-h-full min-w-0 w-full max-w-full flex-col justify-start gap-8";

/** Prominenter Primär-CTA im Modal (shadcn `variant="default" size="sm"`). */
export const modalDialogPrimaryCtaClass =
  "h-12 w-full gap-2.5 text-sm font-medium sm:h-14 sm:text-base";

/** 2-Spalten-Raster ab lg (Felder untereinander auf schmalen Viewports). */
export const formDialogGridClass = "grid gap-6 lg:grid-cols-2";

/** Datumspaar (Start/Ende) — immer nebeneinander, volle Rasterbreite. */
export const formDialogDatePairClass = "col-span-full grid gap-6 sm:grid-cols-2";

/** Label + Control vertikal (shadcn Label + Input/Select). */
export const formDialogFieldStackClass = "space-y-1.5";

/** Zwei Felder nebeneinander innerhalb einer Sektion. */
export const formDialogPairClass = "grid gap-6 sm:grid-cols-2";

/**
 * 2-Spalten-Split für Karten/Listen im Dialog-Vollbild.
 * Parent: `DialogContent` mit `group/dialog` + `data-fullscreen="true"`.
 */
export const formDialogFullscreenSplitClass =
  "group-data-[fullscreen=true]/dialog:grid group-data-[fullscreen=true]/dialog:grid-cols-2 group-data-[fullscreen=true]/dialog:items-start group-data-[fullscreen=true]/dialog:gap-4 group-data-[fullscreen=true]/dialog:space-y-0";

/** Volle Breite innerhalb des Vollbild-Splits (z. B. „Hinzufügen“-Button). */
export const formDialogFullscreenSplitSpanClass =
  "group-data-[fullscreen=true]/dialog:col-span-2";

/** Feld-Raster innerhalb einer Sektion im Vollbild (2 Spalten). */
export const formDialogFullscreenFieldGridClass =
  "group-data-[fullscreen=true]/dialog:grid group-data-[fullscreen=true]/dialog:grid-cols-2 group-data-[fullscreen=true]/dialog:items-start group-data-[fullscreen=true]/dialog:gap-x-6 group-data-[fullscreen=true]/dialog:gap-y-3 group-data-[fullscreen=true]/dialog:space-y-0";

/** Sektions-Karte im Vollbild (Firma, Klassifikation, …). */
export const formDialogFullscreenSectionCardClass =
  "group-data-[fullscreen=true]/dialog:rounded-lg group-data-[fullscreen=true]/dialog:border group-data-[fullscreen=true]/dialog:border-[var(--shell-border-strong)] group-data-[fullscreen=true]/dialog:p-4";

/** Scrollbarer Formular-Inhalt zwischen Header und Footer (innerhalb `ModalDialogBody`). */
export const formDialogBodyClass =
  "flex w-full flex-col gap-6";

/** Abstand für zusätzliche Sektionen unter dem Haupt-Raster. */
export const formDialogSectionClass = "mt-6";

/**
 * Form-Spalte zwischen Header und Footer.
 * Kein overflow-hidden — sonst clippt die Form den Footer-Bleed (`-mx-5 -mb-5`).
 */
export const formDialogFormClass = "flex min-h-0 min-w-0 flex-1 flex-col";

/** Footer in Scroll-Formularen: am unteren Rand der Form-Spalte, Button-Gaps. */
export const formDialogFooterClass = "mt-auto shrink-0 gap-2 sm:gap-3";

/** Installer-Modal: Flex-Spalte zwischen Header und Footer (Log füllt Rest im Vollbild). */
export const installerDialogBodyLayoutClass =
  "flex min-h-0 flex-1 flex-col gap-5 overflow-hidden text-sm";

/**
 * Installer-Modal: scrollbarer oberer Inhalt.
 * `overflow-x-hidden` ist nötig: `overflow-y-auto` allein lässt die Karte
 * in der Flex-Spalte über die folgende Sektion zeichnen.
 */
export const installerDialogBodyScrollClass =
  "min-h-0 min-w-0 shrink space-y-5 overflow-x-hidden overflow-y-auto overscroll-contain";

/** Vertikales Label + Control (Alternative zu shadcn `Field`). */
export const formDialogFieldClass = "flex flex-col gap-1 text-sm";

/** Volle Rasterbreite (Kunde, Belegnummer, Betreff) — nicht in einer `lg:grid-cols-2`-Hälfte. */
export const formDialogFieldFullClass = `${formDialogFieldClass} lg:col-span-2`;

/** Feld-Label-Text im Formular-Dialog. */
export const formDialogFieldLabelClass = "font-medium";

/** Control-Schrift wie Input/Textarea/NativeSelect/DatePicker (Phone 16px). */
export { formControlTypographyClass } from "@/lib/ui/form-control-typography";

/**
 * Form-Body mit Abschlussfeld: Raster in Inhaltsgröße, Notizen füllen die Restfläche.
 * Kein `flex-1` am Raster — sonst wird die letzte Zeile (Währung/Datum) abgeschnitten.
 * Nicht in `ModalDialogBody` (dessen Scroll-Inner macht `flex-1` unwirksam).
 * Ring-Puffer (`p-1`) liegt auf Raster/Slot, nicht auf dieser Hülle.
 */
export const formDialogFillBodyClass =
  "flex min-h-0 min-w-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto";

export const formDialogFillGridScrollClass =
  "min-h-0 min-w-0 shrink-0 overflow-x-hidden p-1";

export const formDialogFillSlotClass = "flex min-h-0 min-w-0 flex-1 flex-col p-1";

/**
 * Abschlussfeld (z. B. Notizen) füllt die Restfläche unter dem Raster.
 * Parent: `formDialogFillSlotClass`.
 */
export const formDialogFillFieldClass = `${formDialogFieldClass} min-h-0 flex-1`;

/** Restflächen-Textarea — nicht `field-sizing-content`, ohne Höhenkappe. */
export const formDialogFillTextareaClass =
  "min-h-16 flex-1 field-sizing-fixed resize-none overflow-y-auto";

/**
 * Nur Layout-Klassen für `NativeSelect`-Wrapper (`className`-Prop).
 * Border/Padding liegen am inneren `<select>` — niemals am Wrapper setzen.
 */
export const formDialogControlClass = "w-full";

/**
 * Einspaltiges Feld-Raster (schmale Dialoge, z. B. Belegscan max-w-lg).
 */
export const formDialogSingleColumnClass = "grid grid-cols-1 gap-4 lg:grid-cols-1";

/**
 * Gleiche Rand-/Flächenfarbe wie shadcn `Input` für Select-, DatePicker- und Combobox-Trigger.
 */
export const formDialogTriggerSurfaceClass =
  "border-input bg-transparent hover:bg-transparent dark:bg-input/30 dark:hover:bg-input/30";

/**
 * Explizite Feldkante in Create-Leisten. `border-input` allein kann auf der
 * Sheet-Fläche (`bg-popover`) gegen die globale `* { border-border }` verlieren.
 */
export const formSheetControlClass = "!border-[color:var(--input)]";

/** Layout + einheitliche Trigger-Oberfläche in Dialog-Formularen. */
export const formDialogFieldClassName = `${formDialogControlClass} ${formDialogTriggerSurfaceClass}`;

/** @deprecated Alias — bitte `formDialogContentClass` verwenden. */
export const financePartyDialogContentClass = formDialogContentClass;

/** @deprecated Alias */
export const financePartyDialogBodyClass = formDialogBodyClass;

/** @deprecated Alias */
export const financePartyDialogGridClass = formDialogGridClass;

/** @deprecated Alias */
export const financePartyDialogSectionClass = formDialogSectionClass;

/** @deprecated Alias */
export const financePartyDialogFooterClass = formDialogFooterClass;
