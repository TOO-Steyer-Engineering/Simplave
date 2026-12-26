import "server-only";

import nodemailer from "nodemailer";

import { getRuntimeSystemMailConfig, type StoredSystemMailConfig } from "@/lib/database/runtime.server";

/**
 * Systemmails (Passwort vergessen, Einladungen) über einen SMTP-Server der Installation.
 * Quelle: Data Hosting → System-E-Mail (runtime-config.json) oder Umgebung SIMPLAVE_SMTP_*.
 * Ohne Konfiguration verschickt Simplave keine Systemmails; Anfragen gehen dann an den Admin.
 */

export type SystemMailConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromAddress: string;
  fromName: string;
};

export type SystemMailMessage = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  /** Antworten gehen an diese Adresse statt an den Systemabsender (z. B. Bauleitung). */
  replyTo?: string;
  bcc?: string | string[];
  /** Absendername für diese Mail, z. B. „Muster Bau GmbH“; Adresse bleibt die des Systems. */
  fromName?: string;
  attachments?: { filename: string; content: Uint8Array; contentType: string }[];
};

const clean = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export function normalizeSystemMailConfig(stored: StoredSystemMailConfig | null | undefined): SystemMailConfig | null {
  const host = clean(stored?.host);
  const fromAddress = clean(stored?.fromAddress) || clean(stored?.user);
  if (!host || !fromAddress) return null;
  const port = Number(stored?.port) || 587;
  return {
    host,
    port,
    secure: stored?.secure ?? port === 465,
    user: clean(stored?.user),
    password: typeof stored?.password === "string" ? stored.password : "",
    fromAddress,
    fromName: clean(stored?.fromName) || "Simplave",
  };
}

function configFromEnv(): SystemMailConfig | null {
  return normalizeSystemMailConfig({
    host: process.env.SIMPLAVE_SMTP_HOST,
    port: Number(process.env.SIMPLAVE_SMTP_PORT) || null,
    secure: process.env.SIMPLAVE_SMTP_SECURE ? process.env.SIMPLAVE_SMTP_SECURE === "1" : null,
    user: process.env.SIMPLAVE_SMTP_USER,
    password: process.env.SIMPLAVE_SMTP_PASS,
    fromAddress: process.env.SIMPLAVE_SMTP_FROM,
    fromName: process.env.SIMPLAVE_SMTP_FROM_NAME,
  });
}

export async function getSystemMailConfig(): Promise<SystemMailConfig | null> {
  return normalizeSystemMailConfig(await getRuntimeSystemMailConfig()) ?? configFromEnv();
}

export async function isSystemMailConfigured(): Promise<boolean> {
  return (await getSystemMailConfig()) !== null;
}

/** Verschickt eine Systemmail; wirft bei fehlender Konfiguration oder SMTP-Fehler. */
export async function sendSystemMail(message: SystemMailMessage, override?: SystemMailConfig): Promise<void> {
  const config = override ?? (await getSystemMailConfig());
  if (!config) throw new Error("system_mail_not_configured");
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.user ? { user: config.user, pass: config.password } : undefined,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
  await transport.sendMail({
    from: { name: message.fromName?.trim() || config.fromName, address: config.fromAddress },
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
    replyTo: message.replyTo,
    bcc: message.bcc,
    attachments: message.attachments?.map((a) => ({
      filename: a.filename,
      content: Buffer.from(a.content),
      contentType: a.contentType,
    })),
  });
}
