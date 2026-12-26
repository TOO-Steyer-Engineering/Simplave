/**
 * P43x: Pure helpers for cross-module integration summary, project/HR/finance context, badges, and gap detection.
 * Consumes existing module read models where possible; read-only from document-operations perspective.
 */

import type {
  OperationCrossModuleLink,
  ProjectOperationalContextDto,
  HrOperationalContextDto,
  FinanceMasterContextDto,
  CrossModuleIntegrationSummaryDto,
  CrossModuleBadge,
} from "./document-operations-cross-module-types";

export function buildCrossModuleIntegrationSummary(
  links: OperationCrossModuleLink[],
  externalData?: {
    project?: ProjectOperationalContextDto | null;
    hr?: HrOperationalContextDto | null;
    finance?: FinanceMasterContextDto | null;
  }
): CrossModuleIntegrationSummaryDto {
  const gaps: string[] = [];
  let fallbackMessage: string | null = null;

  const projectLink = links.find((l) => l.linkType === "project");
  const hrLink = links.find((l) => l.linkType === "hr");
  const financeLink = links.find((l) => l.linkType === "finance_master");

  let projectContext: ProjectOperationalContextDto | null = externalData?.project ?? null;
  let hrContext: HrOperationalContextDto | null = externalData?.hr ?? null;
  let financeContext: FinanceMasterContextDto | null = externalData?.finance ?? null;

  if (projectLink) {
    if (!projectContext) {
      projectContext = {
        projectId: projectLink.externalReferenceId,
        projectCode: projectLink.externalReferenceCode,
        title: (projectLink.summaryPayload.title as string) ?? null,
        status: (projectLink.summaryPayload.status as string) ?? null,
      };
    }
    if (!projectContext?.title && !projectContext?.projectCode) {
      gaps.push("project_context_unavailable");
    }
  }

  if (hrLink) {
    if (!hrContext) {
      hrContext = {
        resourceId: hrLink.externalReferenceId,
        resourceCode: hrLink.externalReferenceCode,
        name: (hrLink.summaryPayload.name as string) ?? null,
        role: (hrLink.summaryPayload.role as string) ?? null,
      };
    }
    if (!hrContext?.name && !hrContext?.resourceCode) {
      gaps.push("hr_context_unavailable");
    }
  }

  if (financeLink) {
    if (!financeContext) {
      financeContext = {
        referenceId: financeLink.externalReferenceId,
        referenceCode: financeLink.externalReferenceCode,
        type: (financeLink.summaryPayload.type as string) ?? null,
        summary: (financeLink.summaryPayload.summary as string) ?? null,
      };
    }
    if (!financeContext?.summary && !financeContext?.referenceCode) {
      gaps.push("finance_context_unavailable");
    }
  }

  if (gaps.length > 0) {
    fallbackMessage = "Some linked context is unavailable";
  }

  return {
    projectContext,
    hrContext,
    financeContext,
    gaps,
    fallbackMessage,
  };
}

export function summarizeProjectOperationalContext(
  link: OperationCrossModuleLink
): ProjectOperationalContextDto {
  return {
    projectId: link.externalReferenceId,
    projectCode: link.externalReferenceCode,
    title: (link.summaryPayload.title as string) ?? null,
    status: (link.summaryPayload.status as string) ?? null,
  };
}

export function summarizeHrOperationalContext(link: OperationCrossModuleLink): HrOperationalContextDto {
  return {
    resourceId: link.externalReferenceId,
    resourceCode: link.externalReferenceCode,
    name: (link.summaryPayload.name as string) ?? null,
    role: (link.summaryPayload.role as string) ?? null,
  };
}

export function summarizeFinanceMasterContext(link: OperationCrossModuleLink): FinanceMasterContextDto {
  return {
    referenceId: link.externalReferenceId,
    referenceCode: link.externalReferenceCode,
    type: (link.summaryPayload.type as string) ?? null,
    summary: (link.summaryPayload.summary as string) ?? null,
  };
}

export function computeCrossModuleBadge(summary: CrossModuleIntegrationSummaryDto): CrossModuleBadge {
  if (summary.gaps.length > 0) return "unavailable";
  const hasAny = summary.projectContext || summary.hrContext || summary.financeContext;
  return hasAny ? "linked" : "partial";
}

export function detectCrossModuleGaps(summary: CrossModuleIntegrationSummaryDto): string[] {
  return [...summary.gaps];
}
