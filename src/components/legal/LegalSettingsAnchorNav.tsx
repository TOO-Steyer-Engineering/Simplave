"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { StickySectionAnchorNav } from "@/components/ui/sticky-section-anchor-nav";
import { useT } from "@/i18n/useT";
import {
  LEGAL_SETTINGS_ANCHORS,
  type LegalSettingsAnchorId,
} from "@/lib/legal/legal-settings-anchors";

function scrollToLegalAnchor(id: LegalSettingsAnchorId) {
  const hash = `#${id}`;
  if (window.location.hash !== hash) {
    window.history.replaceState(null, "", hash);
  }
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Sticky Anker-Leiste für die konsolidierte Rechtsseite. */
export function LegalSettingsAnchorNav() {
  const t = useT();
  const [active, setActive] = useState<LegalSettingsAnchorId>("about");

  useEffect(() => {
    const sections = LEGAL_SETTINGS_ANCHORS.map((a) => document.getElementById(a.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const id = visible[0]?.target.id as LegalSettingsAnchorId | undefined;
        if (id && LEGAL_SETTINGS_ANCHORS.some((a) => a.id === id)) {
          setActive(id);
        }
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0.1, 0.25, 0.5] },
    );
    for (const el of sections) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (LEGAL_SETTINGS_ANCHORS.some((a) => a.id === hash)) {
      requestAnimationFrame(() => scrollToLegalAnchor(hash as LegalSettingsAnchorId));
    }
  }, []);

  function handleAnchorClick(event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>, id: string) {
    event.preventDefault();
    const anchorId = id as LegalSettingsAnchorId;
    setActive(anchorId);
    scrollToLegalAnchor(anchorId);
  }

  return (
    <StickySectionAnchorNav
      anchors={LEGAL_SETTINGS_ANCHORS.map((a) => ({ id: a.id, label: t(a.labelKey) }))}
      activeId={active}
      ariaLabel={t("legal.settings.navAriaLabel")}
      onAnchorClick={handleAnchorClick}
    />
  );
}
