import type { SupabaseClient, User } from "@supabase/supabase-js";

export type JsonSchema = {
  type: "object";
  properties: Record<string, unknown>;
  required?: string[];
  additionalProperties?: boolean;
};

export type McpToolContext = {
  supabase: SupabaseClient;
  user: User;
  connectionId: string;
  /** Aktive Firma dieser Person (profiles.active_tenant_id bzw. tenant_id). */
  tenantId: string | null;
};

export type McpTool = {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  annotations?: {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
  /** Standard: Claude muss in der aktiven Firma eingeschaltet sein. */
  allowWhenDisabled?: boolean;
  /** Aufruf im Protokoll festhalten (alle schreibenden Werkzeuge). */
  audit?: boolean;
  run(args: Record<string, unknown>, ctx: McpToolContext): Promise<unknown>;
};

/** Fehler, den Claude lesen und beheben kann (falsche Eingabe, fehlende Rechte, Bestätigung fehlt). */
export class McpToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "McpToolError";
  }
}
