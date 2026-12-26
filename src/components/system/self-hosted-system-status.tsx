"use client";

import * as React from "react";
import { ConfigureStatusRow } from "@/components/system/ConfigureStatusRow";
import { getDockerStatusAction, type DockerStatusResult } from "@/app/configure/database/docker-actions";
import { useT } from "@/i18n/useT";

function portStatusLabel(
  status: DockerStatusResult,
  t: ReturnType<typeof useT>,
  fallbackPort?: number,
): string {
  const { port } = status;
  let text = port.free
    ? port.ownedByOurContainer
      ? t("configureDatabase.docker.portUsedByContainer", { port: port.port })
      : t("configureDatabase.docker.portFree", { port: port.port })
    : t("configureDatabase.docker.portBusy", {
        port: port.port ?? fallbackPort ?? 0,
      });

  if (!port.free && port.ownerProcess) {
    text += ` (${port.ownerProcess})`;
  }

  return text;
}

export function useSelfHostedDockerStatus(enabled: boolean) {
  const [status, setStatus] = React.useState<DockerStatusResult | null>(null);

  const refresh = React.useCallback(async () => {
    if (!enabled) {
      setStatus(null);
      return;
    }
    const result = await getDockerStatusAction();
    setStatus(result);
  }, [enabled]);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  return { status, refresh };
}

export function SelfHostedSystemStatusRows({
  status,
}: {
  status: DockerStatusResult | null;
}) {
  const t = useT();

  if (!status) return null;

  const dockerAvailable = status.availability.available;
  const dockerVersionLabel = dockerAvailable
    ? (status.availability.version ?? t("configureDatabase.docker.prerequisitesItem1"))
    : t("configureDatabase.status.dockerUnavailable");

  const platformLabel = status.platform?.prettyName
    ? `${status.platform.prettyName} (${status.platform.arch})`
    : "—";

  return (
    <>
      <ConfigureStatusRow
        label={t("configureDatabase.docker.platformLabel")}
        value={platformLabel}
      />
      <ConfigureStatusRow
        label={t("configureDatabase.status.versionLabel")}
        value={dockerVersionLabel}
      />
      <ConfigureStatusRow
        label={t("configureDatabase.docker.portLabel")}
        value={portStatusLabel(status, t, status.config?.port)}
      />
    </>
  );
}

export function SelfHostedDockerUnavailableNotice({
  status,
}: {
  status: DockerStatusResult | null;
}) {
  const t = useT();

  if (!status || status.availability.available) return null;

  return (
    <div className="mt-3 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn-fg)]">
      {t("configureDatabase.docker.dockerUnavailable")}
    </div>
  );
}
