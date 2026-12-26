export type SequenceRow = {
  id: string;
  type: string;
  name: string;
  description: string | null;
  format_prefix: string | null;
  format_infix: string | null;
  padding: number;
  reset_policy: string;
  next_value: number;
  year: number | null;
  is_active: boolean;
  site_id: string | null;
  created_at: string;
  /** global = ein Zähler; customer = je Kunde ein eigener Zähler. */
  counter_scope?: string | null;
};

export type SequenceFormInitial = {
  id: string;
  type: string;
  name: string;
  description: string | null;
  format_prefix: string | null;
  format_infix: string | null;
  padding: number;
  reset_policy: string;
  next_value: number;
  year: number | null;
  is_active: boolean;
  site_id: string | null;
  counter_scope?: string | null;
};

export type SiteOption = { id: string; label: string };

export function mapSequenceRowToFormInitial(row: SequenceRow): SequenceFormInitial {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    description: row.description,
    format_prefix: row.format_prefix,
    format_infix: row.format_infix,
    padding: row.padding,
    reset_policy: row.reset_policy,
    next_value: row.next_value,
    year: row.year,
    is_active: row.is_active,
    site_id: row.site_id,
    counter_scope: row.counter_scope ?? "global",
  };
}

export function buildFinanceSequencesViewById(
  sequences: SequenceRow[],
): Record<string, SequenceFormInitial> {
  const out: Record<string, SequenceFormInitial> = {};
  for (const seq of sequences) {
    out[seq.id] = mapSequenceRowToFormInitial(seq);
  }
  return out;
}

export function shortSequenceId(id: string): string {
  return id.replace(/-/g, "").slice(0, 8).toUpperCase();
}
