#!/usr/bin/env node
/**
 * Prüft im echten Browser, welche GenOffice-Editoren mit der EasyERP-Bridge
 * tragen. Nach einem Release-Wechsel (vendor/genoffice) zeigt der Lauf, welche
 * Apps weiter funktionieren und welche Funktionen den Electron-Hauptprozess
 * brauchen.
 *
 *   node scripts/genoffice/probe.mjs           # alle gebauten Apps
 *   node scripts/genoffice/probe.mjs docs pdf
 *
 * Ergebnis: Konsolenbericht + Screenshots unter tmp/genoffice-probe/.
 */

import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { GENOFFICE_APPS } from "./apps.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..", "..");
const publicRoot = join(repoRoot, "public");
const shotDir = join(repoRoot, "tmp", "genoffice-probe");
const PORT = 8099;

/** Muss zu SAVE_TRIGGER in src/components/office/editors/GenOfficeEditor.tsx passen. */
const SAVE_TRIGGER = {
  docs: { event: "menu", payload: { command: "save" } },
  sheets: { event: "menu", payload: { command: "save" } },
  markdown: { event: "saveRequest", payload: { mode: "save" } },
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

/**
 * Die Tabellen-App ruft /api/office/sheets, weil ihr Rust-Sidecar
 * serverseitig läuft. Der Prüflauf stellt dieselbe Route bereit und bedient sie
 * mit demselben Bündel wie die Produktivroute — sonst könnte er nur eine leere
 * Oberfläche sehen, nicht eine geöffnete Arbeitsmappe.
 */
let sheetsService = null;
async function loadSheetsService() {
  if (sheetsService !== null) return sheetsService;
  const bundle = join(repoRoot, ".genoffice", "sheets-service.mjs");
  // Reihenfolge wie in src/lib/office/genoffice-sheets.server.ts.
  const sidecar = [
    join(repoRoot, ".genoffice", `xlsx-sidecar-${process.platform}-${process.arch}`),
    join(repoRoot, ".genoffice", "xlsx-sidecar"),
  ].find((candidate) => existsSync(candidate));
  if (!existsSync(bundle) || sidecar === undefined) {
    sheetsService = false;
    return false;
  }
  sheetsService = await import(`file://${bundle}`);
  sheetsService.configure({ sidecarPath: sidecar });
  return sheetsService;
}

async function handleSheetsRoute(req, res) {
  const service = await loadSheetsService();
  if (!service) {
    res.writeHead(200, { "content-type": MIME[".json"] });
    res.end(JSON.stringify({ available: false, reason: "not-built" }));
    return;
  }
  if (req.method === "GET") {
    res.writeHead(200, { "content-type": MIME[".json"] });
    res.end(JSON.stringify({ available: true }));
    return;
  }

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const send = (status, payload) => {
    res.writeHead(status, { "content-type": MIME[".json"] });
    res.end(JSON.stringify(payload));
  };
  try {
    switch (body.action) {
      case "open":
        return send(200, {
          file: await service.open({
            bytes: Buffer.from(body.base64, "base64"),
            fileName: body.fileName,
            locale: body.locale,
          }),
        });
      case "read-range":
        return send(200, { result: await service.readRange(body.request) });
      case "read-formulas":
        return send(200, { result: await service.readFormulas(body.request) });
      case "read-media":
        return send(200, { result: await service.readMedia(body.request) });
      case "read-pivot":
        return send(200, { result: await service.readPivot(body.request) });
      case "recalc":
        return send(200, { result: await service.recalc(body.request) });
      case "save":
        return send(
          200,
          await service.save({
            sessionId: body.sessionId,
            request: body.request,
            fileName: body.fileName,
            locale: body.locale,
          }),
        );
      case "close":
        return send(200, await service.close({ sessionId: body.sessionId }));
      default:
        return send(400, { error: "unknown action" });
    }
  } catch (error) {
    return send(500, { error: error instanceof Error ? error.message : "failed" });
  }
}

/**
 * Die Vorlagen gehen über einen eigenen Endpunkt an die Hülle, nicht über die
 * Adresszeile: eine xlsx-Mappe sprengt als base64 jede URL-Länge.
 */
const fixtureBytes = new Map();

/** Angefragte, aber nicht gebaute Dateien — sonst bliebe nur ein 404 im Log. */
const missing = new Set();

function startServer() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (url.pathname === "/harness.html") {
      res.writeHead(200, { "content-type": MIME[".html"] });
      res.end(HARNESS_HTML);
      return;
    }
    if (url.pathname === "/fixture") {
      const bytes = fixtureBytes.get(url.searchParams.get("app"));
      if (!bytes) {
        res.writeHead(204).end();
        return;
      }
      res.writeHead(200, { "content-type": "application/octet-stream" });
      res.end(bytes);
      return;
    }
    if (url.pathname === "/api/office/sheets") {
      void handleSheetsRoute(req, res);
      return;
    }
    const file = join(publicRoot, decodeURIComponent(url.pathname));
    if (!file.startsWith(publicRoot) || !existsSync(file) || !statSync(file).isFile()) {
      missing.add(url.pathname);
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  return new Promise((done) => server.listen(PORT, () => done(server)));
}

/**
 * Minimale EasyERP-Hülle: spiegelt genau das Bridge-Protokoll, das
 * GenOfficeEditor.tsx im Produktivcode spricht.
 */
const HARNESS_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><title>probe</title>
<style>html,body,iframe{margin:0;width:100%;height:100vh;border:0}</style></head>
<body>
<script>
  var CHANNEL = 'easyerp-genoffice';
  window.__probe = { unsupported: [], errors: [], calls: [], saved: null };
  var params = new URLSearchParams(location.search);
  var app = params.get('app');
  var name = params.get('name') || 'Test';
  var path = '/easyerp/' + name;
  var bytes = null;
  var frame = document.createElement('iframe');

  // Erst die Vorlage holen, dann den Renderer starten: seine erste Frage nach
  // dem Dokument kommt sofort, und eine leere Antwort wäre nicht zu widerrufen.
  fetch('/fixture?app=' + encodeURIComponent(app))
    .then(function (r) { return r.status === 204 ? null : r.arrayBuffer(); })
    .then(function (buffer) {
      bytes = buffer;
      frame.src = '/genoffice/' + app + '/index.html';
      document.body.appendChild(frame);
    });

  function reply(id, ok, value, error) {
    frame.contentWindow.postMessage(
      { channel: CHANNEL, kind: 'response', id: id, ok: ok, value: value, error: error },
      location.origin
    );
  }

  // Spiegelt getBytes() aus GenOfficeEditor.tsx: Speichern anstoßen und auf
  // Bytes aus dem Renderer warten.
  window.__triggerSave = function (event, payload) {
    frame.contentWindow.postMessage(
      { channel: CHANNEL, kind: 'event', event: event, payload: payload },
      location.origin
    );
  };

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.channel !== CHANNEL) return;
    if (d.kind === 'ready') {
      frame.contentWindow.postMessage({ channel: CHANNEL, kind: 'host-ready' }, location.origin);
      return;
    }
    if (d.kind === 'notify') {
      if (d.event === 'unsupported') window.__probe.unsupported.push(d.payload.feature);
      if (d.event === 'error') window.__probe.errors.push(d.payload.message);
      return;
    }
    if (d.kind !== 'request') return;
    if (!window.__probe.hostReady) window.__probe.hostReady = true;
    window.__probe.calls.push(d.method);
    switch (d.method) {
      case 'getLanguage': return reply(d.id, true, 'de');
      case 'getTheme': return reply(d.id, true, 'light');
      case 'getUsername': return reply(d.id, true, 'EasyERP');
      case 'getRecentFiles': return reply(d.id, true, []);
      case 'getAiSettings': return reply(d.id, true, { provider: 'none', apiKeys: {} });
      case 'isBlankDocument': return reply(d.id, true, !bytes);
      case 'openDocument':
        return reply(d.id, true, bytes ? { path: path, name: name, data: bytes, hash: 'probe' } : null);
      case 'hasDocument': return reply(d.id, true, Boolean(bytes));
      case 'readDocument':
        return reply(d.id, true, bytes ? { name: name, bytes: bytes } : null);
      case 'readBytes': return reply(d.id, true, bytes);
      case 'readText': return reply(d.id, true, '# Test\\n\\nHallo aus EasyERP.');
      case 'writeBytes':
        window.__probe.saved = d.args.bytes
          ? { kind: 'bytes', size: d.args.bytes.byteLength }
          : { kind: 'base64', size: (d.args.base64 || '').length };
        return reply(d.id, true, { ok: true, path: path });
      case 'writeText':
        window.__probe.saved = { kind: 'text', size: (d.args.text || '').length };
        return reply(d.id, true, { ok: true, path: path });
      case 'openPresentation':
        return reply(d.id, false, null, 'Hauptprozess nicht verfügbar');
      default: return reply(d.id, true, null);
    }
  });
