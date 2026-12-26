import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SOFT_RADIUS = /\brounded-(?:sm|md|lg|xl|2xl|3xl)\b/;

function walk(dir: string, acc: string[]) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "__tests__") continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, acc);
      continue;
    }
    if (!/\.(tsx|ts|css)$/.test(name)) continue;
    if (/\.test\.(ts|tsx)$/.test(name)) continue;
    acc.push(full);
  }
}

export function simplaveSoftRadiusHits(root: string): { file: string; line: number; text: string }[] {
  const files: string[] = [];
  walk(root, files);
  const hits: { file: string; line: number; text: string }[] = [];
  for (const file of files) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((text, index) => {
      if (!SOFT_RADIUS.test(text)) return;
      hits.push({ file, line: index + 1, text: text.trim() });
    });
  }
  return hits;
}
