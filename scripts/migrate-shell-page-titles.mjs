import fs from "fs";
import path from "path";

const IMPORT_LINE = "import { ShellPageTitle } from \"@/components/shell/ShellPageTitle\";";

function walkDir(dir, acc = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (name === "node_modules" || name === ".next") continue;
    const st = fs.statSync(full);
    if (st.isDirectory()) walkDir(full, acc);
    else if (full.endsWith(".tsx")) acc.push(full);
  }
  return acc;
}

function addImport(content) {
  if (content.includes("ShellPageTitle")) return content;
  if (content.startsWith('"use client"')) {
    const idx = content.indexOf("\n");
    return content.slice(0, idx + 1) + IMPORT_LINE + "\n" + content.slice(idx + 1);
  }
  const imports = [...content.matchAll(/^import .+;\n/gm)];
  if (imports.length > 0) {
    const last = imports[imports.length - 1];
    const pos = last.index + last[0].length;
    return content.slice(0, pos) + IMPORT_LINE + "\n" + content.slice(pos);
  }
  return IMPORT_LINE + "\n" + content;
}

function migrateFile(filePath) {
  let content = fs.readFileSync(filePath, "utf8");
  if (!content.includes("text-2xl font-semibold")) return false;

  const before = content;

  content = content.replace(
    /<div className="flex items-center justify-between">\s*<div>\s*<h1 className="text-2xl font-semibold">([\s\S]*?)<\/h1>\s*<p className="text-sm text-gray-600 dark:text-gray-300">([\s\S]*?)<\/p>\s*<\/div>\s*([\s\S]*?)<\/div>/g,
    "<ShellPageTitle title={$1} description={$2} trailing={$3} />",
  );

  content = content.replace(
    /<div>\s*<h1 className="text-2xl font-semibold">([\s\S]*?)<\/h1>\s*<p className="text-sm text-gray-600 dark:text-gray-300">([\s\S]*?)<\/p>\s*<\/div>/g,
    "<ShellPageTitle title={$1} description={$2} />",
  );

  content = content.replace(
    /<h1 className="text-2xl font-semibold">([\s\S]*?)<\/h1>/g,
    "<ShellPageTitle title={$1} />",
  );

  if (content === before) return false;
  content = addImport(content);
  fs.writeFileSync(filePath, content);
  return true;
}

const roots = ["src/app/(main)", "src/components"];
let count = 0;
for (const root of roots) {
  const full = path.join(process.cwd(), root);
  if (!fs.existsSync(full)) continue;
  for (const f of walkDir(full)) {
    if (
      f.includes("ShellPageTitle.tsx") ||
      f.includes("PageShellHeader.tsx") ||
      f.includes("TreePageHeader.tsx") ||
      f.includes("CompanyPage.tsx")
    ) {
      continue;
    }
    if (f.includes("/auth/")) continue;
    if (migrateFile(f)) {
      count++;
      console.log(f);
    }
  }
}
console.log(`Migrated ${count} files`);
