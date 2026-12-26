"use client";

import { useCallback, useEffect, useRef } from "react";
import { employeeDetailTabFormId, type EmployeeDetailTab } from "@/lib/hr/employee-detail-href";

function serializeForm(form: HTMLFormElement): string {
  const entries = Array.from(new FormData(form).entries()).map(([key, value]) => {
    if (value instanceof File) return `${key}=__file__`;
    return `${key}=${String(value)}`;
  });
  entries.sort();
  return entries.join("&");
}

type Options = {
  tab: EmployeeDetailTab;
  employeeId: string;
  saved: boolean;
  onDirtyChange?: (dirty: boolean) => void;
};

export function useEmployeeDetailTabFormDirty({
  tab,
  employeeId,
  saved,
  onDirtyChange,
}: Options): { notifyFormChange: () => void } {
  const formId = employeeDetailTabFormId(tab);
  const resetKey = `${employeeId}:${tab}`;
  const baselineRef = useRef<string | null>(null);

  const notifyFormChange = useCallback(() => {
    if (!formId) return;
    const form = document.getElementById(formId) as HTMLFormElement | null;
    form?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [formId]);

  useEffect(() => {
    baselineRef.current = null;
    onDirtyChange?.(false);
  }, [resetKey, formId, onDirtyChange]);

  useEffect(() => {
    if (!saved) return;
    baselineRef.current = null;
    onDirtyChange?.(false);
  }, [saved, onDirtyChange]);

  useEffect(() => {
    if (!formId) return;

    let form: HTMLFormElement | null = null;
    let disposed = false;

    const checkDirty = () => {
      if (!form || baselineRef.current === null) return;
      onDirtyChange?.(serializeForm(form) !== baselineRef.current);
    };

    const attach = () => {
      if (disposed) return;
      form = document.getElementById(formId) as HTMLFormElement | null;
      if (!form) {
        requestAnimationFrame(attach);
        return;
      }
      baselineRef.current = serializeForm(form);
      onDirtyChange?.(false);
      form.addEventListener("input", checkDirty);
      form.addEventListener("change", checkDirty);
    };

    attach();

    return () => {
      disposed = true;
      if (form) {
        form.removeEventListener("input", checkDirty);
        form.removeEventListener("change", checkDirty);
      }
    };
  }, [formId, resetKey, onDirtyChange]);

  return { notifyFormChange };
}
