"use server";

import { headers } from "next/headers";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  type PublicKeyCredentialCreationOptionsJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoUint8Array } from "@simplewebauthn/server/helpers";

import { createClient } from "@/lib/database/server";
import { PASSKEY_RP_NAME, suggestPasskeyName } from "@/lib/auth/passkeys";
import {
  consumePasskeyChallenge,
  deleteUserPasskey,
  insertUserPasskey,
  listUserPasskeys,
  resolveRequestRelyingParty,
  storePasskeyChallenge,
} from "@/lib/auth/passkeys.server";

export type PasskeyListItem = {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
};

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function listMyPasskeysAction(): Promise<{ items?: PasskeyListItem[]; error?: string }> {
  const user = await requireUser();
  if (!user) return { error: "not_authenticated" };
  try {
    const rows = await listUserPasskeys(user.id);
    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        createdAt: row.created_at,
        lastUsedAt: row.last_used_at,
      })),
    };
  } catch {
    return { error: "load_failed" };
  }
}

export async function startPasskeyRegistrationAction(): Promise<{
  options?: PublicKeyCredentialCreationOptionsJSON;
  challengeId?: string;
  error?: string;
}> {
  const user = await requireUser();
  if (!user?.email) return { error: "not_authenticated" };
  const rp = await resolveRequestRelyingParty();
  if (!rp) return { error: "unsupported_host" };

  const existing = await listUserPasskeys(user.id).catch(() => []);
  const options = await generateRegistrationOptions({
    rpName: PASSKEY_RP_NAME,
    rpID: rp.rpID,
    userID: isoUint8Array.fromUTF8String(user.id),
    userName: user.email,
    userDisplayName: String(user.user_metadata?.display_name ?? user.email),
    attestationType: "none",
    excludeCredentials: existing.map((p) => ({ id: p.credential_id, transports: p.transports })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  const challengeId = await storePasskeyChallenge({
    challenge: options.challenge,
    purpose: "registration",
    userId: user.id,
  });
  return { options, challengeId };
}

export async function finishPasskeyRegistrationAction(
  challengeId: string,
  response: RegistrationResponseJSON,
): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!user) return { error: "not_authenticated" };
  const rp = await resolveRequestRelyingParty();
  if (!rp) return { error: "unsupported_host" };

  const expectedChallenge = await consumePasskeyChallenge({
    id: challengeId,
    purpose: "registration",
    userId: user.id,
  });
  if (!expectedChallenge) return { error: "challenge_expired" };

  try {
    const { verified, registrationInfo } = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: true,
    });
    if (!verified || !registrationInfo) return { error: "verification_failed" };

    const { credential, credentialDeviceType, credentialBackedUp } = registrationInfo;
    await insertUserPasskey({
      userId: user.id,
      credentialId: credential.id,
      publicKey: credential.publicKey,
      counter: credential.counter,
      transports: credential.transports ?? response.response.transports ?? [],
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      name: suggestPasskeyName((await headers()).get("user-agent")),
    });
    return {};
  } catch {
    return { error: "verification_failed" };
  }
}

export async function deleteMyPasskeyAction(id: string): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!user) return { error: "not_authenticated" };
  const removed = await deleteUserPasskey(user.id, id);
  return removed ? {} : { error: "not_found" };
}
