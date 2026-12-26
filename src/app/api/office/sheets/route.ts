import { NextResponse } from "next/server";

import { createClient } from "@/lib/database/server";
import { sheetsService, sheetsServiceStatus } from "@/lib/office/genoffice-sheets.server";

/**
 * Serverseitige Tabellen-Strecke für den GenOffice-Editor.
 *
 * Die Editor-Oberfläche läuft im Browser (public/genoffice/sheets/), das Lesen
 * und Schreiben von xlsx aber hier: GenOffice erledigt das über einen
 * Rust-Sidecar, den es im Desktop im Electron-Hauptprozess startet. Die Brücke
 * im iframe (scripts/genoffice/bridge.js) ruft diese Route gleichherkunftlich
 * per fetch, das Sitzungs-Cookie fährt also mit.
 *
 * Diese Route liest und schreibt keine Dokumente: Bytes kommen vom Browser und
 * gehen dorthin zurück. Gespeichert wird über die bestehende Simplave-Strecke.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Deckel für einen Aufruf. Als base64 bleiben davon ~24 MB Arbeitsmappe. */
const MAX_BODY_BYTES = 32 * 1024 * 1024;

/**
 * Wem eine Arbeitsmappen-Sitzung gehört. Ohne diese Zuordnung könnte jede
 * angemeldete Person mit einer geratenen Sitzungskennung in der Mappe einer
 * anderen lesen.
 *
 * Der Zustand hängt an globalThis, weil die Sitzungen im Modulzustand des
 * geladenen Bündels liegen: beides muss denselben Prozess überdauern, auch wenn
 * Next.js dieses Routenmodul neu auswertet.
 */
const OWNERS = Symbol.for("easyerp.genoffice.sheets.owners");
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
  return NextResponse.json(await sheetsServiceStatus());
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  const size = Number(request.headers.get("content-length") ?? 0);
  if (size > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Die Arbeitsmappe ist zu groß." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "";
  const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
  const locale = typeof body.locale === "string" ? body.locale : "en";

  // Alles außer dem Öffnen bezieht sich auf eine Sitzung, die dieser Person
  // gehören muss.
  if (action !== "open") {
    if (!sessionId) return NextResponse.json({ error: "bad request" }, { status: 400 });
    if (owners().get(sessionId) !== auth.userId) {
      return NextResponse.json({ error: "unknown session" }, { status: 404 });
    }
  }

  try {
    const service = await sheetsService();

    switch (action) {
      case "open": {
        const base64 = typeof body.base64 === "string" ? body.base64 : "";
        const fileName = typeof body.fileName === "string" ? body.fileName : "Tabelle.xlsx";
        if (!base64) return NextResponse.json({ error: "bad request" }, { status: 400 });
        const file = (await service.open({
          bytes: Buffer.from(base64, "base64"),
          fileName,
          locale,
        })) as { sessionId: string };
        owners().set(file.sessionId, auth.userId);
        return NextResponse.json({ file });
      }

      case "read-range":
        return NextResponse.json({ result: await service.readRange(body.request) });
      case "read-formulas":
        return NextResponse.json({ result: await service.readFormulas(body.request) });
      case "read-media":
        return NextResponse.json({ result: await service.readMedia(body.request) });
      case "read-pivot":
        return NextResponse.json({ result: await service.readPivot(body.request) });
      case "recalc":
        return NextResponse.json({ result: await service.recalc(body.request) });

      case "save": {
        const fileName = typeof body.fileName === "string" ? body.fileName : undefined;
        const result = await service.save({
          sessionId,
          request: body.request,
          ...(fileName === undefined ? {} : { fileName }),
          locale,
        });
        // Das Speichern tauscht die Sitzung; die neue gehört derselben Person.
        owners().delete(sessionId);
        owners().set((result.file as { sessionId: string }).sessionId, auth.userId);
        return NextResponse.json(result);
      }

      case "close":
        owners().delete(sessionId);
        return NextResponse.json(await service.close({ sessionId }));

      default:
        return NextResponse.json({ error: "unknown action" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "failed";
    console.error(`[office/sheets] ${action} fehlgeschlagen:`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
