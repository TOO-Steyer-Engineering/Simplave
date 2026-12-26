"use client";

import { useMemo, useState } from "react";

import { MailSignatureTemplateCard } from "@/components/company/MailSignatureTemplateCard";
import { AtlasSignatureDesignPicker } from "@/components/mail/AtlasSignatureDesignPicker";
import { AtlasSignatureFooterPicker } from "@/components/mail/AtlasSignatureFooterPicker";
import {
  MailSignatureClient,
  type PersonalSignatureDraft,
} from "@/app/(main)/settings/app/mail-signature/MailSignatureClient";
import type { PersonalSignature } from "@/app/(main)/settings/app/mail-signature/actions";
import type { MailSignatureTemplate } from "@/app/(main)/company/branding/signature-actions";
import type { AtlasSignatureDesignId } from "@/lib/mail/atlas-signature-designs";
import {
  applyAtlasSignatureFooter,
  type AtlasSignatureFooterId,
} from "@/lib/mail/atlas-signature-footers";
import { applySignatureFieldOverrides } from "@/lib/mail/signature-placeholders";

/**
 * Hält Vorlage und persönliche Felder in einem Draft, damit die eine
 * Vorschau live mitläuft — ohne zweite, identische Vorschau unten.
 */
export function MailSignatureEditorClient({
  template,
  personal,
}: {
  template: MailSignatureTemplate | null;
  personal: PersonalSignature;
}) {
  const [draft, setDraft] = useState<PersonalSignatureDraft>({
    personalBlockHtml: personal.personalBlockHtml,
    jobTitle: personal.jobTitle,
    department: personal.department,
    phone: personal.phone,
    mobile: personal.mobile,
  });
  const [selectedDesign, setSelectedDesign] = useState<AtlasSignatureDesignId | null>(null);
  const [selectedFooter, setSelectedFooter] = useState<AtlasSignatureFooterId | null>(null);
  const [designHtml, setDesignHtml] = useState<string | null>(null);
  const [footerHtml, setFooterHtml] = useState("");
  const [appliedTemplateHtml, setAppliedTemplateHtml] = useState<string | null>(null);
  const [appliedPersonalHtml, setAppliedPersonalHtml] = useState<string | null>(null);

  function commit(nextDesignHtml: string | null, nextFooterHtml: string) {
    const base = nextDesignHtml ?? template?.templateHtml ?? personal.personalBlockHtml;
    const combined = applyAtlasSignatureFooter(base, nextFooterHtml);
    if (template) setAppliedTemplateHtml(combined);
    else setAppliedPersonalHtml(combined);
  }

  const placeholders = useMemo(
    () =>
      applySignatureFieldOverrides(
        template?.placeholders ?? personal.placeholders,
        draft,
        personal.hrDefaults,
      ),
    [template?.placeholders, personal.placeholders, personal.hrDefaults, draft],
  );

  return (
    <div className="space-y-8">
      <AtlasSignatureDesignPicker
        placeholders={placeholders}
        personalBlockHtml={draft.personalBlockHtml}
        selectedId={selectedDesign}
        onPick={(id, html) => {
          setSelectedDesign(id);
          setDesignHtml(html);
          commit(html, footerHtml);
        }}
      />
      <AtlasSignatureFooterPicker
        placeholders={placeholders}
        selectedId={selectedFooter}
        onPick={(id, html) => {
          setSelectedFooter(id);
          setFooterHtml(html);
          commit(designHtml, html);
        }}
      />
      {template ? (
        <MailSignatureTemplateCard
          initial={template}
          livePlaceholders={placeholders}
          livePersonalBlockHtml={draft.personalBlockHtml}
          applyTemplateHtml={appliedTemplateHtml}
        />
      ) : null}
      <MailSignatureClient
        initial={personal}
        hidePreview={Boolean(template)}
        onDraftChange={setDraft}
        applyPersonalHtml={appliedPersonalHtml}
      />
    </div>
  );
}
