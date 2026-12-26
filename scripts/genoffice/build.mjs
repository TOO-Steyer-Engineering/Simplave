#!/usr/bin/env node
/**
 * Baut die GenOffice-Editoren aus vendor/genoffice als reine Web-Bundles nach
 * public/genoffice/<app>/ und hängt die EasyERP-Bridge in jede index.html.
 *
 * GenOffice liefert die Editoren als Vite-Renderer, die Electron nur verpackt
 * (apps/<app>/vite.renderer.config.ts, Script "dev:renderer"). Genau diesen
 * Renderer bauen wir — ohne Electron-Shell, ohne Genspark-Login.
 *
 *   node scripts/genoffice/build.mjs            # alle Apps
 *   node scripts/genoffice/build.mjs docs pdf   # einzelne Apps
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, cpSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { GENOFFICE_APPS, GENOFFICE_RELEASE } from "./apps.mjs";
import { readSlidesChannels, slidesChannelsSource } from "./slides-channels.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..", "..");
const vendorRoot = join(repoRoot, "vendor", "genoffice");
const outRoot = join(repoRoot, "public", "genoffice");
const bridgeSource = join(here, "bridge.js");
const themeSource = join(here, "easyerp-theme.css");

/**
 * Serverseitige Teile — bewusst nicht unter public/, das wird ausgeliefert.
 * Hier liegen die Rust-Binärdatei und das Node-Bündel der Tabellen-Strecke.
 */
const serverRoot = join(repoRoot, ".genoffice");
const sheetsServiceEntry = join(here, "sheets-service", "entry.ts");
const slidesServiceEntry = join(here, "slides-service", "entry.ts");
const slidesPreload = join(vendorRoot, "apps", "slides", "src", "preload", "index.ts");
const sidecarCrate = join(vendorRoot, "apps", "sheets", "native", "xlsx-engine");

const MIN_NODE_MAJOR = 22;
/** edition2024 im Sidecar-Crate; älteres cargo bricht mit einem Hinweis ab. */
const MIN_RUST_MINOR = 85;

function fail(message, hint) {
  console.error(`\n✗ ${message}`);
  if (hint) console.error(`\n  ${hint}\n`);
  process.exit(1);
}

function checkNode() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < MIN_NODE_MAJOR) {
    fail(
      `GenOffice braucht Node >= ${MIN_NODE_MAJOR}, hier läuft ${process.version}.`,
      `nvm use 22   (oder neuer) und dann erneut starten.`,
    );
  }
}

function checkVendor() {
  if (!existsSync(join(vendorRoot, "package.json"))) {
    fail(
      "vendor/genoffice ist leer — das Submodul ist nicht ausgecheckt.",
      "git submodule update --init --recursive vendor/genoffice",
    );
  }
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, stdio: "inherit", env: process.env });
  if (result.status !== 0) {
    fail(`${command} ${args.join(" ")} ist fehlgeschlagen (Exit ${result.status}).`);
  }
}

function installVendorDeps() {
  if (existsSync(join(vendorRoot, "node_modules", "vite"))) return;
  console.log("→ GenOffice-Abhängigkeiten installieren (ohne Electron-Download)…");
  // --ignore-scripts überspringt install-electron: die Desktop-Binaries braucht
  // niemand, wir bauen nur den Renderer.
  run("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"], vendorRoot);
}

/**
 * Der Renderer erwartet seine Globals (window.desktop, window.pdfApi, …) bevor
 * sein Modul-Bundle startet. Ein klassisches <script> im <head> läuft vor jedem
 * type="module", deshalb reicht das Einhängen an dieser Stelle.
 *
 * Zusätzlich fällt hier die GenOffice-Marke aus der Oberfläche (Apache-2.0 §6
 * lizenziert Marken nicht mit).
 */
/**
 * Kennung aus dem Inhalt von Bridge und Theme.
 *
 * Beide liegen unter public/ und werden vier Stunden zwischengespeichert. Ohne
 * diese Kennung sähen Nutzer eine Korrektur erst nach Ablauf der Frist oder
 * nach hartem Neuladen.
 */
function bridgeVersion() {
  return createHash("sha1")
    .update(readFileSync(bridgeSource))
    .update(readFileSync(themeSource))
    .update(slidesChannelsSource(slidesPreload))
    .digest("hex")
    .slice(0, 8);
}

