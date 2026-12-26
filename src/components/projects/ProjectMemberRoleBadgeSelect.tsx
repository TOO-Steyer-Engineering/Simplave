"use client";

import { Check, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  PROJECT_MEMBER_ROLE_VALUES,
  memberRoleI18nKey,
  type ProjectMemberRole,
} from "@/lib/projects/project-members-ui-patterns";

type Props = {
  value: string;
  disabled?: boolean;
  label: string;
  roleLabel: (role: ProjectMemberRole) => string;
  onChange: (role: ProjectMemberRole) => void;
  className?: string;
};

export function ProjectMemberRoleBadgeSelect({
  value,
  disabled = false,
  label,
  roleLabel,
  onChange,
  className,
}: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-label={label}
        render={
          <button
            type="button"
            className={cn(
              "inline-flex max-w-full items-center gap-1 rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              className,
            )}
          />
        }
      >
        <Badge variant="secondary" className="max-w-full gap-1 pr-1.5 text-xs font-medium">
          <span className="truncate">{label}</span>
          <ChevronDown className="size-3 shrink-0 opacity-70" aria-hidden />
        </Badge>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-64 w-52 overflow-y-auto">
        {PROJECT_MEMBER_ROLE_VALUES.map((role) => {
          const active = value === role;
          return (
            <DropdownMenuItem
              key={role}
              onClick={() => {
                if (!active) onChange(role);
              }}
            >
              {active ? <Check className="text-[var(--theme-link)]" /> : <span className="size-4" />}
              {roleLabel(role)}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