</script>
</body></html>`;

async function probeApp(browser, app, fixture) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 200));
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err.message).slice(0, 200)));

  if (fixture.base64) fixtureBytes.set(app.id, Buffer.from(fixture.base64, "base64"));
  const query = new URLSearchParams({ app: app.id, name: fixture.name });
  await page.goto(`http://localhost:${PORT}/harness.html?${query}`, { waitUntil: "load" });
  await page.waitForTimeout(8000);

  const frame = page.frames().find((f) => f.url().includes(`/genoffice/${app.id}/`));
  const rendered = frame
    ? await frame.evaluate(() => {
        const root = document.getElementById("root");
        return {
          nodes: root ? root.querySelectorAll("*").length : 0,
          buttons: document.querySelectorAll("button").length,
          text: (document.body.innerText || "").slice(0, 160).replace(/\s+/g, " ").trim(),
        };
      })
    : { nodes: 0, buttons: 0, text: "" };

  // Die Tabellen-App schreibt nur, wenn es Bearbeitungen gibt. Der Klick in
  // eine leere Zelle geht über das Gitter, weil Univer auf Canvas zeichnet und
  // keine Zelle im DOM anzubieten hat.
  if (app.id === "sheets" && rendered.nodes > 50) {
    await page.mouse.click(64, 215);
    await page.keyboard.type("42");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1500);
  }

  // Speicher-Rundlauf: derselbe Anstoß, den GenOfficeEditor.getBytes() sendet.
  const trigger = SAVE_TRIGGER[app.id];
  if (trigger) {
    await page.evaluate(
      ([event, payload]) => window.__triggerSave(event, payload),
      [trigger.event, trigger.payload],
    );
    await page.waitForTimeout(3000);
  }

  const probe = await page.evaluate(() => window.__probe);
  mkdirSync(shotDir, { recursive: true });
  await page.screenshot({ path: join(shotDir, `${app.id}.png`) });
  await page.close();

  return { app: app.id, rendered, probe, consoleErrors, saveTried: Boolean(trigger) };
}

