#!/usr/bin/env node
/**
 * Prüft die GenOffice-Editoren dort, wo Nutzer sie sehen: in der EasyERP-Hülle
 * der laufenden Arbeitsumgebung, mit Anmeldung, 2FA und allen Sicherheits-Headern.
 *
 * Der zweite Prüflauf (scripts/genoffice/probe.mjs) lädt die Editoren über einen
 * eigenen kleinen Server. Das ist schnell, übersieht aber alles, was die App
 * selbst mitschickt — zum Beispiel eine Content-Security-Policy, die das
 * Einbetten in einen Iframe verbietet. Genau daran ist die Produktion einmal
 * gescheitert; dieser Lauf deckt den Fall ab.
 *
 *   npm run office:probe:shell
 *
 * Erwartet eine laufende Arbeitsumgebung (npm run dev:workspace) und holt den
 * TOTP-Schlüssel des Demo-Benutzers aus deren Datenbank.
 */
import { createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const base = process.env.OFFICE_PROBE_BASE ?? "http://easyerp.localhost:18035";
const email = process.env.OFFICE_PROBE_EMAIL ?? "demo@nordbau.example";
const password = process.env.OFFICE_PROBE_PASSWORD ?? "Demo!2026";
const kinds = ["word", "sheet", "slides", "markdown"];

/** TOTP nach RFC 6238 — dieselbe Rechnung wie eine Authenticator-App. */
function totp(base32Secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of base32Secret.replace(/=+$/, "").toUpperCase()) {
    bits += alphabet.indexOf(char).toString(2).padStart(5, "0");
  }
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
  const digest = createHmac("sha1", bytes).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Der 2FA-Schlüssel des Demo-Benutzers, aus der Datenbank der Arbeitsumgebung. */
function readDemoTotpSecret() {
  if (process.env.OFFICE_PROBE_TOTP_SECRET) return process.env.OFFICE_PROBE_TOTP_SECRET;
  const sql = `select f.secret from auth.mfa_factors f join auth.users u on u.id = f.user_id where u.email = '${email}' and f.status = 'verified' limit 1`;
  const out = execFileSync(
    "docker",
    [
      "exec", "easyerp-dev-sim",
      "docker", "exec", "easyerp-postgres",
      "psql", "-U", "postgres", "-d", "postgres", "-tAc", sql,
    ],
    { encoding: "utf8" },
  ).trim();
  return out || null;
}

const playwrightEntry = join(
  repoRoot, "vendor", "genoffice", "node_modules", "playwright-core", "index.js",
);
if (!existsSync(playwrightEntry)) {
  console.error("playwright-core fehlt — erst `npm run office:setup` laufen lassen.");
  process.exit(1);
}
const { chromium } = await import(playwrightEntry).then((mod) => mod.default ?? mod);

const secret = readDemoTotpSecret();
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });

const problems = [];
page.on("console", (msg) => {
  if (msg.type() === "error") problems.push(msg.text().slice(0, 200));
});
page.on("pageerror", (error) => problems.push(String(error.message).slice(0, 200)));

await page.goto(`${base}/auth/login`, { waitUntil: "domcontentloaded" });
await page.fill('input[type="email"], input[name="email"]', email);
await page.fill('input[type="password"], input[name="password"]', password);
await page.click('button[type="submit"]');
await page.waitForTimeout(6000);

if (page.url().includes("step=mfa")) {
  if (!secret) {
    console.error("2FA verlangt, aber kein TOTP-Schlüssel gefunden.");
    process.exit(1);
  }
  // Die Code-Felder setzen den Fokus selbst; ein Klick landet auf einer Überlagerung.
  await page.waitForTimeout(1500);
  await page.keyboard.type(totp(secret), { delay: 80 });
  await page.waitForTimeout(500);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(9000);
}
if (page.url().includes("/auth/")) {
  console.error(`Anmeldung fehlgeschlagen, stehe auf ${page.url()}`);
  process.exit(1);
}

mkdirSync(join(repoRoot, "tmp", "genoffice-shell"), { recursive: true });

let failed = 0;
for (const kind of kinds) {
  problems.length = 0;
  await page.goto(`${base}/dashboard/office?new=${kind}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(14000);

  const frame = page.frames().find((candidate) => candidate.url().includes("/genoffice/"));
  const nodes = frame
    ? await frame.evaluate(() => document.querySelectorAll("*").length)
    : 0;

  // Füllt die Arbeitsfläche das Fenster aus? Ein ausgeblendetes KI-Panel hat
  // die Tabelle schon einmal in eine 360-px-Rasterspalte gedrängt.
  const fill = frame
    ? await frame.evaluate(() => {
        const area = document.querySelector(".sheet-main, .doc-main, .app-main, main") ?? document.body;
        return Math.round((area.getBoundingClientRect().width / window.innerWidth) * 100);
      })
    : null;

  // Folien laufen über den Server: erst wenn eine Folienfläche im Iframe steht,
  // hat der Dienst wirklich geantwortet.
  const slideCount =
    frame && kind === "slides"
      ? await frame.evaluate(
          () =>
            document.querySelectorAll(".slide-canvas, .slide-thumb, canvas").length,
        )
      : null;

  const blocked = problems.filter((line) => /frame-ancestors|X-Frame-Options/i.test(line));
  const ok =
    blocked.length === 0 &&
    nodes > 100 &&
    (fill ?? 0) >= 90 &&
    (kind === "slides" ? (slideCount ?? 0) > 0 : true);
  if (!ok) failed += 1;

  console.log(
    `${ok ? "OK  " : "FEHL"} ${kind.padEnd(9)} ${
      frame
        ? `${nodes} Knoten im Iframe, Arbeitsfläche ${fill}% der Breite` +
          (slideCount === null ? "" : `, ${slideCount} Folienflächen`)
        : "kein Iframe"
    }`,
  );
  if (blocked.length) console.log(`     Einbetten blockiert: ${blocked[0]}`);
  const other = [...new Set(problems)].filter((line) => !blocked.includes(line)).slice(0, 3);
  if (other.length) console.log(`     Konsolenfehler: ${other.join(" | ")}`);
  await page.screenshot({ path: join(repoRoot, "tmp", "genoffice-shell", `${kind}.png`) });
}

await browser.close();
console.log(failed === 0 ? "\nAlle Editoren erscheinen in der Hülle." : `\n${failed} Editor(en) fehlerhaft.`);
process.exit(failed === 0 ? 0 : 1);
