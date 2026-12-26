import { Routes } from "@/lib/routes";

export function taskShareHref(origin: string, taskId: string): string {
  return `${origin.replace(/\/$/, "")}${Routes.tasks.task(taskId)}`;
}
