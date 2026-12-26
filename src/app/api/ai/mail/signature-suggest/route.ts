import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { callMailLlm, MailAiUnavailableError } from "@/lib/mail/ai/llm-call";
import { buildAtlasSignatureDesigns } from "@/lib/mail/atlas-signature-designs";
import {
  buildAtlasSignatureFooters,
  resolveSignatureCountryName,
  signatureLegalName,
  type AtlasSignatureFooterCopy,
} from "@/lib/mail/atlas-signature-footers";
import {
  ATLAS_SIGNATURE_DESIGN_JSON_SCHEMA,
  ATLAS_SIGNATURE_FOOTER_JSON_SCHEMA,
  clipInstruction,
  normalizeDesignSuggestions,
  normalizeFooterSuggestions,
  parseJsonPayload,
  pickKnownPlaceholders,
  signatureDesignSuggestPrompt,
  signatureFooterSuggestPrompt,
  signatureSuggestSystemPrompt,
  type AtlasSignatureSuggestKind,
} from "@/lib/mail/atlas-signature-suggest";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const KINDS: AtlasSignatureSuggestKind[] = ["designs", "footers"];

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as {
    kind?: AtlasSignatureSuggestKind;
    instruction?: string | null;
    placeholders?: Record<string, string>;
    locale?: string;
  } | null;

  if (!body?.kind || !KINDS.includes(body.kind)) {
    return NextResponse.json({ error: "valid kind required" }, { status: 400 });
  }

  const placeholders = pickKnownPlaceholders(body.placeholders ?? {});
  const instruction = clipInstruction(body.instruction);
  const locale = (body.locale ?? "de").slice(0, 12);

  try {
    if (body.kind === "designs") {
      const fallback = buildAtlasSignatureDesigns(placeholders);
      const raw = await callMailLlm({
        system: signatureSuggestSystemPrompt(),
        user: signatureDesignSuggestPrompt({ placeholders, instruction, locale }),
        jsonSchema: ATLAS_SIGNATURE_DESIGN_JSON_SCHEMA,
        jsonSchemaName: "atlas_signature_designs",
        maxTokens: 2800,
        temperature: instruction ? 0.35 : 0.55,
      });
      const next = normalizeDesignSuggestions(parseJsonPayload(raw), fallback);
      return NextResponse.json({
        variants: next.map((item) => ({
          id: item.id,
          label: item.label,
          html: item.templateHtml,
        })),
      });
    }

    const fields = signatureLegalName(placeholders);
    const country = resolveSignatureCountryName(fields.countryCode, locale);
    const copy: AtlasSignatureFooterCopy = {
      legalTitle: locale.startsWith("en") ? "Legal Information" : "Rechtliche Hinweise",
      confidentialityTitle: locale.startsWith("en")
        ? "Confidentiality notice"
        : "Vertraulichkeitshinweis",
      confidentialityBody: locale.startsWith("en")
        ? "This email and any attachments may contain confidential or legally privileged information and are intended only for the named recipients."
        : "Diese E-Mail und alle Anhänge können vertrauliche oder rechtlich geschützte Informationen enthalten und sind nur für die genannten Empfänger bestimmt.",
      legalLead: fields.name
        ? `${fields.name} handelt als ${fields.legalName}`
        : "",
      legalCountry: country ? `ein eingetragenes Unternehmen in ${country}` : "",
      legalBin: fields.businessId
        ? `unter der Registriernummer (BIN) ${fields.businessId}`
        : "",
      legalClose: locale.startsWith("en")
        ? "All commercial activities, communication and contracts use this registration."
        : "Sämtliche geschäftlichen Tätigkeiten, Kommunikation und Vertragsbeziehungen erfolgen unter dieser Registrierung.",
    };
    const fallback = buildAtlasSignatureFooters(copy);
    const raw = await callMailLlm({
      system: signatureSuggestSystemPrompt(),
      user: signatureFooterSuggestPrompt({
        placeholders,
        instruction,
        locale,
        legalFacts: { ...fields, country },
      }),
      jsonSchema: ATLAS_SIGNATURE_FOOTER_JSON_SCHEMA,
      jsonSchemaName: "atlas_signature_footers",
      maxTokens: 1800,
      temperature: instruction ? 0.3 : 0.45,
    });
    const next = normalizeFooterSuggestions(parseJsonPayload(raw), fallback);
    return NextResponse.json({
      variants: next.map((item) => ({
        id: item.id,
        label: item.label,
        html: item.templateHtml,
      })),
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "LLM returned invalid JSON" }, { status: 502 });
    }
    const status = error instanceof MailAiUnavailableError ? 503 : 500;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ai failed" },
      { status },
    );
  }
}
