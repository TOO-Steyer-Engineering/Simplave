"use client";
import { Button } from "./Button";

/**
 * Primärbutton mit systemweiter Primärfarbe (GS-02, GUI-06).
 * Dünner Alias auf die einheitliche `Button`-Komponente (variant="primary").
 * Beibehalten für Rückwärtskompatibilität bestehender Importe.
 */
export function PrimaryButton(
  props: React.ButtonHTMLAttributes<HTMLButtonElement>,
) {
  return <Button variant="primary" {...props} />;
}