/** Arbeitsmappe mit Wert und Formel, damit die Tabellen-App etwas zu rechnen hat. */
async function buildTestWorkbook() {
  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Posten", "Menge", "Preis", "Summe"],
    ["Kabel", 12, 4.5, { t: "n", f: "B2*C2", v: 54 }],
    ["Dose", 30, 1.2, { t: "n", f: "B3*C3", v: 36 }],
  ]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Kalkulation");
  return Buffer.from(XLSX.write(book, { type: "buffer", bookType: "xlsx" })).toString("base64");
}

/** Einseitiges Test-PDF; pdf-lib liegt in den GenOffice-Abhängigkeiten. */
async function buildTestPdf() {
  const { PDFDocument, StandardFonts } = await import(
    join(repoRoot, "vendor", "genoffice", "node_modules", "pdf-lib", "cjs", "index.js")
  ).then((mod) => mod.default ?? mod);
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText("EasyERP — GenOffice PDF", { x: 64, y: 760, size: 22, font });
  page.drawText("Bytes kommen aus der EasyERP-Datei-Brücke.", { x: 64, y: 720, size: 12, font });
  return Buffer.from(await doc.save()).toString("base64");
}

async function main() {
  if (!existsSync(join(publicRoot, "genoffice", "manifest.json"))) {
    console.error("\n✗ public/genoffice fehlt — zuerst: npm run office:build\n");
    process.exit(1);
  }

  const requested = process.argv.slice(2);
  const apps = GENOFFICE_APPS.filter(
    (app) =>
      existsSync(join(publicRoot, "genoffice", app.id, "index.html")) &&
      (!requested.length || requested.includes(app.id)),
  );

  const docxFixture = join(repoRoot, "vendor", "genoffice", "fixtures", "generated", "simple.docx");
  const fixtures = {
    docs: existsSync(docxFixture)
      ? { name: "simple.docx", base64: readFileSync(docxFixture).toString("base64") }
      : { name: "Neu.docx" },
    sheets: { name: "Kalkulation.xlsx", base64: await buildTestWorkbook() },
    slides: { name: "Neu.pptx" },
    pdf: { name: "Test.pdf", base64: await buildTestPdf() },
    markdown: {
      name: "Test.md",
      base64: Buffer.from("# EasyERP\n\nZeile aus der Datei-Brücke.\n", "utf8").toString("base64"),
    },
  };

  const playwrightModule = await import(
    join(repoRoot, "vendor", "genoffice", "node_modules", "playwright-core", "index.js")
  );
  const chromium = (playwrightModule.default ?? playwrightModule).chromium;
  const server = await startServer();
  // Kein eigener Playwright-Browserdownload: das installierte Chrome genügt.
  const browser = await chromium.launch({ channel: "chrome" });

  const results = [];
  for (const app of apps) {
    process.stdout.write(`→ ${app.id} prüfen … `);
    const result = await probeApp(browser, app, fixtures[app.id] ?? { name: "Test" });
    results.push(result);
    console.log(`${result.rendered.nodes} Knoten, ${result.rendered.buttons} Schaltflächen`);
  }

  await browser.close();
  server.close();

  console.log("\n=== Ergebnis ===\n");
  for (const r of results) {
    const ok = r.rendered.nodes > 50;
    console.log(`${ok ? "✓" : "✗"} ${r.app}`);
    console.log(`   DOM: ${r.rendered.nodes} Knoten, ${r.rendered.buttons} Schaltflächen`);
    if (r.rendered.text) console.log(`   Text: ${r.rendered.text}`);
    if (r.saveTried) {
      console.log(
        r.probe.saved
          ? `   Speichern: ${r.probe.saved.kind}, ${r.probe.saved.size} zurückgeschrieben`
          : `   Speichern: keine Bytes zurück`,
      );
    }
    if (r.probe.unsupported.length)
      console.log(`   ohne Hauptprozess: ${[...new Set(r.probe.unsupported)].join(", ")}`);
    if (r.consoleErrors.length) console.log(`   Fehler: ${[...new Set(r.consoleErrors)].slice(0, 3).join(" | ")}`);
    console.log("");
  }
  if (missing.size) console.log(`Fehlende Dateien: ${[...missing].join(", ")}\n`);
  console.log(`Screenshots: tmp/genoffice-probe/\n`);
  // Der Sidecar hält den Prozess offen; er endet mit dem geschlossenen stdin.
  process.exit(0);
}

await main();
