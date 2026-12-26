"use client";
import { useState } from "react";
import { useT } from "@/i18n/useT";
import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import { useFilePreview } from "@/hooks/use-file-preview";
export function QualificationDocUpload({ qualificationId }: { qualificationId: string }) {
 const t = useT();
 const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
 const [msg, setMsg] = useState("");
 async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
 const file = e.target.files?.[0];
 if (!file) return;
 if (file.size > 10 * 1024 * 1024) {
 setStatus("error");
 setMsg("Max. 10MB");
 return;
 }
 setStatus("uploading");
 try {
 const fd = new FormData();
 fd.append("file", file);
 fd.append("qualification_id", qualificationId);
 const res = await fetch("/dashboard/hr/hr-plus-qualifications/upload", {
 method: "POST",
 body: fd,
 });
 const result = await res.json();
 if (res.ok && result.success) {
 setStatus("success");
 setMsg("Hochgeladen");
 setTimeout(() => window.location.reload(), 1200);
 } else {
 setStatus("error");
 setMsg(result.error || "Fehler");
 }
 } catch {
 setStatus("error");
 setMsg("Upload fehlgeschlagen");
 }
 }
 return (
 <div className="inline-flex items-center gap-1">
 {status === "idle" && (
 <label className="cursor-pointer text-xs ui-link">
 {t("dashboard.personnel.hrPlus.qualifications.documentUpload")}
 <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={handleUpload} />
 </label>
 )}
 {status === "uploading" && <span className="text-xs text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.qualifications.uploading")}</span>}
 {status === "success" && <span className="text-xs text-[var(--status-ok-fg)]">{msg}</span>}
 {status === "error" && <span className="text-xs text-[var(--status-bad-fg)]">{msg}</span>}
 </div>
 );
}
export function QualificationDocLink({
 qualificationId,
 path,
}: {
 qualificationId: string;
 path: string;
}) {
 const t = useT();
 const fileName = path.split("/").pop() || "dokument";
 const href = `/dashboard/hr/hr-plus-qualifications/download?id=${encodeURIComponent(qualificationId)}`;
 const { target, openFile, close } = useFilePreview();
 return (
 <>
 <button
 type="button"
 onClick={() => openFile({ fileName, previewHref: href, downloadHref: href })}
 className="text-xs ui-link"
 >
 {t("dashboard.personnel.hrPlus.qualifications.documentView")}
 </button>
 <FilesPreviewDialog
 fileName={target?.fileName ?? null}
 sizeBytes={target?.sizeBytes}
 previewHref={target?.previewHref ?? ""}
 downloadHref={target?.downloadHref ?? ""}
 onClose={close}
 />
 </>
 );
}
