/**
 * Gemeinsamer Fallkatalog fuer die Rechteauflösung.
 *
 * Genutzt von src/lib/notes/__tests__/permission-resolution.test.ts und —
 * in derselben Reihenfolge und mit denselben Erwartungen — von
 * scripts/verify-notes-rls.sql. Aendert sich hier ein Fall, muss er dort
 * mitgeaendert werden, sonst laufen TypeScript-Fassung und Policy auseinander.
 */
import type {
  NotePermission,
  NoteShareRule,
  NoteSubject,
  NoteViewerContext,
} from "@/lib/notes/types";

const OWNER = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";
const ROLE_SITE_LEAD = "33333333-3333-3333-3333-333333333333";
const DEPT_OFFICE = "44444444-4444-4444-4444-444444444444";
const ROOT_FOLDER = "55555555-5555-5555-5555-555555555555";
const SUB_FOLDER = "66666666-6666-6666-6666-666666666666";
const NOTE = "77777777-7777-7777-7777-777777777777";

export type PermissionCase = {
  name: string;
  note: NoteSubject;
  viewer: NoteViewerContext;
  shares: NoteShareRule[];
  expected: NotePermission;
};

function companyNote(inheritShares = true): NoteSubject {
  return {
    id: NOTE,
    ownerId: OWNER,
    inheritShares,
    folder: {
      id: SUB_FOLDER,
      scope: "company",
      ownerId: OWNER,
      ancestorIds: [ROOT_FOLDER],
    },
  };
}

function personalNote(): NoteSubject {
  return {
    id: NOTE,
    ownerId: OWNER,
    inheritShares: true,
    folder: {
      id: SUB_FOLDER,
      scope: "personal",
      ownerId: OWNER,
      ancestorIds: [ROOT_FOLDER],
    },
  };
}

function stranger(overrides: Partial<NoteViewerContext> = {}): NoteViewerContext {
  return {
    userId: OTHER,
    roleIds: [],
    departmentId: null,
    canManageNotes: false,
    ...overrides,
  };
}

export const PERMISSION_CASES: PermissionCase[] = [
  {
    name: "Eigentuemer darf schreiben",
    note: companyNote(),
    viewer: { userId: OWNER, roleIds: [], departmentId: null, canManageNotes: false },
    shares: [],
    expected: "write",
  },
  {
    name: "Fremder ohne Freigabe sieht nichts",
    note: companyNote(),
    viewer: stranger(),
    shares: [],
    expected: "none",
  },
  {
    name: "notes.manage darf im Unternehmensbereich schreiben",
    note: companyNote(),
    viewer: stranger({ canManageNotes: true }),
    shares: [],
    expected: "write",
  },
  {
    name: "notes.manage sieht fremde persoenliche Notizen nicht",
    note: personalNote(),
    viewer: stranger({ canManageNotes: true }),
    shares: [],
    expected: "none",
  },
  {
    name: "Freigabe an die Person direkt an der Notiz",
    note: companyNote(),
    viewer: stranger(),
    shares: [
      { targetType: "note", targetId: NOTE, granteeType: "user", granteeId: OTHER, permission: "read" },
    ],
    expected: "read",
  },
  {
    name: "Freigabe am direkten Ordner wird geerbt",
    note: companyNote(),
    viewer: stranger(),
    shares: [
      { targetType: "folder", targetId: SUB_FOLDER, granteeType: "user", granteeId: OTHER, permission: "write" },
    ],
    expected: "write",
  },
  {
    name: "Freigabe am Vorfahren wird geerbt",
    note: companyNote(),
    viewer: stranger(),
    shares: [
      { targetType: "folder", targetId: ROOT_FOLDER, granteeType: "user", granteeId: OTHER, permission: "read" },
    ],
    expected: "read",
  },
  {
    name: "Vererbung abgeschaltet blendet Ordner-Freigaben aus",
    note: companyNote(false),
    viewer: stranger(),
    shares: [
      { targetType: "folder", targetId: ROOT_FOLDER, granteeType: "user", granteeId: OTHER, permission: "write" },
    ],
    expected: "none",
  },
  {
    name: "Vererbung abgeschaltet laesst Notiz-Freigaben gelten",
    note: companyNote(false),
    viewer: stranger(),
    shares: [
      { targetType: "note", targetId: NOTE, granteeType: "user", granteeId: OTHER, permission: "write" },
    ],
    expected: "write",
  },
  {
    name: "Rollenfreigabe greift bei passender Rolle",
    note: companyNote(),
    viewer: stranger({ roleIds: [ROLE_SITE_LEAD] }),
    shares: [
      { targetType: "folder", targetId: ROOT_FOLDER, granteeType: "role", granteeId: ROLE_SITE_LEAD, permission: "read" },
    ],
    expected: "read",
  },
  {
    name: "Rollenfreigabe greift nicht bei anderer Rolle",
    note: companyNote(),
    viewer: stranger({ roleIds: [DEPT_OFFICE] }),
    shares: [
      { targetType: "folder", targetId: ROOT_FOLDER, granteeType: "role", granteeId: ROLE_SITE_LEAD, permission: "read" },
    ],
    expected: "none",
  },
  {
    name: "Abteilungsfreigabe greift bei passender Abteilung",
    note: companyNote(),
    viewer: stranger({ departmentId: DEPT_OFFICE }),
    shares: [
      { targetType: "folder", targetId: SUB_FOLDER, granteeType: "department", granteeId: DEPT_OFFICE, permission: "write" },
    ],
    expected: "write",
  },
  {
    name: "Abteilungsfreigabe greift nicht ohne Abteilung",
    note: companyNote(),
    viewer: stranger({ departmentId: null }),
    shares: [
      { targetType: "folder", targetId: SUB_FOLDER, granteeType: "department", granteeId: DEPT_OFFICE, permission: "write" },
    ],
    expected: "none",
  },
  {
    name: "Unternehmensweite Freigabe gilt fuer alle",
    note: companyNote(),
    viewer: stranger(),
    shares: [
      { targetType: "folder", targetId: ROOT_FOLDER, granteeType: "everyone", granteeId: null, permission: "read" },
    ],
    expected: "read",
  },
  {
    name: "Hoechste Stufe gewinnt bei mehreren Freigaben",
    note: companyNote(),
    viewer: stranger({ roleIds: [ROLE_SITE_LEAD] }),
    shares: [
      { targetType: "folder", targetId: ROOT_FOLDER, granteeType: "everyone", granteeId: null, permission: "read" },
      { targetType: "folder", targetId: SUB_FOLDER, granteeType: "role", granteeId: ROLE_SITE_LEAD, permission: "write" },
    ],
    expected: "write",
  },
  {
    name: "Freigabe an einen fremden Ordner wirkt nicht",
    note: companyNote(),
    viewer: stranger(),
    shares: [
      { targetType: "folder", targetId: "88888888-8888-8888-8888-888888888888", granteeType: "everyone", granteeId: null, permission: "write" },
    ],
    expected: "none",
  },
];
