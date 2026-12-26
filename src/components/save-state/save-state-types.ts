/**
 * Projektweites Save-State-UX (easy_erp_save_state_ux_pattern).
 * Button kommuniziert Zustände; zusätzliches Feedback nur über die globale Region.
 */

export type SaveCommitPhase = "idle_clean" | "dirty" | "saving" | "saved_success";
