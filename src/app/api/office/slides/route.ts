import { NextResponse } from "next/server";

import { createClient } from "@/lib/database/server";
import { slidesService, slidesServiceStatus } from "@/lib/office/genoffice-slides.server";

/**
 * Serverseitige Folien-Strecke für den GenOffice-Editor.
 *
 * Die Editor-Oberfläche läuft im Browser (public/genoffice/slides/), das
 * Foliemodell aber hier: pptx lesen, Bearbeitungen anwenden, pptx schreiben
 * erledigt GenOffice im Desktop im Electron-Hauptprozess. Die Brücke im iframe
 * (scripts/genoffice/bridge.js) ruft diese Route gleichherkunftlich per fetch,
 * das Sitzungs-Cookie fährt also mit.
 *
 * Diese Route liest und schreibt keine Dokumente: Bytes kommen vom Browser und
 * gehen dorthin zurück. Gespeichert wird über die bestehende Simplave-Strecke.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Deckel für einen Aufruf. Als base64 bleiben davon ~48 MB Präsentation. */
const MAX_BODY_BYTES = 64 * 1024 * 1024;

/**
 * Wem eine Folien-Sitzung gehört. Ohne diese Zuordnung könnte jede angemeldete
 * Person mit einer geratenen Sitzungskennung in der Präsentation einer anderen
 * lesen und schreiben.
 *
 * Der Zustand hängt an globalThis, weil die Sitzungen im Modulzustand des
 * geladenen Bündels liegen: beides muss denselben Prozess überdauern, auch wenn
 * Next.js dieses Routenmodul neu auswertet.
 */
const OWNERS = Symbol.for("easyerp.genoffice.slides.owners");
type OwnerStore = Map<string, string>;
function owners(): OwnerStore {
  const store = globalThis as unknown as Record<symbol, OwnerStore | undefined>;
  return (store[OWNERS] ??= new Map());
}

async function requireUser(): Promise<{ userId: string } | NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return { userId: user.id };
}

/** Meldet, ob der Editor in dieser Installation tragfähig ist. */
export async function GET() {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json(await slidesServiceStatus());
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  const size = Number(request.headers.get("content-length") ?? 0);
  if (size > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Die Präsentation ist zu groß." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "";
  const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";

  // Alles außer dem Öffnen bezieht sich auf eine Sitzung, die dieser Person
  // gehören muss.
  if (action !== "open") {
    if (!sessionId) return NextResponse.json({ error: "bad request" }, { status: 400 });
    if (owners().get(sessionId) !== auth.userId) {
      return NextResponse.json({ error: "unknown session" }, { status: 404 });
    }
  }

  try {
    const service = await slidesService();

    switch (action) {
      case "open": {
        const base64 = typeof body.base64 === "string" ? body.base64 : "";
        const fileName =
          typeof body.fileName === "string" ? body.fileName : "Praesentation.pptx";
        const fitWidthPx = typeof body.fitWidthPx === "number" ? body.fitWidthPx : undefined;
        if (!base64) return NextResponse.json({ error: "bad request" }, { status: 400 });
        const opened = await service.open({
          base64,
          fileName,
          ...(fitWidthPx === undefined ? {} : { fitWidthPx }),
        });
        owners().set(opened.sessionId, auth.userId);
        return NextResponse.json(opened);
      }

      case "invoke": {
        const channel = typeof body.channel === "string" ? body.channel : "";
        const args = Array.isArray(body.args) ? body.args : [];
        if (!channel) return NextResponse.json({ error: "bad request" }, { status: 400 });
        return NextResponse.json(await service.invoke({ sessionId, channel, args }));
      }

      case "save":
        return NextResponse.json(await service.save(sessionId));

      case "close":
        owners().delete(sessionId);
        return NextResponse.json(await service.close(sessionId));

      default:
        return NextResponse.json({ error: "unknown action" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "failed";
    console.error(`[office/slides] ${action} fehlgeschlagen:`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
