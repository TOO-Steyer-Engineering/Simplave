"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  FileText,
  Save,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  formDialogControlClass,
  formDialogFieldClassName,
  formDialogFieldLabelClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogFormClass,
  formDialogSingleColumnClass,
  modalDialogPrimaryCtaClass,
} from "@/lib/ui/dialog-form-patterns";
import { EXPENSE_CATEGORIES } from "@/lib/finance/receipt-scan/types";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { CurrencyCombobox } from "@/components/system/CurrencyCombobox";
import type { ScanMatches, ScanQuestion } from "@/lib/finance/receipt-scan/types";
import { ANSWER_SKIP } from "@/lib/finance/receipt-scan/questions";
import type { ReceiptScanListItem } from "@/lib/finance/receipt-scan/scan-list.server";
import {
  answerReceiptScanAction,
  classifyReceiptScanSceneAction,
  confirmReceiptScanAction,
  discardReceiptScanAction,
  getReceiptScanAction,
  retryReceiptScanAction,
  switchReceiptScanToManualAction,
  updateReceiptScanFieldsAction,
  uploadReceiptScanAction,
  createManualReceiptScanAction,
  attachReceiptScanFileAction,
} from "./actions";
import {
  parseSceneFromError,
  resolveSceneHintText,
  SCENE_HINT_KINDS,
} from "@/lib/finance/receipt-scan/scene-hint";
import { ReceiptScanCameraCapture } from "./ReceiptScanCameraCapture";
import { ReceiptScanMethodCards } from "./ReceiptScanMethodCards";
import type { ReceiptExtractionMethod } from "@/lib/finance/receipt-scan/types";
import { receiptScanReviewPreviewKind, receiptScanInlinePreviewPath } from "@/lib/finance/receipt-scan/receipt-scan-method";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const RS = "finance.receiptScan";

const receiptScanFailedAlertClass = "flex flex-col gap-3 border-border bg-muted/50";

function errorCodeFromMessage(errorMessage: string | null): string {
  if (!errorMessage) return "extraction_failed";
  return errorMessage.split(":")[0]?.split("|")[0]?.trim() ?? "extraction_failed";
}

const CLARIFICATION_QUESTION_KINDS = new Set<ScanQuestion["kind"]>([
  "party",
  "confirm_amount",
  "confirm_date",
  "category",
  "employee",
]);

function assignmentOptions(
  candidates: { id: string; label: string }[],
  selectedId: string | null | undefined,
  selectedLabel: string | null | undefined,
): { value: string; label: string }[] {
  const options = candidates.map((c) => ({ value: c.id, label: c.label }));
  if (!selectedId) return options;

  const existing = options.find((o) => o.value === selectedId);
  if (existing) {
    if (selectedLabel && existing.label !== selectedLabel) {
      existing.label = selectedLabel;
    }
    return options;
  }

  const fromCandidate = candidates.find((c) => c.id === selectedId)?.label;
  options.unshift({
    value: selectedId,
    label: selectedLabel ?? fromCandidate ?? selectedId,
  });
  return options;
}

function assignmentSelectLabel(
  options: { value: string; label: string }[],
  value: string,
  fallbackLabel?: string | null,
): string | undefined {
  if (!value) return undefined;
  return options.find((o) => o.value === value)?.label ?? fallbackLabel ?? undefined;
}

type WizardStep = "capture" | "processing" | "review" | "done";

type EditableScanFields = {
  vendorName: string;
  address: string;
  creditCardLast4: string;
  documentDate: string;
  totalGross: string;
  currencyCode: string;
  documentNumber: string;
  category: string;
};

function scanToFields(scan: ReceiptScanListItem): EditableScanFields {
  const ex = scan.extracted;
  const r = scan.resolved;
  const gross = r?.totalGross ?? ex?.totalGross.value ?? null;
  return {
    vendorName: r?.vendorName ?? ex?.vendorName.value ?? "",
    address:
      [ex?.vendorStreet.value, ex?.vendorCity.value, ex?.vendorCountry.value]
        .filter(Boolean)
        .join(", ") || "",
    creditCardLast4: ex?.creditCardLast4.value ?? "",
    documentDate: r?.documentDate ?? ex?.documentDate.value ?? "",
    totalGross: gross !== null ? String(gross) : "",
    currencyCode: r?.currencyCode ?? ex?.currencyCode.value ?? "EUR",
    documentNumber: ex?.documentNumber.value ?? "",
    category: r?.category ?? ex?.category.value ?? "other",
  };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  aiEnabled: boolean;
  /** Bestehenden Scan zur Gegenprüfung öffnen. */
  initialScan?: ReceiptScanListItem | null;
  onCompleted?: () => void;
};

