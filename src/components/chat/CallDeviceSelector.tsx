"use client";

import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import { MOBILE_TAP_CONTROL_CLASS } from "@/lib/ui/mobile-tap";
import { cn } from "@/lib/utils";

import { CALL_START_I18N, translateCallStart } from "./call-start-i18n";

export type CallDeviceSelectorProps = {
  microphones: MediaDeviceInfo[];
  cameras: MediaDeviceInfo[];
  microphoneDeviceId: string | null;
  cameraDeviceId: string | null;
  videoEnabled: boolean;
  disabled?: boolean;
  loading?: boolean;
  onMicrophoneChange(deviceId: string | null): void;
  onCameraChange(deviceId: string | null): void;
};

function deviceLabel(
  t: (key: string, vars?: Record<string, string | number>) => string,
  device: MediaDeviceInfo,
  index: number,
  kind: "microphone" | "camera",
): string {
  if (device.label.trim()) {
    return device.label;
  }

  const fallbackKey =
    kind === "microphone"
      ? CALL_START_I18N.devices.microphoneFallback
      : CALL_START_I18N.devices.cameraFallback;

  return translateCallStart(t, fallbackKey, { index: index + 1 });
}

export function CallDeviceSelector({
  microphones,
  cameras,
  microphoneDeviceId,
  cameraDeviceId,
  videoEnabled,
  disabled = false,
  loading = false,
  onMicrophoneChange,
  onCameraChange,
}: CallDeviceSelectorProps): React.ReactElement {
  const t = useT();
  const isDisabled = disabled || loading;
  const microphoneLabel = translateCallStart(t, CALL_START_I18N.devices.microphone);
  const cameraLabel = translateCallStart(t, CALL_START_I18N.devices.camera);
  const microphoneItems = microphones.map((device, index) => ({
    value: device.deviceId,
    label: deviceLabel(t, device, index, "microphone"),
  }));
  const cameraItems = cameras.map((device, index) => ({
    value: device.deviceId,
    label: deviceLabel(t, device, index, "camera"),
  }));

  return (
    <div className="flex flex-col gap-4" data-testid="call-device-selector">
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          <span>{translateCallStart(t, CALL_START_I18N.devices.loading)}</span>
        </div>
      ) : null}

      <Field>
        <FieldLabel htmlFor="call-device-microphone">{microphoneLabel}</FieldLabel>
        <Select
          items={microphoneItems}
          value={microphoneDeviceId}
          disabled={isDisabled || microphones.length === 0}
          onValueChange={(value) => onMicrophoneChange(value ?? null)}
        >
          <SelectTrigger
            id="call-device-microphone"
            data-testid="call-device-microphone"
            aria-label={microphoneLabel}
            className={cn("w-full justify-between", MOBILE_TAP_CONTROL_CLASS)}
          >
            <SelectValue placeholder={microphoneLabel} />
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger>
            <SelectGroup>
              {microphones.map((device, index) => (
                <SelectItem key={device.deviceId} value={device.deviceId}>
                  {deviceLabel(t, device, index, "microphone")}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor="call-device-camera">{cameraLabel}</FieldLabel>
        <Select
          items={cameraItems}
          value={cameraDeviceId}
          disabled={isDisabled || !videoEnabled || cameras.length === 0}
          onValueChange={(value) => onCameraChange(value ?? null)}
        >
          <SelectTrigger
            id="call-device-camera"
            data-testid="call-device-camera"
            aria-label={cameraLabel}
            className={cn("w-full justify-between", MOBILE_TAP_CONTROL_CLASS)}
          >
            <SelectValue placeholder={cameraLabel} />
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger>
            <SelectGroup>
              {cameras.map((device, index) => (
                <SelectItem key={device.deviceId} value={device.deviceId}>
                  {deviceLabel(t, device, index, "camera")}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
}
