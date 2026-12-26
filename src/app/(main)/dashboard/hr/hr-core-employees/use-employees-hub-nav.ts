"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  employeesHubUrl,
  mergeEmployeesHubParams,
  parseEmployeesHubParams,
  type EmployeesHubUrlParams,
} from "@/lib/hr/employees-hub-url";

export function useEmployeesHubNav() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (patch: Partial<EmployeesHubUrlParams>) => {
    const current = parseEmployeesHubParams(searchParams, pathname);
    router.replace(employeesHubUrl(mergeEmployeesHubParams(current, patch), pathname), {
      scroll: false,
    });
  };
}