function patchIndexHtml(appId, title) {
  const file = join(outRoot, appId, "index.html");
  let html = readFileSync(file, "utf8");
  const version = bridgeVersion();

  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${title}</title>`);

  // Eine ältere Kennung im Dokument wird ersetzt, damit ein erneuter Bau nicht
  // zwei Fassungen einhängt.
  html = html.replace(
    /\/genoffice\/_bridge\/(bridge\.js|easyerp-theme\.css|slides-channels\.js)(\?v=[0-9a-f]+)?/g,
    `/genoffice/_bridge/$1?v=${version}`,
  );

  const bridgeSrc = `/genoffice/_bridge/bridge.js?v=${version}`;
  const bridgeTag = `<script src="${bridgeSrc}" data-genoffice-app="${appId}"></script>`;
  if (!html.includes(bridgeSrc)) {
    html = html.replace(/(\s*)(<script type="module")/, `$1${bridgeTag}$1$2`);
  }
  if (!html.includes(bridgeSrc)) {
    fail(`Bridge konnte nicht in ${appId}/index.html eingehängt werden.`);
  }

  // Die Kanaltabelle der Folien muss vor der Bridge stehen: window.slidesApi
  // entsteht beim Laden der Bridge und braucht sie dann schon.
  if (appId === "slides") {
    const channelsSrc = `/genoffice/_bridge/slides-channels.js?v=${version}`;
    if (!html.includes(channelsSrc)) {
      html = html.replace(
        `<script src="${bridgeSrc}"`,
        `<script src="${channelsSrc}"></script>\n    <script src="${bridgeSrc}"`,
      );
    }
    if (!html.includes(channelsSrc)) {
      fail("Die Folien-Kanaltabelle konnte nicht in slides/index.html eingehängt werden.");
    }
  }

  // Nach dem App-Stylesheet, damit die Überschreibungen greifen.
  const themeHref = `/genoffice/_bridge/easyerp-theme.css?v=${version}`;
  const themeTag = `<link rel="stylesheet" href="${themeHref}">`;
  if (!html.includes(themeHref)) {
    html = html.replace(/(\s*)(<\/head>)/, `$1  ${themeTag}$1$2`);
  }

  writeFileSync(file, html);
}

function buildApp(app) {
  const appRoot = join(vendorRoot, "apps", app.id);
  if (!existsSync(join(appRoot, "vite.renderer.config.ts"))) {
    fail(`apps/${app.id} hat keine vite.renderer.config.ts — Release ${GENOFFICE_RELEASE} passt nicht.`);
  }
  const outDir = join(outRoot, app.id);
  rmSync(outDir, { recursive: true, force: true });

  console.log(`\n→ ${app.id} bauen …`);
  run(
    "npx",
    [
      "vite",
      "build",
      "--config",
      "vite.renderer.config.ts",
      `--base=/genoffice/${app.id}/`,
      `--outDir=${outDir}`,
      "--emptyOutDir",
    ],
    appRoot,
  );

  patchIndexHtml(app.id, "Office");
}

/* ------------------------------------------------------- Serverseitige Teile */

/**
 * Rust-Sidecar von GenOffice: liest xlsx mit calamine und rechnet mit IronCalc.
 * Ohne ihn kann die Tabellen-App im Browser nichts öffnen, deshalb bleibt sie
 * dann bei EasyERPs eigenem Editor — der Build als Ganzes scheitert nicht.
 */
function buildSidecar() {
  const cargo = spawnSync("cargo", ["--version"], { encoding: "utf8" });
  if (cargo.status !== 0) {
    console.warn(
      "\n! cargo nicht gefunden — Tabellen laufen weiter im EasyERP-Editor." +
        "\n  Rust einrichten: https://rustup.rs",
    );
    return false;
  }
  const minor = Number(/^cargo 1\.(\d+)/.exec(cargo.stdout)?.[1] ?? 0);
  if (minor < MIN_RUST_MINOR) {
    console.warn(
      `\n! Rust 1.${minor} ist zu alt (das Sidecar-Crate braucht 1.${MIN_RUST_MINOR}).` +
        "\n  rustup update stable — Tabellen laufen bis dahin im EasyERP-Editor.",
    );
    return false;
  }

  console.log("\n→ xlsx-Sidecar bauen (Rust, dauert beim ersten Mal einige Minuten) …");
  run("cargo", ["build", "--release"], sidecarCrate);

  const built = join(sidecarCrate, "target", "release", "xlsx-sidecar");
  if (!existsSync(built)) fail("cargo meldete Erfolg, aber xlsx-sidecar fehlt.");
  mkdirSync(serverRoot, { recursive: true });
  cpSync(built, join(serverRoot, "xlsx-sidecar"));
  return true;
}

/**
 * Bündelt scripts/genoffice/sheets-service/entry.ts samt der benötigten
 * GenOffice-Module zu einer eigenständigen .mjs.
 *
 * esbuild statt tsc mit Absicht: so wandert kein Vendor-Code in EasyERPs
 * Typprüfung, und zod/jszip löst sich dort auf, wo GenOffice sie erwartet.
 */
function buildSheetsService() {
  console.log("\n→ Tabellen-Dienst bündeln …");
  mkdirSync(serverRoot, { recursive: true });
  run(
    "npx",
    [
      "esbuild",
      sheetsServiceEntry,
      "--bundle",
      "--platform=node",
      "--format=esm",
      `--target=node${MIN_NODE_MAJOR}`,
      `--outfile=${join(serverRoot, "sheets-service.mjs")}`,
      "--log-level=warning",
    ],
    repoRoot,
  );
}

/**
 * Bündelt scripts/genoffice/slides-service/entry.ts — und damit den Folien-
 * Hauptprozess von GenOffice — zu einer eigenständigen .mjs.
 *
 * Zwei Dinge muss esbuild dabei anders machen als bei den Tabellen:
 *
 * 1. `electron` gibt es hier nicht. Der Import wird auf electron-shim.ts
 *    umgebogen; wie und warum steht in jener Datei.
 * 2. GenOffice importiert Schriften und die HarfBuzz-WASM in der Schreibweise
 *    von electron-vite (`… .wasm?asset`), die einen Laufzeitpfad liefert.
 *    esbuild kennt das nicht, also legt ein Plugin die Dateien neben das Bündel
 *    und gibt deren Pfad zurück.
 */
async function buildSlidesService() {
  console.log("\n→ Folien-Dienst bündeln …");
  const assetDir = join(serverRoot, "slides-assets");
  mkdirSync(assetDir, { recursive: true });

  // Die Tabellen-Strecke reicht mit `npx esbuild` aus; hier braucht es Plugins,
  // und die gibt es nur über die JS-Schnittstelle.
  const esbuild = await import("esbuild");

  const genofficePlugin = {
    name: "genoffice-slides",
    setup(build) {
      build.onResolve({ filter: /^electron$/ }, () => ({
        path: join(here, "slides-service", "electron-shim.ts"),
      }));

      build.onResolve({ filter: /\?asset$/ }, (args) => ({
        path: resolve(args.resolveDir, args.path.replace(/\?asset$/, "")),
        namespace: "genoffice-asset",
      }));

      build.onLoad({ filter: /.*/, namespace: "genoffice-asset" }, (args) => {
        const name = args.path.split("/").pop();
        cpSync(args.path, join(assetDir, name));
        // Der Pfad muss zur Laufzeit stimmen, nicht zur Bauzeit: das Bündel
        // liegt eine Ebene über slides-assets/.
        return {
          loader: "js",
          contents: [
            'import { fileURLToPath } from "node:url";',
            'import { dirname, join } from "node:path";',
            `export default join(dirname(fileURLToPath(import.meta.url)), "slides-assets", ${JSON.stringify(name)});`,
          ].join("\n"),
        };
      });
    },
  };

  const result = await esbuild.build({
    entryPoints: [slidesServiceEntry],
    bundle: true,
    platform: "node",
    format: "esm",
    target: `node${MIN_NODE_MAJOR}`,
    outfile: join(serverRoot, "slides-service.mjs"),
    plugins: [genofficePlugin],
    // GenOffice-Module benutzen __dirname; in ESM gibt es das nicht.
    banner: {
      js: [
        'import { createRequire as __easyerpRequire } from "node:module";',
        'import { fileURLToPath as __easyerpUrl } from "node:url";',
        'import { dirname as __easyerpDir } from "node:path";',
        "const require = __easyerpRequire(import.meta.url);",
        "const __filename = __easyerpUrl(import.meta.url);",
        "const __dirname = __easyerpDir(__filename);",
      ].join("\n"),
    },
    logLevel: "warning",
  });
  if (result.errors.length) fail("Der Folien-Dienst ließ sich nicht bündeln.");
}

function copyBridge() {
  const dir = join(outRoot, "_bridge");
  mkdirSync(dir, { recursive: true });
  cpSync(bridgeSource, join(dir, "bridge.js"));
  cpSync(themeSource, join(dir, "easyerp-theme.css"));

  // Zuordnung „slidesApi-Methode → IPC-Kanal", abgeleitet aus GenOffices
  // Preload-Datei; die Bridge reicht die Aufrufe damit an den Folien-Dienst.
  const { special } = readSlidesChannels(slidesPreload);
  writeFileSync(join(dir, "slides-channels.js"), slidesChannelsSource(slidesPreload));
  if (special.length) {
    console.log(
      `  Hinweis: ${special.length} Folien-Methode(n) ohne eindeutige Kanalabbildung: ` +
        `${special.map((entry) => entry.name).join(", ")} — in bridge.js prüfen, falls gebraucht.`,
    );
  }
}

/** Apache-2.0 §4: Lizenz und NOTICE gehören zu jeder Weitergabe der Bundles. */
function copyLicense() {
  for (const name of ["LICENSE", "NOTICE", "LICENSE-UNICODE.txt"]) {
    const source = join(vendorRoot, name);
    if (existsSync(source)) cpSync(source, join(outRoot, `GENOFFICE-${name}`));
  }
}

/**
 * Das Manifest listet, was tatsächlich unter public/genoffice/ liegt — nicht
 * nur die Apps dieses Laufs. Sonst ließe `build.mjs sheets` die übrigen
 * Editoren für den Browser verschwinden.
 */
function writeManifest() {
  const present = GENOFFICE_APPS.filter((app) =>
    existsSync(join(outRoot, app.id, "index.html")),
  );
  const manifest = {
    release: GENOFFICE_RELEASE,
    builtAt: new Date().toISOString(),
    apps: present.map((app) => ({ id: app.id, kinds: app.kinds })),
  };
  writeFileSync(join(outRoot, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return present;
}

/**
 * Nur Bridge und Theme erneuern, ohne die Editoren neu zu bauen.
 *
 * Beides sind eigene Dateien neben den Bundles; eine Korrektur daran braucht
 * keine 50 MB Neubau — und auf einem Server keinen Rust und kein Vite.
 */
function refreshBridgeOnly() {
  const present = GENOFFICE_APPS.filter((app) =>
    existsSync(join(outRoot, app.id, "index.html")),
  );
  if (!present.length) {
    fail(
      "Unter public/genoffice/ liegt kein Editor.",
      "Erst `npm run office:build` laufen lassen.",
    );
  }
  copyBridge();
  for (const app of present) patchIndexHtml(app.id, "Office");
  console.log(
    `✓ Bridge und Theme erneuert (${bridgeVersion()}): ${present.map((a) => a.id).join(", ")}`,
  );
}

async function main() {
  if (process.argv.includes("--bridge-only")) {
    refreshBridgeOnly();
    return;
  }

  checkNode();
  checkVendor();

  // Nur die Node-Dienste erneuern: nach einer Änderung an sheets-service/ oder
  // slides-service/ ist der Neubau der Weboberflächen sinnlose Wartezeit.
  if (process.argv.includes("--services-only")) {
    installVendorDeps();
    buildSheetsService();
    await buildSlidesService();
    console.log("\n✓ Dienste gebündelt: .genoffice/sheets-service.mjs, .genoffice/slides-service.mjs\n");
    return;
  }

  installVendorDeps();

  const requested = process.argv.slice(2);
  const apps = requested.length
    ? GENOFFICE_APPS.filter((app) => requested.includes(app.id))
    : GENOFFICE_APPS;

  if (!apps.length) {
    fail(
      `Unbekannte App: ${requested.join(", ")}`,
      `Verfügbar: ${GENOFFICE_APPS.map((a) => a.id).join(", ")}`,
    );
  }

  mkdirSync(outRoot, { recursive: true });
  for (const app of apps) buildApp(app);
  copyBridge();
  copyLicense();
  const available = writeManifest();

  // Nur wenn die Tabellen-App dabei ist: sie allein braucht den Server-Teil.
  let sheetsReady = false;
  if (apps.some((app) => app.id === "sheets")) {
    sheetsReady = buildSidecar();
    if (sheetsReady) buildSheetsService();
  }

  // Die Folien-App braucht ihr Foliemodell auf dem Server; anders als bei den
  // Tabellen ist dafür kein Rust nötig, nur ein Bündel.
  let slidesReady = false;
  if (apps.some((app) => app.id === "slides")) {
    await buildSlidesService();
    slidesReady = true;
  }

  console.log(`\n✓ GenOffice ${GENOFFICE_RELEASE} gebaut: ${apps.map((a) => a.id).join(", ")}`);
  console.log(`  Editoren: public/genoffice/ (verfügbar: ${available.map((a) => a.id).join(", ")})`);
  if (sheetsReady) console.log(`  Tabellen-Dienst: .genoffice/ (Sidecar und Bündel)`);
  if (slidesReady) console.log(`  Folien-Dienst: .genoffice/slides-service.mjs`);
  console.log();
}

await main();
