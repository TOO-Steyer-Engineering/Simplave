export const INTERNAL_CUSTOMER_ID = "__internal__";

export type TimesheetOrigin = "punch" | "manual";

export type SegmentForTimesheet = {
  id: string;
  workDate: string;
  startedAt: string;
  endedAt: string | null;
  segmentType: "PROJECT" | "INTERNAL" | "BREAK";
  projectId: string | null;
  projectName: string | null;
  workLineId: string | null;
  workLineTitle: string | null;
  customerId: string | null;
  customerName: string | null;
  note: string | null;
  origin: TimesheetOrigin;
  sessionId: string;
  /** Session clock-in; used for display when the session has one closed work line. */
  sessionStartedAt?: string | null;
  /** Session clock-out; used for display when the session has one closed work line. */
  sessionEndedAt?: string | null;
};

export type TimesheetLine = {
  id: string;
  sessionId: string;
  origin: TimesheetOrigin;
  startedAt: string;
  endedAt: string | null;
  running: boolean;
  breakMinutes: number;
  netHours: number;
  note: string | null;
  projectId: string | null;
  projectLabel: string;
  workLineId: string | null;
};

export type TimesheetProjectGroup = {
  projectId: string | null;
  projectLabel: string;
  lines: TimesheetLine[];
};

export type TimesheetCustomerGroup = {
  customerId: string;
  customerName: string;
  isInternal: boolean;
  projects: TimesheetProjectGroup[];
};

export type TimesheetDayGroup = {
  workDate: string;
  customers: TimesheetCustomerGroup[];
};
