import fs from "fs";
import path from "path";

const IMPORT = "import { ShellPageTitle } from \"@/components/shell/ShellPageTitle\";\n";

const patterns = [
  {
    re: /<div>\s*<h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">([\s\S]*?)<\/h1>\s*<p className="mt-1 text-sm text-gray-600 dark:text-gray-300">([\s\S]*?)<\/p>\s*<\/div>/g,
    rep: "<ShellPageTitle title={$1} description={$2} />",
  },
  {
    re: /<h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">([\s\S]*?)<\/h1>/g,
    rep: "<ShellPageTitle title={$1} />",
  },
  {
    re: /<h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-50">\s*([\s\S]*?)\s*<\/h1>/g,
    rep: "<ShellPageTitle title={$1} />",
  },
  {
    re: /<div>\s*<h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">\s*([\s\S]*?)\s*<\/h1>\s*<p className="text-sm text-gray-600 dark:text-gray-300 mt-1\.5">([\s\S]*?)<\/p>\s*<\/div>/g,
    rep: "<ShellPageTitle title={$1} description={$2} />",
  },
  {
    re: /<h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100 print:text-gray-900">\s*([\s\S]*?)\s*<\/h1>/g,
    rep: "<ShellPageTitle title={$1} />",
  },
  {
    re: /<h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">\s*([\s\S]*?)\s*<\/h1>/g,
    rep: "<ShellPageTitle title={$1} />",
  },
];

function walk(d, acc = []) {
  for (const n of fs.readdirSync(d)) {
    const p = path.join(d, n);
    if (n === "node_modules") continue;
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, acc);
    else if (p.endsWith(".tsx")) acc.push(p);
  }
  return acc;
}

function addImport(c) {
  if (c.includes("ShellPageTitle from")) return c;
  const m = [...c.matchAll(/^import .+;\n/gm)];
  if (m.length) {
    const last = m[m.length - 1];
    const pos = last.index + last[0].length;
    return c.slice(0, pos) + IMPORT + c.slice(pos);
  }
  return IMPORT + c;
}

let n = 0;
const roots = [
  "src/app/(main)/dashboard/finance",
  "src/app/(main)/dashboard/hr/hr-core-contract-types",
];
for (const root of roots) {
  const full = path.join(process.cwd(), root);
  if (!fs.existsSync(full)) continue;
  const files = root.endsWith(".tsx") ? [full] : walk(full);
  for (const f of files) {
    let c = fs.readFileSync(f, "utf8");
    let updated = c;
    for (const { re, rep } of patterns) updated = updated.replace(re, rep);
    if (updated === c) continue;
    updated = addImport(updated);
    fs.writeFileSync(f, updated);
    n++;
    console.log(f);
  }
}
console.log("total", n);
