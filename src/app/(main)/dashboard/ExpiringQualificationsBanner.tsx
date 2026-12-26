"use client";
import { useState, useEffect, useCallback } from "react";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import Link from "next/link";
import { useT } from "@/i18n/useT";
type ExpiringQual = {
 qualification_id: string;
 qualification_name: string;
 category: string;
 expires_at: string;
 days_remaining: number;
 is_safety_relevant: boolean;
};
export function ExpiringQualificationsBanner() {
 const t = useT();
 const [expiring, setExpiring] = useState<ExpiringQual[]>([]);
 const [dismissed, setDismissed] = useState(false);
 const [loading, setLoading] = useState(true);
 const loadExpiring = useCallback(async () => {
 const supabase = createSupabaseClient();
 // Call RPC to get expiring qualifications (90 days ahead)
 const { data, error } = await supabase.rpc("get_my_expiring_qualifications", { p_days_ahead: 90 });
 if (!error && data) {
 setExpiring(data as ExpiringQual[]);
 }
 setLoading(false);
 }, []);
 useEffect(() => {
 loadExpiring();
 }, [loadExpiring]);
 if (loading || dismissed || expiring.length === 0) {
 return null;
 }
 // Separate by urgency
 const critical = expiring.filter(e => e.days_remaining <= 30);
 const warning = expiring.filter(e => e.days_remaining > 30 && e.days_remaining <= 60);
 const info = expiring.filter(e => e.days_remaining > 60);
 const getCategoryLabel = (category: string) => {
 switch (category) {
 case "LICENSE_CHECK": return t("dashboard.banner.licenseCheck");
 case "CERTIFICATE": return t("dashboard.banner.certificate");
 case "INSTRUCTION": return t("dashboard.banner.instruction");
 default: return category;
 }
 };
 return (
 <div className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg">
 <div className="w-full px-4 py-3 sm:px-6 lg:px-8 xl:px-10">
 <div className="flex items-center justify-between">
 <div className="flex items-center gap-4">
 <span className="text-2xl">⚠️</span>
 <div>
 <div className="font-semibold">
 {expiring.length === 1
 ? t("dashboard.banner.qualExpiringSoon")
 : t("dashboard.banner.qualExpiringSoonPlural", { count: String(expiring.length) })}
 </div>
 <div className="text-sm text-[var(--status-warn)]">
 {critical.length > 0 && (
 <span className="font-bold">
 {t("dashboard.banner.countSoon", { count: String(critical.length) })}
 </span>
 )}
 {critical.length > 0 && (warning.length > 0 || info.length > 0) && " • "}
 {warning.length > 0 && t("dashboard.banner.countSoon", { count: String(warning.length) })}
 {warning.length > 0 && info.length > 0 && " • "}
 {info.length > 0 && t("dashboard.banner.countSoon", { count: String(info.length) })}
 </div>
 </div>
 </div>
 <div className="flex items-center gap-3">
 <Link
 href="/dashboard/self-service/qualifications"
 className="rounded bg-[var(--shell-card-bg)] hover:bg-white px-3 py-1 text-sm font-medium"
 >
 {t("dashboard.banner.details")}
 </Link>
 <button
 onClick={() => setDismissed(true)}
 className="rounded hover:bg-white dark:bg-gray-900/20 p-1"
 title={t("common.close")}
 >
 <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
 </svg>
 </button>
 </div>
 </div>
 {/* Detailed list for critical items */}
 {critical.length > 0 && (
 <div className="mt-2 pt-2 border-t border-white/20">
 <div className="text-sm space-y-1">
 {critical.slice(0, 3).map((q) => (
 <div key={q.qualification_id} className="flex items-center gap-2">
 <span className={`inline-block w-2 h-2 rounded-full ${q.is_safety_relevant ? "bg-[var(--status-bad)] animate-pulse" : "bg-[var(--status-warn)]"}`} />
 <span className="font-medium">{q.qualification_name}</span>
 <span className="text-[var(--status-warn)]">({getCategoryLabel(q.category)})</span>
 <span className="text-white font-bold">
 {q.days_remaining <= 0
 ? "ABGELAUFEN"
 : q.days_remaining === 1
 ? "1 Tag"
 : `${q.days_remaining} Tage`}
 </span>
 </div>
 ))}
 {critical.length > 3 && (
 <div className="text-[var(--status-warn)] text-xs">
 ... und {critical.length - 3} weitere kritische
 </div>
 )}
 </div>
 </div>
 )}
 </div>
 </div>
 );
}
