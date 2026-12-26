import "server-only";

import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import {
  DEFAULT_N8N_OPTIONS,
  importN8nWorkflowFile,
  isContainerRunning,
} from "@/lib/runtime/docker.server";
import { getRuntimeN8nConfig } from "@/lib/database/runtime.server";

const TEMPLATES_DIR = path.join(process.cwd(), "automations", "templates");
const MANIFEST_PATH = path.join(TEMPLATES_DIR, "index.json");

export type N8nTemplateMeta = {
  id: string;
  file: string;
  category: string;
  title: string;
  description: string;
};

type TemplateManifest = {
  version?: number;
  description?: string;
  templates?: N8nTemplateMeta[];
};

/** Liest das Vorlagen-Manifest (für die Galerie in der UI). */
export async function listN8nTemplates(): Promise<N8nTemplateMeta[]> {
  if (!existsSync(MANIFEST_PATH)) return [];
  try {
    const raw = await readFile(MANIFEST_PATH, "utf8");
    const parsed = JSON.parse(raw) as TemplateManifest;
    const templates = Array.isArray(parsed.templates) ? parsed.templates : [];
    return templates.filter(
      (t): t is N8nTemplateMeta =>
        typeof t?.id === "string" && typeof t?.file === "string" && typeof t?.title === "string",
    );
  } catch {
    return [];
  }
}

export type ImportTemplatesResult = {
  imported: number;
  failed: string[];
};

/**
 * Importiert alle Vorlagen aus dem Manifest in den laufenden n8n-Container.
 * Best-effort: einzelne Fehlschläge brechen den Gesamt-Import nicht ab.
 */
export async function importDefaultN8nTemplates(params: {
  containerName?: string;
}): Promise<ImportTemplatesResult> {
  const stored = await getRuntimeN8nConfig();
  const containerName =
    params.containerName ?? stored?.containerName ?? DEFAULT_N8N_OPTIONS.containerName;

  if (!(await isContainerRunning(containerName))) {
    return { imported: 0, failed: ["container_not_running"] };
  }

  const templates = await listN8nTemplates();
  let imported = 0;
  const failed: string[] = [];

  for (const template of templates) {
    const hostPath = path.join(TEMPLATES_DIR, template.file);
    if (!existsSync(hostPath)) {
      failed.push(template.id);
      continue;
    }
    try {
      await importN8nWorkflowFile(containerName, hostPath, template.file);
      imported += 1;
    } catch {
      failed.push(template.id);
    }
  }

  return { imported, failed };
}
