"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { getRuntimeDatabaseProvider, getRuntimeSystemMailConfig, setRuntimeSystemMailConfig } from "@/lib/database/runtime.server";
import { normalizeSystemMailConfig, sendSystemMail } from "@/lib/mail/system-mail.server";
import { Routes } from "@/lib/routes";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { canSeeDataHostingNav, getMainAccessContext } from "@/lib/server/main-access";

export type SystemMailActionResult = { ok: true; message: "saved" | "removed" | "test_sent" } | { ok: false; error: string };

async function requireDataHostingAdmin(): Promise<{ email: string | null } | null> {
  const ctx = await requireRequestAccessContext(Routes.auth.login);
  const [access, provider] = await Promise.all([getMainAccessContext(ctx.supabase, ctx.roles), getRuntimeDatabaseProvider()]);
  if (!canSeeDataHostingNav(access, ctx.roles, provider)) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { email: user?.email ?? null };
}

function readForm(formData: FormData, previousPassword: string | null | undefined) {
  const password = String(formData.get("password") ?? "");
  const port = Number(formData.get("port") ?? 587);
  return {
    host: String(formData.get("host") ?? "").trim(),
    port: Number.isFinite(port) && port > 0 && port < 65536 ? port : 587,
    secure: String(formData.get("security") ?? "starttls") === "tls",
    user: String(formData.get("user") ?? "").trim(),
    // Leeres Feld = gespeichertes Passwort behalten.
    password: password || previousPassword || "",
    fromAddress: String(formData.get("fromAddress") ?? "").trim(),
    fromName: String(formData.get("fromName") ?? "").trim() || "Simplave",
  };
}

export async function saveSystemMailAction(formData: FormData): Promise<SystemMailActionResult> {
  if (!(await requireDataHostingAdmin())) return { ok: false, error: "forbidden" };
  const previous = await getRuntimeSystemMailConfig();
  const next = readForm(formData, previous?.password);
  if (!next.host && !next.fromAddress) {
    await setRuntimeSystemMailConfig(null);
    revalidatePath(Routes.settings.dataHosting.mail);
    return { ok: true, message: "removed" };
  }
  if (!normalizeSystemMailConfig(next)) return { ok: false, error: "incomplete" };
  await setRuntimeSystemMailConfig(next);
  revalidatePath(Routes.settings.dataHosting.mail);
  return { ok: true, message: "saved" };
}

/** Testet die Eingaben im Formular (auch ungespeichert) mit einer Mail an den angemeldeten Admin. */
export async function sendSystemTestMailAction(formData: FormData): Promise<SystemMailActionResult> {
  const admin = await requireDataHostingAdmin();
  if (!admin) return { ok: false, error: "forbidden" };
  if (!admin.email) return { ok: false, error: "no_recipient" };
  const previous = await getRuntimeSystemMailConfig();
  const config = normalizeSystemMailConfig(readForm(formData, previous?.password));
  if (!config) return { ok: false, error: "incomplete" };
  try {
    await sendSystemMail(
      {
        to: admin.email,
        subject: "Simplave: Testmail",
        text: "Diese Testmail kommt vom Systemversand deiner Simplave-Installation. Passwort-Links und Einladungen gehen über diesen Server raus.",
      },
      config,
    );
    return { ok: true, message: "test_sent" };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `send_failed:${detail.slice(0, 200)}` };
  }
}
