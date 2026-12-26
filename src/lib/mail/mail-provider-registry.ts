/**
 * P1: Mail Provider Registry
 * Central factory for resolving the active mail provider.
 * Respects environment configuration and mail settings.
 *
 * Provider selection: MAIL_PROVIDER env var → fallback to "mock".
 * Productive mode requires RESEND_API_KEY.
 */

import type { MailProviderAdapter, MailProviderType, MailProviderConfig } from "./mail-provider-adapter";
import { MockMailProvider } from "./mail-provider-adapter";
import { MailServiceMailProvider } from "./mailservice-provider";
import { ResendMailProvider } from "./resend-provider";

export type MailProviderRegistryConfig = {
  provider: MailProviderType;
  isProductionMode: boolean;
  fallbackToMock: boolean;
};

export function getMailProviderConfig(): MailProviderRegistryConfig {
  const envProvider = (process.env.MAIL_PROVIDER ?? "mock").toLowerCase() as MailProviderType;
  const isProduction = process.env.NODE_ENV === "production";

  return {
    provider: envProvider,
    isProductionMode: isProduction,
    fallbackToMock: !isProduction && envProvider === "mock",
  };
}

export function resolveMailProvider(
  overrideType?: MailProviderType,
  options?: { tenantId?: string },
): MailProviderAdapter {
  const config = getMailProviderConfig();
  const type = overrideType ?? config.provider;

  switch (type) {
    case "resend":
      return new ResendMailProvider();
    case "mailservice":
      // Versand ueber das neue Mail-Modul (mail.email_messages + mail.jobs,
      // easyerp-mail-worker sendet ueber das Mandanten-Postfach).
      if (!options?.tenantId) {
        throw new Error(`Mail provider "mailservice" requires a tenantId.`);
      }
      return new MailServiceMailProvider(options.tenantId);
    case "mock":
      return new MockMailProvider();
    default:
      if (config.isProductionMode) {
        throw new Error(
          `Mail provider "${type}" is not implemented. Available: resend, mailservice, mock.`,
        );
      }
      return new MockMailProvider();
  }
}

export function getProviderStatus(): {
  activeProvider: MailProviderType;
  isConfigured: boolean;
  issues: string[];
} {
  const config = getMailProviderConfig();
  const provider = resolveMailProvider();
  const validation = provider.validateConfig();

  return {
    activeProvider: provider.type,
    isConfigured: validation.valid,
    issues: validation.issues,
  };
}
