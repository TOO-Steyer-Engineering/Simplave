"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { AUTH_STEP_EASE, AUTH_STEP_TRANSITION_MS } from "./auth-flow-styles";

export type AuthFlowStep = "credentials" | "mfa";

type AuthStepTransitionProps = {
  step: AuthFlowStep;
  credentials: ReactNode;
  mfa: ReactNode;
};

const STEP_ORDER: AuthFlowStep[] = ["credentials", "mfa"];

export function AuthStepTransition({ step, credentials, mfa }: AuthStepTransitionProps) {
  const activeIndex = STEP_ORDER.indexOf(step);
  const panels: Record<AuthFlowStep, ReactNode> = { credentials, mfa };

  return (
    <div className="relative">
      {STEP_ORDER.map((key) => {
        const index = STEP_ORDER.indexOf(key);
        const isActive = key === step;
        const offset = index - activeIndex;

        return (
          <div
            key={key}
            aria-hidden={isActive ? undefined : true}
            inert={!isActive}
            className={cn(
              "transition-[opacity,transform] motion-reduce:transition-none",
              isActive
                ? "relative z-10 opacity-100 translate-x-0 translate-y-0"
                : cn(
                    "pointer-events-none absolute inset-x-0 top-0 z-0 opacity-0",
                    offset < 0 ? "-translate-x-4" : "translate-x-4",
                    "translate-y-1",
                  ),
            )}
            style={{
              transitionDuration: `${AUTH_STEP_TRANSITION_MS}ms`,
              transitionTimingFunction: AUTH_STEP_EASE,
            }}
          >
            {panels[key]}
          </div>
        );
      })}
    </div>
  );
}
