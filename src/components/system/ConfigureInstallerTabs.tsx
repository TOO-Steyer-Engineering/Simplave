"use client";

import * as React from "react";
import type { ReactNode } from "react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  InstallerTabTriggerBadges,
  useConfigureInstallerTabBadges,
  type InstallerTabId,
} from "@/components/system/configure-installer-tab-badges";
import { ConfigureInstallerTabStatusSync } from "@/components/system/ConfigureInstallerTabStatusSync";
import {
  prefersReducedMotion,
  snapTabIndicator,
  type TabIndicatorBox,
  tabIndicatorEqual,
  tabIndicatorTransitionStyle,
} from "@/lib/ui/tab-indicator";
import { cn } from "@/lib/utils";

type TabValue = "database" | "ai" | "n8n" | "admin";

type ConfigureInstallerTabsProps = {
  labels: {
    database: string;
    ai: string;
    n8n: string;
    admin: string;
  };
  databaseReady?: boolean;
  database: ReactNode;
  ai: ReactNode;
  n8n: ReactNode;
  admin: ReactNode;
  className?: string;
};

const TAB_ORDER: TabValue[] = ["database", "ai", "n8n", "admin"];

type TabIndicator = TabIndicatorBox;

function TabBarSeparator({ flipped = false }: { flipped?: boolean }) {
  return (
    <div
      className={cn(
        "flex shrink-0 h-[50px] items-center px-3",
        flipped && "rotate-180",
      )}
      aria-hidden
    >
      <div
        className="h-px w-full bg-gradient-to-r from-transparent via-white/30 to-transparent"
        style={{
          maskImage:
            "linear-gradient(to right, transparent 0%, black 12%, black 88%, transparent 100%)",
        }}
      />
    </div>
  );
}

