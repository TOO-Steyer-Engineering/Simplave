import "server-only";

import { headers } from "next/headers";
import type { AuthenticatorTransportFuture } from "@simplewebauthn/server";

import { createServiceRoleClient } from "@/lib/database/server";
import {
  byteaHexToBytes,
  bytesToByteaHex,
  resolvePasskeyRelyingParty,
  type PasskeyRelyingParty,
} from "./passkeys";

export type StoredPasskey = {
  id: string;
  user_id: string;
  credential_id: string;
  public_key: Uint8Array<ArrayBuffer>;
  counter: number;
  transports: AuthenticatorTransportFuture[];
  name: string;
  created_at: string;
  last_used_at: string | null;
};

type PasskeyRow = Omit<StoredPasskey, "public_key"> & { public_key: string };

export async function resolveRequestRelyingParty(): Promise<PasskeyRelyingParty | null> {
  const h = await headers();
  return resolvePasskeyRelyingParty({
    host: h.get("x-forwarded-host") ?? h.get("host"),
    proto: h.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http"),
    rpIdOverride: process.env.SIMPLAVE_PASSKEY_RP_ID,
  });
}

export async function storePasskeyChallenge(params: {
  challenge: string;
  purpose: "registration" | "authentication";
  userId?: string;
}): Promise<string> {
  const service = await createServiceRoleClient();
  // Abgelaufene Challenges nebenbei aufräumen.
  await service.from("passkey_challenges").delete().lt("expires_at", new Date().toISOString());
  const { data, error } = await service
    .from("passkey_challenges")
    .insert({ challenge: params.challenge, purpose: params.purpose, user_id: params.userId ?? null })
    .select("id")
    .single();
  if (error || !data) throw new Error("passkey_challenge_store_failed");
  return data.id as string;
}

/** Löscht die Challenge und gibt sie zurück — jede Challenge ist genau einmal gültig. */
export async function consumePasskeyChallenge(params: {
  id: string;
  purpose: "registration" | "authentication";
  userId?: string;
}): Promise<string | null> {
  const service = await createServiceRoleClient();
  const { data } = await service
    .from("passkey_challenges")
    .delete()
    .eq("id", params.id)
    .eq("purpose", params.purpose)
    .gt("expires_at", new Date().toISOString())
    .select("challenge, user_id")
    .maybeSingle();
  if (!data) return null;
  if (params.userId && data.user_id !== params.userId) return null;
  return data.challenge as string;
}

function toStoredPasskey(row: PasskeyRow): StoredPasskey {
  return { ...row, counter: Number(row.counter), public_key: byteaHexToBytes(row.public_key) };
}

const PASSKEY_COLUMNS =
  "id, user_id, credential_id, public_key, counter, transports, name, created_at, last_used_at";

export async function listUserPasskeys(userId: string): Promise<StoredPasskey[]> {
  const service = await createServiceRoleClient();
  const { data, error } = await service
    .from("user_passkeys")
    .select(PASSKEY_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw new Error("passkey_list_failed");
  return ((data ?? []) as PasskeyRow[]).map(toStoredPasskey);
}

export async function findPasskeyByCredentialId(credentialId: string): Promise<StoredPasskey | null> {
  const service = await createServiceRoleClient();
  const { data } = await service
    .from("user_passkeys")
    .select(PASSKEY_COLUMNS)
    .eq("credential_id", credentialId)
    .maybeSingle();
  return data ? toStoredPasskey(data as PasskeyRow) : null;
}

export async function insertUserPasskey(params: {
  userId: string;
  credentialId: string;
  publicKey: Uint8Array;
  counter: number;
  transports: string[];
  deviceType: string;
  backedUp: boolean;
  name: string;
}): Promise<void> {
  const service = await createServiceRoleClient();
  const { error } = await service.from("user_passkeys").insert({
    user_id: params.userId,
    credential_id: params.credentialId,
    public_key: bytesToByteaHex(params.publicKey),
    counter: params.counter,
    transports: params.transports,
    device_type: params.deviceType,
    backed_up: params.backedUp,
    name: params.name,
  });
  if (error) throw new Error("passkey_store_failed");
}

export async function markPasskeyUsed(id: string, counter: number): Promise<void> {
  const service = await createServiceRoleClient();
  await service
    .from("user_passkeys")
    .update({ counter, last_used_at: new Date().toISOString() })
    .eq("id", id);
}

export async function deleteUserPasskey(userId: string, id: string): Promise<boolean> {
  const service = await createServiceRoleClient();
  const { data } = await service
    .from("user_passkeys")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  return (data ?? []).length > 0;
}
