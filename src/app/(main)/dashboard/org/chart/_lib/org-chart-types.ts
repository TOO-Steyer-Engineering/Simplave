/** Typen für das Firmenorganigramm (Abteilungsbaum + Mitarbeiter + Projektzuordnung). */

export type OrgChartProjectBadge = {
  projectId: string;
  code: string | null;
  name: string;
  /** project_lead / pl / tpl gelten als Lead-Rollen. */
  isLead: boolean;
};

export type OrgChartPerson = {
  id: string;
  firstName: string;
  lastName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  mobilePhone: string | null;
  photoUrl: string | null;
  departmentId: string | null;
  projects: OrgChartProjectBadge[];
};

export type OrgChartDepartment = {
  id: string;
  name: string;
  code: string | null;
  parentDepartmentId: string | null;
  headEmployeeId: string | null;
};

export type OrgChartProjectOption = {
  id: string;
  code: string | null;
  name: string;
};

/** Sentinel-Id des Pseudo-Knotens „Ohne Abteilung" (Label übersetzt die UI). */
export const ORG_CHART_NO_DEPARTMENT_ID = "__no_department__";

export type OrgTreeNode = {
  id: string;
  name: string;
  code: string | null;
  /** true beim Pseudo-Knoten „Ohne Abteilung". */
  isVirtual: boolean;
  head: OrgChartPerson | null;
  /** Mitglieder ohne die Leitung. */
  members: OrgChartPerson[];
  children: OrgTreeNode[];
};

export type OrgChartContext = {
  departments: OrgChartDepartment[];
  people: OrgChartPerson[];
  projects: OrgChartProjectOption[];
  canEdit: boolean;
  canOpenHr: boolean;
};