export function ConfigureInstallerTabs({
  labels,
  databaseReady = false,
  database,
  ai,
  n8n,
  admin,
  className,
}: Omit<ConfigureInstallerTabsProps, "initialTabBadges">) {
  const tabBadges = useConfigureInstallerTabBadges();
  const panels: Record<TabValue, ReactNode> = {
    database,
    ai,
    n8n,
    admin,
  };

  const [activeTab, setActiveTab] = React.useState<TabValue>("database");
  const [contentTab, setContentTab] = React.useState<TabValue>("database");
  const [contentHeight, setContentHeight] = React.useState<number | null>(null);
  const [contentVisible, setContentVisible] = React.useState(true);
  const [indicator, setIndicator] = React.useState<TabIndicator | null>(null);

  const tabBarRef = React.useRef<HTMLDivElement>(null);
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const innerRef = React.useRef<HTMLDivElement>(null);
  const fadeTimeoutRef = React.useRef<number | null>(null);

  const indicatorRef = React.useRef<TabIndicator | null>(null);
  const contentHeightRef = React.useRef<number | null>(null);

  const measureIndicator = React.useCallback(() => {
    const container = tabBarRef.current;
    if (!container) return;

    const index = TAB_ORDER.indexOf(activeTab);
    const tab = container.querySelectorAll<HTMLElement>('[role="tab"]')[index];
    if (!tab) return;

    const containerRect = container.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const next = snapTabIndicator({
      left: tabRect.left - containerRect.left,
      top: tabRect.top - containerRect.top,
      width: tabRect.width,
      height: tabRect.height,
    });

    if (indicatorRef.current && tabIndicatorEqual(indicatorRef.current, next)) {
      return;
    }
    indicatorRef.current = next;
    setIndicator(next);
  }, [activeTab]);

  const measureContent = React.useCallback(() => {
    const viewport = viewportRef.current;
    const inner = innerRef.current;
    if (!viewport || !inner) return;

    const available = viewport.clientHeight;
    const needed = inner.scrollHeight;
    const next = Math.max(0, Math.min(needed, available));
    if (contentHeightRef.current === next) return;
    contentHeightRef.current = next;
    setContentHeight(next);
  }, []);

  React.useLayoutEffect(() => {
    let rafId = 0;
    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measureIndicator();
      });
    };

    measureIndicator();
    const container = tabBarRef.current;
    if (!container) return;

    const observer = new ResizeObserver(schedule);
    observer.observe(container);
    window.addEventListener("resize", schedule);
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [measureIndicator]);

  React.useLayoutEffect(() => {
    let rafId = 0;
    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measureContent();
      });
    };

    measureContent();
    const inner = innerRef.current;
    if (!inner) return;

    const observer = new ResizeObserver(schedule);
    observer.observe(inner);
    window.addEventListener("resize", schedule);
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [contentTab, contentVisible, measureContent]);

  React.useEffect(() => {
    return () => {
      if (fadeTimeoutRef.current !== null) {
        window.clearTimeout(fadeTimeoutRef.current);
      }
    };
  }, []);

  const handleTabChange = React.useCallback(
    (value: TabValue | null) => {
      if (!value || value === activeTab) return;

      setActiveTab(value);

      if (fadeTimeoutRef.current !== null) {
        window.clearTimeout(fadeTimeoutRef.current);
      }

      if (value === contentTab) {
        setContentVisible(true);
        return;
      }

      setContentVisible(false);
      fadeTimeoutRef.current = window.setTimeout(() => {
        setContentTab(value);
        setContentVisible(true);
        fadeTimeoutRef.current = null;
      }, 100);
    },
    [activeTab, contentTab],
  );

  return (
    <section
      className={cn(
        "mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col bg-transparent",
        className,
      )}
    >
      <Tabs
        value={activeTab}
        onValueChange={(value) => handleTabChange(value as TabValue | null)}
        className="flex h-full min-h-0 flex-col gap-0"
      >
        <ConfigureInstallerTabStatusSync databaseReady={databaseReady} />
        <TabBarSeparator flipped />

        <div
          ref={tabBarRef}
          className="sticky top-0 z-10 h-auto shrink-0 overflow-visible rounded-lg border border-white/15 bg-white/20 p-0.5 shadow-sm backdrop-blur-sm sm:h-10"
        >
          {indicator ? (
            <span
              aria-hidden
              className="pointer-events-none absolute rounded-md bg-white/92 shadow-[0_4px_18px_rgba(8,15,36,0.18)]"
              style={{
                left: indicator.left,
                top: indicator.top,
                width: indicator.width,
                height: indicator.height,
                transition: tabIndicatorTransitionStyle(prefersReducedMotion()),
              }}
            />
          ) : null}

          <TabsList className="relative grid h-auto min-h-8 w-full grid-cols-2 gap-1 overflow-visible border-0 bg-transparent p-0 shadow-none sm:h-8 sm:grid-cols-4 sm:group-data-horizontal/tabs:!h-8">
            {TAB_ORDER.map((value) => {
              const badges = tabBadges[value as InstallerTabId];
              return (
              <TabsTrigger
                key={value}
                value={value}
                className={cn(
                  "group/tab relative z-[1] flex h-8 min-h-0 items-center justify-center border-0 bg-transparent px-2 py-0 text-xs font-medium shadow-none sm:text-sm",
                  "!text-white/85 hover:!text-white",
                  "data-active:!bg-transparent data-active:!text-[var(--shell-text-primary)] data-active:hover:!text-[var(--shell-text-primary)]",
                  "data-active:font-semibold data-active:shadow-none",
                  "!transition-none",
                )}
              >
                <span className="truncate">{labels[value]}</span>
                {badges?.length ? <InstallerTabTriggerBadges badges={badges} /> : null}
              </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <TabBarSeparator flipped />

        <div ref={viewportRef} className="min-h-0 flex-1 overflow-hidden">
          <div
            className="overflow-y-auto transition-[height] duration-250 ease-out"
            style={{ height: contentHeight ?? "100%" }}
          >
            <div
              ref={innerRef}
              className={cn(
                "outline-none transition-opacity duration-200 ease-out",
                contentVisible ? "opacity-100" : "opacity-0",
              )}
            >
              {panels[contentTab]}
            </div>
          </div>
        </div>
      </Tabs>
    </section>
  );
}
