/**
 * Legacy-Reverse-Proxy-Pfad — gleiche Logik wie `/api/database/[...path]`.
 * Bestehende Installationen mit `/api/supabase`-URLs bleiben funktionsfähig.
 */
import {
  databaseApiProxyDELETE,
  databaseApiProxyGET,
  databaseApiProxyHEAD,
  databaseApiProxyOPTIONS,
  databaseApiProxyPATCH,
  databaseApiProxyPOST,
  databaseApiProxyPUT,
} from "@/lib/database/api-proxy.server";

export const dynamic = "force-dynamic";

export const GET = databaseApiProxyGET;
export const POST = databaseApiProxyPOST;
export const PUT = databaseApiProxyPUT;
export const PATCH = databaseApiProxyPATCH;
export const DELETE = databaseApiProxyDELETE;
export const OPTIONS = databaseApiProxyOPTIONS;
export const HEAD = databaseApiProxyHEAD;
