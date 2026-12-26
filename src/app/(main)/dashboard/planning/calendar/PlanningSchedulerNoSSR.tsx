"use client";
import dynamic from "next/dynamic";
import { CalendarSchedulerSkeleton } from "@/components/ui/loading-skeletons";
import { cn } from "@/lib/utils";
import type { PlanningSchedulerClientProps } from "./PlanningSchedulerClient";

const PlanningSchedulerClient = dynamic(() => import("./PlanningSchedulerClient"), {
 ssr: false,
 loading: () => <SchedulerLoading />,
});

function SchedulerLoading({ embedded }: { embedded?: boolean } = {}) {
 return (
 <CalendarSchedulerSkeleton
 className={cn(
 "min-h-0 flex-1",
 embedded ? "border-0 bg-transparent shadow-none" : "ui-section",
 )}
 />
 );
}

export default function PlanningSchedulerNoSSR(props: PlanningSchedulerClientProps) {
 return <PlanningSchedulerClient {...props} />;
}
