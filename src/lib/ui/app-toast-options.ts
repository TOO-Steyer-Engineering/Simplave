export const APP_TOAST_DISPLAY_DURATION_MS = 5000;

export function appToastDefaults() {
  return {
    duration: APP_TOAST_DISPLAY_DURATION_MS,
    timing: { displayDuration: APP_TOAST_DISPLAY_DURATION_MS },
  };
}

export function resolveAppToastDuration(options?: {
  duration?: number;
  timing?: { displayDuration?: number };
}): number {
  return options?.duration ?? options?.timing?.displayDuration ?? APP_TOAST_DISPLAY_DURATION_MS;
}
