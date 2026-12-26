"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  isPlanningViewParam,
  PLANNING_VIEW_PARAMS,
  type PlanningViewParam,
} from "./planning-scheduler-adapters";

export function PlanningSchedulerViewSelect({
  value,
  onValueChange,
  getLabel,
  ariaLabel,
}: {
  value: string;
  onValueChange: (view: PlanningViewParam) => void;
  getLabel: (view: PlanningViewParam) => string;
  ariaLabel: string;
}) {
  const current: PlanningViewParam = isPlanningViewParam(value) ? value : "week";
  return (
    <Select
      value={current}
      onValueChange={(next) => {
        if (isPlanningViewParam(next)) onValueChange(next);
      }}
      items={PLANNING_VIEW_PARAMS.map((param) => ({
        value: param,
        label: getLabel(param),
      }))}
    >
      <SelectTrigger
        size="default"
        aria-label={ariaLabel}
        data-planning-view-select=""
        className="planning-scheduler-view-select"
      >
        <SelectValue>{getLabel(current)}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start">
        <SelectGroup>
          {PLANNING_VIEW_PARAMS.map((param) => (
            <SelectItem key={param} value={param}>
              {getLabel(param)}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
