import { APP_TOAST_DISPLAY_DURATION_MS, resolveAppToastDuration } from "@/lib/ui/app-toast-options";

export type AppToastAction = { label: string; onClick: () => void };
export type AppToastCallOptions = {
  id?: string;
  description?: string;
  action?: AppToastAction;
  duration?: number;
  timing?: { displayDuration?: number };
};

export function mapAppToastToAddOptions(
  kind: "success" | "error" | "warning" | "info",
  title: string,
  options?: AppToastCallOptions,
) {
  return {
    title,
    description: options?.description,
    type: kind,
    timeout: resolveAppToastDuration(options),
    ...(options?.id != null ? { id: String(options.id) } : {}),
    ...(options?.action
      ? {
          actionProps: {
            children: options.action.label,
            onClick: () => options.action!.onClick(),
          },
        }
      : {}),
  };
}

export { APP_TOAST_DISPLAY_DURATION_MS };
