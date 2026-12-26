/**
 * Sidetree-Hauptkategorien: Untitled-UI-Duotone, gleiche Familie wie Sidebar-Submenus.
 */
import type { ComponentType } from "react";
import { SUBMENU_ICON_CLASS } from "@/lib/nav/sidebar-submenu-icons";
import { BookOpen01, Box, Building07, Calendar, CurrencyEuroCircle, Dataflow01, Folder, LayoutGrid01, LifeBuoy01, Mail01, Settings01, Star01, Sun, Target04, TrendUp01, User01, Users01 } from "@/components/icons/duotone";

type DuotoneIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

function wrapNavIcon(Icon: DuotoneIcon) {
  function NavSectionDuotoneIcon() {
    return <Icon className={SUBMENU_ICON_CLASS} aria-hidden />;
  }
  NavSectionDuotoneIcon.displayName = `NavIcon(${Icon.displayName ?? "Duotone"})`;
  return NavSectionDuotoneIcon;
}

/** Dashboard: Übersicht/Kacheln */
export const NavIconDashboard = wrapNavIcon(LayoutGrid01);

/** Alltag: Tagesroutinen */
export const NavIconAlltag = wrapNavIcon(Sun);

/** Projekte: Ordner */
export const NavIconProjects = wrapNavIcon(Folder);

/** Akquise / CRM: Pipeline */
export const NavIconCrm = wrapNavIcon(Target04);

/** Vertrieb: Angebot bis Rechnung */
export const NavIconSales = wrapNavIcon(TrendUp01);

/** Partner: Kunden, Lieferanten, Ansprechpartner */
export const NavIconPartners = wrapNavIcon(Users01);

/** Inventar / Lager: Paket */
export const NavIconInventory = wrapNavIcon(Box);

/** Finanzen: Euro */
export const NavIconFinance = wrapNavIcon(CurrencyEuroCircle);

/** Personalwesen */
export const NavIconPersonnel = wrapNavIcon(Users01);

/** Einsatz: Planung + Self-Service */
export const NavIconEinsatz = wrapNavIcon(Calendar);

/** Planung: Kalender */
export const NavIconPlanning = wrapNavIcon(Calendar);

/** Self-Service: Person */
export const NavIconSelfService = wrapNavIcon(User01);

/** Einstellungen */
export const NavIconSettings = wrapNavIcon(Settings01);

/** Unternehmen: Gebäude */
export const NavIconCompany = wrapNavIcon(Building07);

/** Dokumente / Ablage */
export const NavIconDocuments = wrapNavIcon(Folder);

/** Notizen */
export const NavIconNotes = wrapNavIcon(BookOpen01);

/** Favoriten */
export const NavIconFavorites = wrapNavIcon(Star01);

/** Automationen */
export const NavIconAutomations = wrapNavIcon(Dataflow01);

/** Hilfe & Support */
export const NavIconSupport = wrapNavIcon(LifeBuoy01);

/** Mail */
export const NavIconMail = wrapNavIcon(Mail01);
