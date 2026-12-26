/**
 * Interaktiver KI-Chat fuer das schwebende Assistenz-Widget.
 *
 * Datensouveraenitaet:
 *   - Es wird ausschliesslich das lokal/intern konfigurierte LLM angesprochen
 *     (Egress-Guard via isInternalLlmHost). Endpoint/Modell verlassen nie den Server.
 *   - Nur fuer authentifizierte Nutzer.
 *   - Antwort wird als Klartext-Stream (Token fuer Token) an den Browser gereicht,
 *     damit sich der Chat fluessig anfuehlt.
 *
 * Diese Route fuehrt KEINE Unternehmensdaten in den Prompt ein (kein DB-Zugriff);
 * der Assistent hilft bei Fragen, Erklaerungen und Formulierungen. Spaeter koennte
 * man hier RLS-gefilterte, redigierte Kontexte ergaenzen.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getAiRuntimeConfig, isInternalLlmHost } from "@/lib/ai/ai-config";
import { buildTenantChatContext } from "@/lib/ai/chat-context";
import {
  buildFinanceRowContextSystemBlock,
  FINANCE_ROW_EXPLAIN_SYSTEM,
} from "@/lib/ai/prompts/finance-row-explain";
import { parseFinanceRowAiContext } from "@/lib/finance/finance-row-ai-context";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_MESSAGES = 12;
const MAX_CHARS_PER_MESSAGE = 4000;
const CHAT_UPSTREAM_TIMEOUT_MS = 90_000;
const CHAT_MAX_OUTPUT_TOKENS = 1_200;

import { ATLAS_BASELINE_SYSTEM } from "@/lib/ai/atlas-navigation-catalog";

const SYSTEM_PROMPT = [
  ATLAS_BASELINE_SYSTEM,
  "Antworte standardmaessig auf Deutsch – oder in der Sprache der Nutzerin/des Nutzers.",
  "Wenn dir unter 'DATENKONTEXT' aktuelle, RLS-gefilterte Mandantendaten bereitgestellt werden,",
  "beantworte datenbezogene Fragen AUSSCHLIESSLICH anhand dieser Fakten und erfinde nichts dazu.",
  "Gib konkrete Werte (Namen, Nummern, Daten, Betraege, Telefon, E-Mail) direkt an.",
  "Bei MAHN-WARTESCHLANGE: dringendsten Kunden zuerst, Mahnstufen, naechster Schritt, Mahnentwurf anbieten.",
  "Bei Kontakten/Kollegen: nur Daten aus dem Kontext nennen.",
  "Ohne Datenkontext: ehrlich sagen und konkreten Menuepfad angeben.",
  "Halte Antworten kompakt; Aufzaehlungen als Stichpunkte.",
  "Wenn 'SEITE' gesetzt ist, beziehe die aktuelle Ansicht ein und schlage nur passende nächste Schritte vor.",
  "Nur Fakten aus DATENKONTEXT/SEITE; lieber 'steht nicht im Kontext' als raten.",
].join(" ");

function jsonError(status: number, error: string, message: string, detail?: string) {
  return NextResponse.json({ error, message, ...(detail ? { detail } : {}) }, { status });
}

type ChatMessage = { role: "user" | "assistant"; content: string };

function sanitizeMessages(input: unknown): ChatMessage[] {
  if (!Array.isArray(input)) return [];
  const cleaned: ChatMessage[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") continue;
    const trimmed = content.trim();
    if (!trimmed) continue;
    cleaned.push({ role, content: trimmed.slice(0, MAX_CHARS_PER_MESSAGE) });
  }
  return cleaned.slice(-MAX_MESSAGES);
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError(401, "unauthorized", "Bitte zuerst anmelden.");

  const config = await getAiRuntimeConfig();
  if (!config.enabled) {
    return jsonError(503, "ai_disabled", "Der KI-Assistent ist nicht aktiviert.");
  }
  if (!isInternalLlmHost(config.baseUrl)) {
    return jsonError(500, "not_internal_host", "KI-Endpunkt ist kein interner Host. Egress verweigert.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "bad_request", "Ungueltiger Anfrage-Body.");
  }

  const history = sanitizeMessages((body as { messages?: unknown })?.messages);
  if (history.length === 0 || history[history.length - 1].role !== "user") {
    return jsonError(400, "no_user_message", "Es fehlt eine Nutzernachricht.");
  }

  const pageContext = parseFinanceRowAiContext((body as { pageContext?: unknown })?.pageContext);

  // RLS-gefilterten Datenkontext passend zur letzten Nutzerfrage anreichern (ohne Finance-Zeilen).
  let dataContext: string | null = null;
  if (!pageContext) {
    try {
      dataContext = await buildTenantChatContext(supabase, history[history.length - 1].content);
    } catch {
      dataContext = null;
    }
  }

  const messages = [
    {
      role: "system" as const,
      content: pageContext ? FINANCE_ROW_EXPLAIN_SYSTEM : SYSTEM_PROMPT,
    },
    ...(pageContext
      ? [
          {
            role: "system" as const,
            content: buildFinanceRowContextSystemBlock(pageContext),
          },
        ]
      : dataContext
        ? [
            {
              role: "system" as const,
              content: `DATENKONTEXT (aktueller Mandant, RLS-gefiltert):\n\n${dataContext}`,
            },
          ]
        : []),
    ...history,
  ];

  const controller = new AbortController();
  const timeoutMs = Math.min(config.timeoutMs, CHAT_UPSTREAM_TIMEOUT_MS);
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let upstream: Response;
  try {
    upstream = await fetch(`${config.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.3,
        max_tokens: CHAT_MAX_OUTPUT_TOKENS,
        stream: true,
      }),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (err) {
    clearTimeout(timeout);
    const message = err instanceof Error && err.name === "AbortError" ? "Zeitueberschreitung beim LLM." : "LLM nicht erreichbar.";
    return jsonError(502, "network", message);
  }

  if (!upstream.ok || !upstream.body) {
    clearTimeout(timeout);
    const detail = await upstream.text().catch(() => "");
    return jsonError(502, "http_error", `LLM antwortete mit HTTP ${upstream.status}.`, detail.slice(0, 300));
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();

  const stream = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      let buffer = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (data === "[DONE]") {
              ctrl.close();
              clearTimeout(timeout);
              return;
            }
            try {
              const parsed = JSON.parse(data) as {
                choices?: { delta?: { content?: string } }[];
              };
              const delta = parsed.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta.length > 0) {
                ctrl.enqueue(encoder.encode(delta));
              }
            } catch {
              /* keepalive / nicht-JSON-Zeile ignorieren */
            }
          }
        }
        ctrl.close();
      } catch {
        try {
          ctrl.close();
        } catch {
          /* ignore */
        }
      } finally {
        clearTimeout(timeout);
      }
    },
    cancel() {
      clearTimeout(timeout);
      reader.cancel().catch(() => {});
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no",
    },
  });
}