export function ReceiptScanUploadDialog({
  open,
  onOpenChange,
  aiEnabled,
  initialScan,
  onCompleted,
}: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const [step, setStep] = React.useState<WizardStep>("capture");
  const [scan, setScan] = React.useState<ReceiptScanListItem | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [freeText, setFreeText] = React.useState<Record<string, string>>({});
  const [cameraOpen, setCameraOpen] = React.useState(false);
  const [selectedMethod, setSelectedMethod] = React.useState<ReceiptExtractionMethod | null>(null);
  const selectedMethodRef = React.useRef<ReceiptExtractionMethod | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = React.useState(false);
  const [sceneHint, setSceneHint] = React.useState<string | null>(null);
  const [sceneHintLoading, setSceneHintLoading] = React.useState(false);
  const [fields, setFields] = React.useState<EditableScanFields>({
    vendorName: "",
    address: "",
    creditCardLast4: "",
    documentDate: "",
    totalGross: "",
    currencyCode: "EUR",
    documentNumber: "",
    category: "other",
  });
  const fieldsRef = React.useRef(fields);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const cameraInputRef = React.useRef<HTMLInputElement | null>(null);

  fieldsRef.current = fields;

  React.useEffect(() => {
    if (scan && (step === "review" || step === "done")) {
      setFields(scanToFields(scan));
    }
  }, [scan?.id, scan?.status, scan?.resolved, step]);

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    setFreeText({});
    setCameraOpen(false);
    const initialMethod: ReceiptExtractionMethod = aiEnabled ? "ai" : "ocr";
    setSelectedMethod(initialMethod);
    selectedMethodRef.current = initialMethod;
    if (initialScan) {
      setScan(initialScan);
      setStep(scanStepForStatus(initialScan.status));
      if (!initialScan.previewUrl && initialScan.mimeType?.startsWith("image/")) {
        void getReceiptScanAction(initialScan.id).then((res) => {
          if (res.ok) setScan(res.scan);
        });
      }
      return;
    }
    setScan(null);
    setStep("capture");
  }, [open, initialScan, aiEnabled]);

  React.useEffect(() => {
    if (!open || step !== "processing" || !scan) return;

    let cancelled = false;
    const poll = async () => {
      const res = await getReceiptScanAction(scan.id);
      if (cancelled || !res.ok) return;
      setScan(res.scan);
      const next = scanStepForStatus(res.scan.status);
      if (next !== "processing") setStep(next);
    };

    const id = window.setInterval(() => void poll(), 2000);
    void poll();
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [open, step, scan?.id]);

  React.useEffect(() => {
    if (!open || scan?.status !== "failed") {
      setSceneHint(null);
      setSceneHintLoading(false);
      return;
    }

    const embeddedScene = parseSceneFromError(scan.errorMessage);
    if (
      embeddedScene &&
      embeddedScene !== "other" &&
      SCENE_HINT_KINDS.has(embeddedScene)
    ) {
      setSceneHint(resolveSceneHintText(embeddedScene, scan.id, t));
      setSceneHintLoading(false);
      return;
    }

    if (!scan.mimeType?.startsWith("image/")) {
      setSceneHint(null);
      setSceneHintLoading(false);
      return;
    }

    let cancelled = false;
    setSceneHint(null);
    setSceneHintLoading(true);
    void classifyReceiptScanSceneAction(scan.id).then((res) => {
      if (cancelled) return;
      setSceneHintLoading(false);
      if (!res.ok || !res.scene || !SCENE_HINT_KINDS.has(res.scene)) return;
      setSceneHint(resolveSceneHintText(res.scene, scan.id, t));
    });
    return () => {
      cancelled = true;
    };
  }, [open, scan?.id, scan?.status, scan?.errorMessage, scan?.mimeType, t]);

  function scanStepForStatus(status: ReceiptScanListItem["status"]): WizardStep {
    if (status === "uploaded" || status === "extracting") return "processing";
    if (status === "needs_review" || status === "ready" || status === "failed") return "review";
    if (status === "confirmed") return "done";
    return "capture";
  }

  function mapError(code: string): string {
    const known = [
      "no_file",
      "invalid_type",
      "file_too_large",
      "storage_failed",
      "ai_disabled",
      "ai_unreachable",
      "ai_no_vision_model",
      "ai_model_not_found",
      "pdf_no_text",
      "model_output_invalid",
      "unsupported_type",
      "llm",
      "not_ready",
      "camera_unavailable",
      "camera_permission",
      "extraction_failed",
      "ocr_unavailable",
      "ocr_failed",
      "pdf_render_failed",
    ];
    return known.includes(code) ? t(`${RS}.errors.${code}`) : code;
  }

  function formatScanError(errorMessage: string | null): string {
    return mapError(errorCodeFromMessage(errorMessage));
  }

  async function processFile(file: File, method: ReceiptExtractionMethod) {
    setBusy(true);
    setError(null);
    setStep(method === "manual" ? "review" : "processing");
    const formData = new FormData();
    formData.set("file", file);
    formData.set("method", method);
    const res = await uploadReceiptScanAction(formData);
    setBusy(false);
    if (!res.ok) {
      setError(mapError(res.error));
      setStep("capture");
      return;
    }
    const loaded = await getReceiptScanAction(res.scanId);
    if (loaded.ok) {
      setScan(loaded.scan);
      setStep(scanStepForStatus(loaded.scan.status));
    }
  }

  async function attachFileToScan(file: File) {
    if (!scan) return;
    setBusy(true);
    setError(null);
    const formData = new FormData();
    formData.set("file", file);
    const res = await attachReceiptScanFileAction(scan.id, formData);
    setBusy(false);
    if (!res.ok) {
      setError(mapError(res.error));
      return;
    }
    const loaded = await getReceiptScanAction(scan.id);
    if (loaded.ok) {
      setScan(loaded.scan);
      setStep(scanStepForStatus(loaded.scan.status));
    }
  }

  async function onFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (step === "review" && scan) {
      await attachFileToScan(file);
      return;
    }
    const method = selectedMethodRef.current;
    if (!method) return;
    await processFile(file, method);
  }

  async function startManual() {
    setBusy(true);
    setError(null);
    const res = await createManualReceiptScanAction();
    setBusy(false);
    if (!res.ok) {
      setError(mapError(res.error));
      return;
    }
    const loaded = await getReceiptScanAction(res.scanId);
    if (loaded.ok) {
      setScan(loaded.scan);
      setStep(scanStepForStatus(loaded.scan.status));
    }
  }

  function rememberMethod(method: ReceiptExtractionMethod) {
    selectedMethodRef.current = method;
    setSelectedMethod(method);
  }

  function onTakePhoto(method: ReceiptExtractionMethod) {
    rememberMethod(method);
    setCameraOpen(true);
  }

  function onChooseFile(method: ReceiptExtractionMethod) {
    rememberMethod(method);
    fileInputRef.current?.click();
  }

  function closeCamera() {
    setCameraOpen(false);
  }

  async function switchToManual() {
    if (!scan) {
      await startManual();
      return;
    }
    setBusy(true);
    setError(null);
    const res = await switchReceiptScanToManualAction(scan.id);
    setBusy(false);
    if (!res.ok) {
      setError(mapError(res.error));
      return;
    }
    const loaded = await getReceiptScanAction(scan.id);
    if (loaded.ok) {
      setScan(loaded.scan);
      setStep(scanStepForStatus(loaded.scan.status));
    }
  }

  async function persistFields(patch?: Partial<EditableScanFields>) {
    if (!scan || busy) return;
    setBusy(true);
    setError(null);
    const res = await updateReceiptScanFieldsAction(scan.id, { ...fieldsRef.current, ...patch });
    setBusy(false);
    if (!res.ok) {
      setError(mapError(res.error));
      return;
    }
    const loaded = await getReceiptScanAction(scan.id);
    if (loaded.ok) {
      setScan(loaded.scan);
      setFields(scanToFields(loaded.scan));
      setStep(scanStepForStatus(loaded.scan.status));
    }
  }

  function updateField<K extends keyof EditableScanFields>(key: K, value: EditableScanFields[K]) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  async function answer(questionId: string, value: string) {
    if (!scan) return;
    setBusy(true);
    const res = await answerReceiptScanAction(scan.id, { [questionId]: value });
    setBusy(false);
    if (!res.ok) {
      setError(mapError(res.error));
      return;
    }
    const loaded = await getReceiptScanAction(scan.id);
    if (loaded.ok) {
      setScan(loaded.scan);
      setStep(scanStepForStatus(loaded.scan.status));
    }
  }

  async function confirm() {
    if (!scan) return;
    setBusy(true);
    await updateReceiptScanFieldsAction(scan.id, fieldsRef.current);
    const res = await confirmReceiptScanAction(scan.id);
    setBusy(false);
    if (!res.ok) {
      setError(mapError(res.error));
      return;
    }
    const loaded = await getReceiptScanAction(scan.id);
    if (loaded.ok) setScan(loaded.scan);
    setStep("done");
    onCompleted?.();
    router.refresh();
  }

  async function retry(method?: ReceiptExtractionMethod) {
    if (!scan) return;
    setBusy(true);
    setError(null);
    setStep("processing");
    const res = await retryReceiptScanAction(scan.id, method);
    setBusy(false);
    if (!res.ok) {
      setError(mapError(res.error));
      setStep("review");
      return;
    }
    const loaded = await getReceiptScanAction(scan.id);
    if (loaded.ok) {
      setScan(loaded.scan);
      setStep(scanStepForStatus(loaded.scan.status));
    }
  }

  async function discard() {
    if (!scan) return;
    setBusy(true);
    await discardReceiptScanAction(scan.id);
    setBusy(false);
    setDiscardDialogOpen(false);
    onOpenChange(false);
    onCompleted?.();
    router.refresh();
  }

  function questionPrompt(q: ScanQuestion): string {
    switch (q.kind) {
      case "party":
        return q.context
          ? t(`${RS}.questions.partyWithName`, { name: q.context })
          : t(`${RS}.questions.party`);
      case "project":
        return t(`${RS}.questions.project`);
      case "cost_center":
        return t(`${RS}.questions.costCenter`);
      case "employee":
        return t(`${RS}.questions.employee`);
      case "confirm_amount":
        return q.context
          ? t(`${RS}.questions.confirmAmountWithValue`, { value: q.context })
          : t(`${RS}.questions.confirmAmount`);
      case "confirm_date":
        return t(`${RS}.questions.confirmDate`);
      case "category":
        return t(`${RS}.questions.category`);
    }
  }

  function optionLabel(q: ScanQuestion, value: string, label: string): string {
    if (value === "__new__") return t(`${RS}.options.newParty`);
    if (q.kind === "category") return t(`${RS}.categories.${value}`);
    return label;
  }

  function renderQuestion(q: ScanQuestion) {
    return (
      <div key={q.id} className="space-y-2">
        <p className={cn(formDialogFieldLabelClass, "text-sm")}>{questionPrompt(q)}</p>
        <div className="flex flex-wrap gap-2">
          {q.options.map((opt) => (
            <Button
              key={opt.value}
              type="button"
              variant="outline"
              size="sm"
              className="h-auto rounded-full px-3 py-1.5 font-normal"
              disabled={busy}
              onClick={() => answer(q.id, opt.value)}
            >
              {optionLabel(q, opt.value, opt.label)}
            </Button>
          ))}
          {q.allowSkip && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-auto rounded-full px-3 py-1.5 font-normal text-muted-foreground"
              disabled={busy}
              onClick={() => answer(q.id, "__skip__")}
            >
              {t(`${RS}.options.skip`)}
            </Button>
          )}
        </div>
        {q.allowFreeText && (
          <div className="flex gap-2">
            {q.kind === "confirm_date" ? (
              <DatePicker
                id={`receipt-scan-q-${q.id}`}
                value={freeText[q.id] ?? ""}
                disabled={busy}
                className={cn(formDialogFieldClassName, "min-w-0 flex-1")}
                onChange={(iso) => setFreeText({ ...freeText, [q.id]: iso })}
              />
            ) : (
              <Input
                type="text"
                inputMode={q.kind === "confirm_amount" ? "decimal" : undefined}
                className={cn(formDialogControlClass, "flex-1")}
                placeholder={t(`${RS}.options.freeTextPlaceholder`)}
                value={freeText[q.id] ?? ""}
                onChange={(e) => setFreeText({ ...freeText, [q.id]: e.target.value })}
              />
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={busy || !(freeText[q.id] ?? "").trim()}
              onClick={() => answer(q.id, `text:${freeText[q.id].trim()}`)}
            >
              {t("common.apply")}
            </Button>
          </div>
        )}
      </div>
    );
  }

  function renderAssignmentPickers() {
    if (!scan?.matches) return null;
    const { projects, costCenters } = scan.matches;

    const answers = scan.answers ?? {};
    const projectValue =
      answers.project && answers.project !== ANSWER_SKIP
        ? answers.project
        : (scan.resolved?.projectId ?? "");
    const costCenterValue =
      answers.cost_center && answers.cost_center !== ANSWER_SKIP
        ? answers.cost_center
        : (scan.resolved?.costCenterId ?? "");

    const showProject = projects.length > 0 || Boolean(projectValue);
    const showCostCenter = costCenters.length > 0 || Boolean(costCenterValue);
    if (!showProject && !showCostCenter) return null;

    const projectOptions = assignmentOptions(
      projects,
      projectValue || null,
      scan.resolved?.projectLabel ??
        projects.find((p) => p.id === projectValue)?.label ??
        null,
    );
    const costCenterOptions = assignmentOptions(
      costCenters,
      costCenterValue || null,
      scan.resolved?.costCenterLabel ??
        costCenters.find((c) => c.id === costCenterValue)?.label ??
        null,
    );
    const projectDisplayLabel = assignmentSelectLabel(
      projectOptions,
      projectValue,
      scan.resolved?.projectLabel,
    );
    const costCenterDisplayLabel = assignmentSelectLabel(
      costCenterOptions,
      costCenterValue,
      scan.resolved?.costCenterLabel,
    );

    return (
      <section className="space-y-4">
        <h3 className={cn(formDialogFieldLabelClass, "text-sm")}>{t(`${RS}.assignmentTitle`)}</h3>
        <div className={formDialogSingleColumnClass}>
          {showProject ? (
            <div className={formDialogFieldStackClass}>
              <Label htmlFor="receipt-scan-project">{t(`${RS}.fields.project`)}</Label>
              <Select
                value={projectValue || ""}
                disabled={busy}
                onValueChange={(value) => {
                  void answer("project", value === "" ? ANSWER_SKIP : (value ?? ANSWER_SKIP));
                }}
              >
                <SelectTrigger id="receipt-scan-project" className={formDialogFieldClassName}>
                  <SelectValue placeholder={t(`${RS}.options.skip`)}>
                    {projectDisplayLabel}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">{t(`${RS}.options.skip`)}</SelectItem>
                  {projectOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {showCostCenter ? (
            <div className={formDialogFieldStackClass}>
              <Label htmlFor="receipt-scan-cost-center">{t(`${RS}.fields.costCenter`)}</Label>
              <Select
                value={costCenterValue || ""}
                disabled={busy}
                onValueChange={(value) => {
                  void answer("cost_center", value === "" ? ANSWER_SKIP : (value ?? ANSWER_SKIP));
                }}
              >
                <SelectTrigger id="receipt-scan-cost-center" className={formDialogFieldClassName}>
                  <SelectValue placeholder={t(`${RS}.options.skip`)}>
                    {costCenterDisplayLabel}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">{t(`${RS}.options.skip`)}</SelectItem>
                  {costCenterOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  function renderFieldInput(
    id: string,
    label: string,
    control: React.ReactNode,
    className?: string,
  ) {
    return (
      <div className={cn(formDialogFieldStackClass, className)}>
        <Label htmlFor={id}>{label}</Label>
        {control}
      </div>
    );
  }

  function renderReview() {
    if (!scan) return null;
    const previewKind = receiptScanReviewPreviewKind(scan);
    const previewSrc = receiptScanInlinePreviewPath(scan.id);
    const previewPaneClass =
      "flex min-h-[18rem] min-w-0 flex-col overflow-hidden rounded-[5px] bg-muted/20 ring-1 ring-foreground/10 sm:h-full sm:min-h-0";
    const method = scan.extractionMethod;
    const canRetrySame =
      method === "ocr" || ((method === "ai" || method == null) && aiEnabled);
    const showRetryAi = method === "ocr" && aiEnabled;
    const showRetryOcr = method === "ai" || method == null;

    const preview =
      previewKind === "image" ? (
      <div className={previewPaneClass}>
        {/* eslint-disable-next-line @next/next/no-img-element -- same-origin Preview-API */}
        <img
          src={scan.previewUrl ?? previewSrc}
          alt={scan.fileName ?? "Beleg"}
          className="size-full object-contain"
        />
      </div>
    ) : previewKind === "pdf" ? (
      <div className={previewPaneClass}>
        <iframe
          src={scan.previewUrl ?? previewSrc}
          title={scan.fileName ?? "Beleg"}
          className="size-full min-h-[18rem] border-0 bg-background"
        />
      </div>
    ) : previewKind === "file" ? (
      <div className="flex min-h-32 items-center gap-3 rounded-[5px] border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
        <FileText className="size-8 shrink-0" aria-hidden />
        <span className="min-w-0 truncate">{scan.fileName}</span>
      </div>
    ) : (
      <div className="flex min-h-[16rem] flex-col justify-center gap-3 rounded-[5px] border border-dashed border-border p-4">
        {cameraOpen ? (
          <ReceiptScanCameraCapture
            active={cameraOpen}
            disabled={busy}
            onCaptured={(file) => {
              setCameraOpen(false);
              void attachFileToScan(file);
            }}
            onCancel={() => setCameraOpen(false)}
            onError={(message) => setError(message)}
            onFallback={() => {
              setCameraOpen(false);
              cameraInputRef.current?.click();
            }}
          />
        ) : (
          <>
            <Button
              type="button"
              variant="default"
              size="sm"
              className={modalDialogPrimaryCtaClass}
              disabled={busy || scan.status === "confirmed"}
              onClick={() => setCameraOpen(true)}
            >
              <Camera className="size-5 shrink-0" aria-hidden />
              {t(`${RS}.takePhoto`)}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full gap-2"
              disabled={busy || scan.status === "confirmed"}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="size-4 shrink-0" aria-hidden />
              {t(`${RS}.browseFiles`)}
            </Button>
            <p className="text-center text-xs text-muted-foreground">{t(`${RS}.methodAttachHint`)}</p>
          </>
        )}
      </div>
    );

    const form = (
      <div className="min-h-0 space-y-6 sm:overflow-y-auto">
        {scan.status === "failed" && (
          <div className="space-y-3">
            {previewKind === "image" && (sceneHintLoading || sceneHint) && method !== "ocr" ? (
              <p className="w-full text-sm text-muted-foreground">
                {sceneHintLoading ? t(`${RS}.sceneHints.loading`) : sceneHint}
              </p>
            ) : null}
            <Alert className={receiptScanFailedAlertClass}>
              <AlertTitle className="min-h-0 leading-snug">
                {formatScanError(scan.errorMessage)}
              </AlertTitle>
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
                {canRetrySame ? (
                  <Button
                    variant="default"
                    size="sm"
                    className="w-full sm:flex-1"
                    disabled={busy}
                    onClick={() => void retry()}
                  >
                    {t(`${RS}.retry`)}
                  </Button>
                ) : null}
                {showRetryAi ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full sm:flex-1"
                    disabled={busy}
                    onClick={() => void retry("ai")}
                  >
                    {t(`${RS}.retryWithAi`)}
                  </Button>
                ) : null}
                {showRetryOcr ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full sm:flex-1"
                    disabled={busy}
                    onClick={() => void retry("ocr")}
                  >
                    {t(`${RS}.retryWithOcr`)}
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full sm:flex-1"
                  disabled={busy}
                  onClick={() => void switchToManual()}
                >
                  {t(`${RS}.manualEntry`)}
                </Button>
              </div>
            </Alert>
          </div>
        )}

        <section className="space-y-4">
          <h3 className={cn(formDialogFieldLabelClass, "text-sm")}>{t(`${RS}.extractedTitle`)}</h3>
          <div className={formDialogSingleColumnClass}>
            {renderFieldInput(
              "receipt-scan-vendor",
              t(`${RS}.fields.vendor`),
              <Input
                id="receipt-scan-vendor"
                className={formDialogControlClass}
                value={fields.vendorName}
                disabled={busy}
                onChange={(e) => updateField("vendorName", e.target.value)}
                onBlur={() => void persistFields()}
              />,
            )}
            {renderFieldInput(
              "receipt-scan-address",
              t(`${RS}.fields.address`),
              <Input
                id="receipt-scan-address"
                className={formDialogControlClass}
                value={fields.address}
                disabled={busy}
                onChange={(e) => updateField("address", e.target.value)}
                onBlur={() => void persistFields()}
              />,
            )}
            {renderFieldInput(
              "receipt-scan-card",
              t(`${RS}.fields.creditCardLast4`),
              <Input
                id="receipt-scan-card"
                className={formDialogControlClass}
                inputMode="numeric"
                maxLength={4}
                value={fields.creditCardLast4}
                disabled={busy}
                onChange={(e) =>
                  updateField("creditCardLast4", e.target.value.replace(/\D/gu, "").slice(0, 4))
                }
                onBlur={() => void persistFields()}
              />,
            )}
            {renderFieldInput(
              "receipt-scan-date",
              t(`${RS}.fields.date`),
              <DatePicker
                id="receipt-scan-date"
                className={formDialogFieldClassName}
                value={fields.documentDate}
                disabled={busy}
                onChange={(iso) => {
                  updateField("documentDate", iso);
                  void persistFields({ documentDate: iso });
                }}
              />,
            )}
            <div className={formDialogFieldStackClass}>
              <Label htmlFor="receipt-scan-amount">{t(`${RS}.fields.amount`)}</Label>
              <div className="flex gap-2">
                <Input
                  id="receipt-scan-amount"
                  className={cn(formDialogControlClass, "min-w-0 flex-1")}
                  inputMode="decimal"
                  value={fields.totalGross}
                  disabled={busy}
                  onChange={(e) => updateField("totalGross", e.target.value)}
                  onBlur={() => void persistFields()}
                />
                <CurrencyCombobox
                  id="receipt-scan-currency"
                  value={fields.currencyCode}
                  disabled={busy}
                  ariaLabel={t(`${RS}.fields.currency`)}
                  className="w-[7.5rem] shrink-0"
                  triggerClassName={formDialogFieldClassName}
                  onChange={(code) => {
                    updateField("currencyCode", code);
                    void persistFields({ currencyCode: code });
                  }}
                />
              </div>
            </div>
            {renderFieldInput(
              "receipt-scan-number",
              t(`${RS}.fields.number`),
              <Input
                id="receipt-scan-number"
                className={formDialogControlClass}
                value={fields.documentNumber}
                disabled={busy}
                onChange={(e) => updateField("documentNumber", e.target.value)}
                onBlur={() => void persistFields()}
              />,
            )}
            {renderFieldInput(
              "receipt-scan-category",
              t(`${RS}.fields.category`),
              <Select
                value={fields.category}
                disabled={busy}
                onValueChange={(value) => {
                  if (!value) return;
                  updateField("category", value);
                  void persistFields({ category: value });
                }}
              >
                <SelectTrigger id="receipt-scan-category" className={formDialogFieldClassName}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {t(`${RS}.categories.${cat}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>,
            )}
          </div>
        </section>

        {renderAssignmentPickers()}

        {scan.status === "needs_review" && (() => {
          const clarificationQuestions = scan.questions.filter((q) =>
            CLARIFICATION_QUESTION_KINDS.has(q.kind),
          );
          if (clarificationQuestions.length === 0) return null;
          return (
          <Alert className="border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/30">
            <Sparkles className="size-4 text-[var(--theme-ink)] dark:text-[var(--theme-ink)]" />
            <AlertTitle>{t(`${RS}.questionsTitle`)}</AlertTitle>
            <AlertDescription className="space-y-3">
              {renderQuestion(clarificationQuestions[0])}
              {clarificationQuestions.length > 1 && (
                <p className="text-xs text-muted-foreground">
                  {t(`${RS}.questionsRemaining`, {
                    count: clarificationQuestions.length - 1,
                  })}
                </p>
              )}
            </AlertDescription>
          </Alert>
          );
        })()}
      </div>
    );

    return (
      <div className="grid gap-6">
        {preview}
        {form}
      </div>
    );
  }

  const title =
    step === "capture"
      ? cameraOpen
        ? selectedMethod === "ocr"
          ? t(`${RS}.methodOcrTitle`)
          : selectedMethod === "manual"
            ? t(`${RS}.methodManualTitle`)
            : t(`${RS}.methodAiTitle`)
        : t(`${RS}.heroTitle`)
      : step === "processing"
        ? scan?.extractionMethod === "ocr"
          ? t(`${RS}.uploadingOcr`)
          : t(`${RS}.uploading`)
        : step === "done"
          ? t(`${RS}.confirmed`)
          : t(`${RS}.reviewTitle`);

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>
          {step === "capture"
            ? cameraOpen
              ? t(`${RS}.cameraPreviewHint`)
              : t(`${RS}.heroSubtitle`)
            : step === "processing"
              ? scan?.extractionMethod === "ocr"
                ? t(`${RS}.processingHintOcr`)
                : t(`${RS}.processingHint`)
              : step === "review"
                ? t(`${RS}.stepConfirm`)
                : t(`${RS}.openReceipt`)}
        </SheetDescription>
      </SheetHeader>

      <div className={formDialogFormClass}>
        <ModalDialogBody
          variant="form"
          inset="sheet"
          centered={step === "processing" || step === "done"}
          className={
            (step === "capture" && !cameraOpen) || step === "review"
              ? "overflow-hidden"
              : undefined
          }
        >
        {error ? (
          <Alert className={cn(receiptScanFailedAlertClass, "shrink-0")}>
            <AlertDescription className="mb-0">{error}</AlertDescription>
          </Alert>
        ) : null}

        {(step === "capture" || step === "review") && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="hidden"
              onChange={onFileSelected}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              onChange={onFileSelected}
            />
          </>
        )}

        {step === "capture" && (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            {cameraOpen ? (
              <ReceiptScanCameraCapture
                active={cameraOpen}
                disabled={busy}
                onCaptured={(file) => {
                  setCameraOpen(false);
                  const method = selectedMethodRef.current;
                  if (method) void processFile(file, method);
                }}
                onCancel={closeCamera}
                onError={(message) => setError(message)}
                onFallback={() => {
                  setCameraOpen(false);
                  cameraInputRef.current?.click();
                }}
              />
            ) : (
              <ReceiptScanMethodCards
                aiEnabled={aiEnabled}
                disabled={busy}
                selectedMethod={selectedMethod}
                onSelect={rememberMethod}
                onTakePhoto={onTakePhoto}
                onChooseFile={onChooseFile}
                onManualWithoutFile={() => void startManual()}
              />
            )}
          </div>
        )}

        {step === "processing" && (
          <Empty className="border-none py-10">
            <EmptyHeader>
              <EmptyMedia>
                <Spinner className="size-8 text-[var(--theme-link)]" aria-label={t("common.loading")} />
              </EmptyMedia>
              <EmptyTitle>
                {scan?.extractionMethod === "ocr" ? t(`${RS}.uploadingOcr`) : t(`${RS}.uploading`)}
              </EmptyTitle>
              <EmptyDescription>
                {scan?.extractionMethod === "ocr"
                  ? t(`${RS}.processingHintOcr`)
                  : t(`${RS}.processingHint`)}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {step === "review" && renderReview()}

        {step === "done" && scan?.expenseReceiptId && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <FileText className="size-10 text-[var(--status-ok-fg)]" />
            <Link
              href={`${Routes.finance.expenseReceipts}/${scan.expenseReceiptId}`}
              className="ui-link text-sm font-medium"
            >
              {t(`${RS}.openReceipt`)}
            </Link>
          </div>
        )}
        </ModalDialogBody>

        {(step === "review" || step === "done") && (
        <SheetFooter className={formDialogFooterClass}>
          {step === "review" && scan && scan.status !== "confirmed" && (
            <>
              <Button
                type="button"
                variant="default"
                size="sm"
                disabled={busy}
                onClick={() => void persistFields()}
              >
                <Save className="size-4 shrink-0" aria-hidden />
                {busy ? t("common.saving") : t(`${RS}.saveReceipt`)}
              </Button>
              {scan.status === "ready" ? (
                <Button
                  type="button"
                  variant="success"
                  size="sm"
                  disabled={busy}
                  onClick={() => void confirm()}
                >
                  {busy ? t("common.saving") : t(`${RS}.submitReceipt`)}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => setDiscardDialogOpen(true)}
              >
                {t(`${RS}.discard`)}
              </Button>
            </>
          )}
          {(step === "done" || (step === "review" && scan?.status === "confirmed")) && (
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              {t("common.close")}
            </Button>
          )}
        </SheetFooter>
        )}
      </div>

      <AlertDialog open={discardDialogOpen} onOpenChange={setDiscardDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t(`${RS}.discard`)}</AlertDialogTitle>
            <AlertDialogDescription>{t(`${RS}.discardConfirm`)}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void discard();
              }}
            >
              {t(`${RS}.discard`)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CreateSideSheet>
  );
}
