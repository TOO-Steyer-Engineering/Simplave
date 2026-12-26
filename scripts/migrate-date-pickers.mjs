#!/usr/bin/env node
/**
 * Migrates native temporal inputs to DatePicker / MonthPicker / TimePicker / DateTimePicker.
 * Idempotent where possible — skips files already migrated.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter(Boolean);

function ensureImport(src, importLine, symbol) {
  if (src.includes(importLine)) return src;
  if (src.includes(`from "@/components/ui/${symbol}`)) return src;
  const lines = src.split("\n");
  let insertAt = 0;
  if (lines[0]?.match(/^["']use client["']/)) insertAt = 1;
  while (insertAt < lines.length && lines[insertAt].startsWith("import ")) insertAt++;
  lines.splice(insertAt, 0, importLine);
  return lines.join("\n");
}

let changed = 0;

for (const file of files) {
  if (file.includes("/company/") || file.includes("/ui/date-picker") || file.includes("/ui/month-picker") || file.includes("/ui/time-picker") || file.includes("/ui/datetime-picker")) {
    continue;
  }
  try {
    readFileSync(file);
  } catch {
    continue;
  }
  let src = readFileSync(file, "utf8");
  const original = src;

  // Multiline input with type="date"
  src = src.replace(
    /<input\s+([^>]*?)type="date"([^>]*?)\/>/gs,
    (match) => {
      if (match.includes("<DatePicker") || match.includes("onChange=")) return match;
      const name = match.match(/name="([^"]+)"/)?.[1];
      const id = match.match(/id="([^"]+)"/)?.[1];
      const value = match.match(/value=\{([^}]+)\}/)?.[1];
      const defaultValue = match.match(/defaultValue=\{([^}]+)\}/)?.[1];
      const min = match.match(/min=\{([^}]+)\}/)?.[1];
      const max = match.match(/max=\{([^}]+)\}/)?.[1];
      const className = match.match(/className="([^"]*)"/)?.[1] ?? "w-full";
      const required = match.includes("required") ? " required" : "";
      const disabled = match.includes("disabled={") ? match.match(/disabled=\{([^}]+)\}/)?.[1] : null;
      let props = `className="${className}"`;
      if (name) props += ` name="${name}"`;
      if (id) props += ` id="${id}"`;
      if (value) props += ` value={${value}}`;
      else if (defaultValue) props += ` defaultValue={${defaultValue}}`;
      if (min) props += ` min={${min}}`;
      if (max) props += ` max={${max}}`;
      if (disabled) props += ` disabled={${disabled}}`;
      if (required) props += required;
      return `<DatePicker ${props} />`;
    },
  );

  // onChange with e.target.value — leave for manual (contains onChange)
  // Revert broken onChange replacements if any

  // type="month"
  src = src.replace(
    /<input\s+([^>]*?)type="month"([^>]*?)>/g,
    (match, before, after) => {
      const attrs = (before + after).trim();
      const name = attrs.match(/name="([^"]+)"/)?.[1];
      const value = attrs.match(/value=\{([^}]+)\}/)?.[1];
      const defaultValue = attrs.match(/defaultValue=\{([^}]+)\}/)?.[1];
      const className = attrs.match(/className="([^"]*)"/)?.[1] ?? "w-full";
      const required = attrs.includes("required") ? " required" : "";
      const id = attrs.match(/id="([^"]+)"/)?.[1];
      let props = `className="${className}"`;
      if (name) props += ` name="${name}"`;
      if (id) props += ` id="${id}"`;
      if (value) props += ` value={${value}}`;
      else if (defaultValue) props += ` defaultValue={${defaultValue}}`;
      if (required) props += required;
      return `<MonthPicker ${props} />`;
    },
  );

  // type="time"  
  src = src.replace(
    /<input\s+([^>]*?)type="time"([^>]*?)>/g,
    (match, before, after) => {
      const attrs = (before + after).trim();
      const name = attrs.match(/name="([^"]+)"/)?.[1];
      const value = attrs.match(/value=\{([^}]+)\}/)?.[1];
      const defaultValue = attrs.match(/defaultValue=\{([^}]+)\}/)?.[1];
      const className = attrs.match(/className="([^"]*)"/)?.[1] ?? "w-full";
      const required = attrs.includes("required") ? " required" : "";
      const id = attrs.match(/id="([^"]+)"/)?.[1];
      let props = `className="${className}"`;
      if (name) props += ` name="${name}"`;
      if (id) props += ` id="${id}"`;
      if (value) props += ` value={${value}}`;
      else if (defaultValue) props += ` defaultValue={${defaultValue}}`;
      if (required) props += required;
      return `<TimePicker ${props} />`;
    },
  );

  // type="datetime-local"
  src = src.replace(
    /<input\s+([^>]*?)type="datetime-local"([^>]*?)>/g,
    (match, before, after) => {
      const attrs = (before + after).trim();
      const name = attrs.match(/name="([^"]+)"/)?.[1];
      const defaultValue = attrs.match(/defaultValue=\{([^}]+)\}/)?.[1];
      const className = attrs.match(/className="([^"]*)"/)?.[1] ?? "w-full";
      const required = attrs.includes("required") ? " required" : "";
      let props = `className="${className}"`;
      if (name) props += ` name="${name}"`;
      if (defaultValue) props += ` defaultValue={${defaultValue}}`;
      if (required) props += required;
      return `<DateTimePicker ${props} />`;
    },
  );

  if (src.includes("<DatePicker") && !src.includes('from "@/components/ui/date-picker"')) {
    src = ensureImport(src, 'import { DatePicker } from "@/components/ui/date-picker";', "date-picker");
  }
  if (src.includes("<MonthPicker") && !src.includes('from "@/components/ui/month-picker"')) {
    src = ensureImport(src, 'import { MonthPicker } from "@/components/ui/month-picker";', "month-picker");
  }
  if (src.includes("<TimePicker") && !src.includes('from "@/components/ui/time-picker"')) {
    src = ensureImport(src, 'import { TimePicker } from "@/components/ui/time-picker";', "time-picker");
  }
  if (src.includes("<DateTimePicker") && !src.includes('from "@/components/ui/datetime-picker"')) {
    src = ensureImport(src, 'import { DateTimePicker } from "@/components/ui/datetime-picker";', "datetime-picker");
  }

  if (src !== original) {
    writeFileSync(file, src);
    changed++;
    console.log("updated:", file);
  }
}

console.log(`Done. ${changed} file(s) updated.`);
