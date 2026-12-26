/**
 * Liest die Zuordnung „Methode von window.slidesApi → IPC-Kanal" aus GenOffices
 * Preload-Datei.
 *
 * `apps/slides/src/preload/index.ts` ist die einzige Stelle, an der diese
 * Zuordnung vollständig und richtig steht — rund 120 Einträge in der immer
 * gleichen Form:
 *
 *     editText: (op: EditTextOp) => ipcRenderer.invoke('slides:edit-text', op),
 *
 * Von Hand abgeschrieben wäre die Tabelle beim nächsten Release still veraltet.
 * Deshalb wird sie hier beim Bauen abgeleitet, und die Brücke im Iframe bekommt
 * sie als fertige Datei mitgeliefert.
 *
 * Übernommen werden nur Einträge, deren Argumente genau die Parameter der
 * Methode in derselben Reihenfolge sind. Alles andere landet in `special` und
 * braucht in bridge.js eine eigene Behandlung — der Bau nennt sie beim Namen,
 * damit ein Release-Wechsel nicht unbemerkt etwas verschiebt.
 */

import { readFileSync } from "node:fs";

/** Eine Zeile wie `name: (a, b) => ipcRenderer.invoke('kanal', a, b),` */
const ENTRY = new RegExp(
  [
    "(?:^|\\n)\\s{2}(\\w+):\\s*", // Methodenname auf der ersten Einrückungsebene
    "\\(([^)]*)\\)\\s*=>\\s*", // Parameterliste
    "(?:\\n\\s*)?ipcRenderer\\.invoke\\(\\s*",
    "'([^']+)'", // Kanal
    "([^)]*)\\)", // übergebene Argumente
  ].join(""),
  "g",
);

/**
 * Aus `op: EditTextOp` wird `op`, aus `mode?: Mode` wird `mode`. Das Fragezeichen
 * fällt weg, weil es nur die Typprüfung betrifft: übergeben wird der Parameter
 * an derselben Stelle.
 */
function paramNames(list) {
  return list
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.split(":")[0].trim().replace(/\?$/, ""));
}

function argNames(tail) {
  return tail
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function readSlidesChannels(preloadPath) {
  const source = readFileSync(preloadPath, "utf8");
  const direct = {};
  const special = [];

  for (const match of source.matchAll(ENTRY)) {
    const [, name, params, channel, tail] = match;
    const wanted = paramNames(params);
    const passed = argNames(tail);
    const identical =
      wanted.length === passed.length && wanted.every((param, i) => param === passed[i]);
    if (identical && wanted.every((param) => /^\w+$/.test(param))) {
      direct[name] = { channel, arity: wanted.length };
    } else {
      special.push({ name, channel, params: wanted, args: passed });
    }
  }

  return { direct, special };
}

/**
 * Die Datei, die der Browser lädt. Ein eigenes Skript statt einer Abfrage zur
 * Laufzeit, weil `window.slidesApi` fertig stehen muss, bevor der Renderer
 * startet — für einen Netzaufruf ist dann keine Zeit.
 */
export function slidesChannelsSource(preloadPath) {
  const { direct } = readSlidesChannels(preloadPath);
  return [
    "/* Erzeugt von scripts/genoffice/slides-channels.mjs — nicht von Hand ändern. */",
    `window.__genofficeSlidesChannels = ${JSON.stringify(direct, null, 0)};`,
    "",
  ].join("\n");
}
