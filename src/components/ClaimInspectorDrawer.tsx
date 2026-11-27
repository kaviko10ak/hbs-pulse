import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  History,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { DENIAL_NOTE_PRESETS } from "../data/mockData";
import { AiRiskInsight, ClaimRecord } from "../types/rcm";
import { buildMockAnalysis, MockAnalysis } from "../lib/mockAnalysis";
import {
  ClaimStatusBadge,
  EhrBadge,
  formatCurrency,
  formatSlaCountdown,
} from "./EhrBadge";

interface ClaimInspectorDrawerProps {
  claim: ClaimRecord | null;
  onClose: () => void;
  onApplyFixAndSync: (claimId: string, updatedInsight: AiRiskInsight) => void;
  onUpdateClaimInsight: (claimId: string, insight: AiRiskInsight) => void;
}

interface AuditEvent {
  id: string;
  timeIst: string;
  title: string;
  detail: string;
  tone: "neutral" | "flag" | "ai" | "success";
}

function getCurrentIstTime(): string {
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date()) + " IST"
  );
}

function buildAuditTrail(claim: ClaimRecord): AuditEvent[] {
  // Deterministic Shift A evening IST base timestamps per claim ID (18:05–19:35 IST)
  const numericSeed =
    Number(claim.id.replace(/\D/g, "").slice(-2)) || 12;
  const baseMinutes = 18 * 60 + 5 + (numericSeed % 50);

  const fmt = (minsOffset: number) => {
    const total = baseMinutes + minsOffset;
    const h = Math.floor(total / 60) % 24;
    const m = total % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} IST`;
  };

  const isCleared = claim.status === "Ready for Clearinghouse";

  const events: AuditEvent[] = [
    {
      id: "ingested",
      timeIst: fmt(0),
      title: `Ingested from ${claim.ehrSource} EHR`,
      detail: `EDI 837P pulled for ${claim.clinic}`,
      tone: "neutral",
    },
    {
      id: "ai-check",
      timeIst: fmt(1),
      title:
        claim.status === "Payer Denial"
          ? "Payer ERA Denial Matched & Flagged"
          : isCleared && !claim.aiInsight.analyzedAt
          ? "AI Pre-Submission Check Passed"
          : "AI Pre-Submission Check Flagged",
      detail: claim.aiInsight.payerPolicyRef,
      tone: isCleared && !claim.aiInsight.analyzedAt ? "success" : "flag",
    },
    {
      id: "assigned",
      timeIst: fmt(2),
      title: "Assigned to Shift A · Local Hub",
      detail: `Routed to ${claim.specialty} coding pod under 48h SLA`,
      tone: "neutral",
    },
  ];

  if (claim.aiInsight.source === "gemini-ai") {
    events.push({
      id: "custom-denial-audit",
      timeIst: claim.aiInsight.analyzedAt || getCurrentIstTime(),
      title: "Custom Denial Code Audited",
      detail: claim.aiInsight.denialCodeInput
        ? `Analyzed ${claim.aiInsight.denialCodeInput.slice(0, 46)}${
            claim.aiInsight.denialCodeInput.length > 46 ? "…" : ""
          }`
        : "Generated 2-step corrective plan & appeal draft",
      tone: "ai",
    });
  }

  if (isCleared) {
    events.push({
      id: "synced",
      timeIst: claim.syncedAt?.includes("IST")
        ? claim.syncedAt
        : fmt(8),
      title: `Synced to ${claim.ehrSource} Clearinghouse`,
      detail: `CPT ${claim.cptCodes.join(", ")} verified ready for transmission`,
      tone: "success",
    });
  }

  return events;
}

export function ClaimInspectorDrawer({
  claim,
  onClose,
  onApplyFixAndSync,
  onUpdateClaimInsight,
}: ClaimInspectorDrawerProps) {
  const [customNotes, setCustomNotes] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [copiedDraft, setCopiedDraft] = useState(false);

  useEffect(() => {
    setCustomNotes("");
    setAnalysisError(null);
    setIsAnalyzing(false);
    setCopiedDraft(false);
  }, [claim?.id]);

  useEffect(() => {
    if (!claim) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [claim, onClose]);

  const auditEvents = useMemo(
    () => (claim ? buildAuditTrail(claim) : []),
    [claim]
  );

  if (!claim) return null;

  const isCleared = claim.status === "Ready for Clearinghouse";
  const insight = claim.aiInsight;
  const isCriticalSla = !isCleared && claim.slaSecondsRemaining < 6 * 3600;

  // Deterministic realistic Payer Rule Confidence match score (91%–98%)
  const ruleConfidencePct = isCleared
    ? 99
    : Math.min(98, Math.max(91, Math.round(88 + insight.denialProbability * 0.08)));

  const hasIcdDiff =
    insight.suggestedIcd10Codes.join(",") !== claim.icd10Codes.join(",");

  async function handleAnalyzeCustomDenial(overrideInput?: string) {
    if (!claim) return;
    const inputText = (overrideInput ?? customNotes).trim();
    setIsAnalyzing(true);
    setAnalysisError(null);
    setCopiedDraft(false);

    try {
      const response = await fetch("/api/claims/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claim: {
            id: claim.id,
            ehrSource: claim.ehrSource,
            clinic: claim.clinic,
            providerName: claim.providerName,
            providerNpi: claim.providerNpi,
            specialty: claim.specialty,
            patientName: claim.patientName,
            payer: claim.payer,
            payerPlan: claim.payerPlan,
            cptCodes: claim.cptCodes,
            icd10Codes: claim.icd10Codes,
            amount: claim.amount,
            status: claim.status,
            encounterSummary: claim.encounterSummary,
            payerRuleNote: claim.payerRuleNote,
          },
          customNotes: inputText,
        }),
      });

      // A static deploy (Netlify/Vercel without the Express server) returns 404/HTML here,
      // so fall back to the built-in demo analysis rather than showing an error.
      let aiData: MockAnalysis;
      const isJson = response.headers.get("content-type")?.includes("application/json");
      const data = isJson ? await response.json().catch(() => null) : null;
      if (response.ok && data?.analysis) {
        aiData = data.analysis;
      } else if (!data || response.status === 404 || response.status === 503) {
        aiData = buildMockAnalysis(claim, inputText);
      } else {
        throw new Error(
          data.error || "Unable to complete denial analysis. Please try again."
        );
      }

      const correctiveActions = Array.isArray(aiData.correctiveActions)
        ? aiData.correctiveActions.slice(0, 2)
        : [];

      const newInsight: AiRiskInsight = {
        riskHeadline: aiData.riskHeadline,
        denialProbability: Number(aiData.denialProbability) || 0,
        explanation: aiData.explanation,
        suggestedCptCodes: Array.isArray(aiData.suggestedCptCodes)
          ? aiData.suggestedCptCodes
          : claim.cptCodes,
        suggestedIcd10Codes: Array.isArray(aiData.suggestedIcd10Codes)
          ? aiData.suggestedIcd10Codes
          : claim.icd10Codes,
        fixSummary: aiData.fixSummary,
        payerPolicyRef: aiData.payerPolicyRef,
        appealSteps: correctiveActions,
        correctiveActions,
        appealDraft:
          typeof aiData.appealDraft === "string" ? aiData.appealDraft : "",
        denialCodeInput: inputText || "Full NCCI & Payer Audit",
        source: "gemini-ai",
        analyzedAt: getCurrentIstTime(),
      };

      onUpdateClaimInsight(claim.id, newInsight);
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : "Unable to reach the coding analysis service. Please try again."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handleCopyAppealDraft() {
    if (!insight.appealDraft) return;
    try {
      await navigator.clipboard.writeText(insight.appealDraft);
      setCopiedDraft(true);
      window.setTimeout(() => setCopiedDraft(false), 2000);
    } catch {
      setCopiedDraft(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-claim-title"
    >
      {/* Subtle Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/35 dark:bg-black/60 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 480px Slide-Over Copilot Panel */}
      <div className="relative z-10 w-full max-w-[480px] bg-[#FFFFFF] dark:bg-[#111827] h-full border-l border-[#E2E8F0] dark:border-[#1E293B] flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                id="drawer-claim-title"
                className="font-mono-tabular tabular-nums text-[15px] font-semibold text-slate-900 dark:text-slate-100"
              >
                {claim.id}
              </h2>
              <EhrBadge source={claim.ehrSource} />
              <ClaimStatusBadge status={claim.status} />
            </div>
            <div className="mt-1 flex items-center gap-2 text-[12px] text-slate-500 dark:text-slate-400">
              <span>{claim.clinic}</span>
              <span aria-hidden="true">·</span>
              {isCleared ? (
                <span className="font-mono-tabular tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                  Synced {claim.syncedAt ?? "Just now"}
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1 font-mono-tabular tabular-nums font-semibold ${
                    isCriticalSla
                      ? "text-[#EF4444] dark:text-red-400"
                      : "text-amber-700 dark:text-amber-300"
                  }`}
                >
                  <Clock className="h-3 w-3" />
                  {formatSlaCountdown(claim.slaSecondsRemaining)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector drawer"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Section 1: AI Coding Copilot Card with Structured Code Diff Comparison Box */}
          <section
            aria-label="AI Medical Coding Copilot"
            className="rounded-xl bg-[#6366F1]/[0.045] dark:bg-[#6366F1]/[0.08] border border-[#6366F1]/25 dark:border-[#6366F1]/30 p-4 space-y-3"
          >
            {/* Copilot Header + Payer Rule Confidence Badge */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#4F46E5] dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5 text-[#6366F1] dark:text-indigo-400" />
                <span>
                  {insight.source === "gemini-ai"
                    ? "Clinical Coding Copilot · Audited"
                    : "Clinical Coding Copilot"}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/90 dark:border-indigo-500/35 px-2 py-0.5 font-mono-tabular tabular-nums text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-200 whitespace-nowrap">
                  <ShieldCheck className="h-3 w-3 text-[#6366F1] dark:text-indigo-400" />
                  {ruleConfidencePct}% Match
                </span>
                <span
                  className={`font-mono-tabular tabular-nums text-[10.5px] font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap ${
                    insight.denialProbability >= 70
                      ? "bg-red-50 dark:bg-red-500/15 text-[#EF4444] dark:text-red-300 border-red-200/80 dark:border-red-500/30"
                      : insight.denialProbability >= 30
                      ? "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/30"
                      : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/30"
                  }`}
                >
                  {insight.denialProbability}% Risk
                </span>
              </div>
            </div>

            {isAnalyzing ? (
              <div className="space-y-2.5 py-2">
                <div className="flex items-center gap-2 text-[12px] font-medium text-[#4F46E5] dark:text-indigo-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating code diff, corrective actions &amp; payer appeal draft...
                </div>
                <div className="h-24 w-full rounded-lg bg-indigo-100/60 dark:bg-indigo-500/15 animate-pulse" />
                <div className="h-3.5 w-4/5 rounded bg-indigo-100/70 dark:bg-indigo-500/15 animate-pulse" />
              </div>
            ) : (
              <>
                {/* Compact Finding Title */}
                <p className="text-[12.5px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {insight.riskHeadline}
                </p>

                {/* Structured Code Diff Comparison Box */}
                <div className="rounded-lg bg-white dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] overflow-hidden">
                  {/* Diff Box Subheader */}
                  <div className="px-3 py-1.5 bg-[#F8FAFC] dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                      Code Diff Comparison
                    </span>
                    <span className="font-mono-tabular tabular-nums text-[10.5px] text-slate-500 dark:text-slate-400 truncate max-w-[230px]">
                      {insight.payerPolicyRef}
                    </span>
                  </div>

                  <div className="p-3 space-y-2.5">
                    {/* Original Code Row (Struck-through Muted Red Pills) */}
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[11px] font-medium text-red-700/80 dark:text-red-400/80 pt-0.5 w-24 shrink-0">
                        Original Code
                      </span>
                      <div className="flex flex-wrap justify-end gap-1.5 flex-1">
                        {claim.cptCodes.map((code) => (
                          <span
                            key={`orig-${code}`}
                            className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono-tabular tabular-nums text-[11.5px] font-medium border ${
                              isCleared
                                ? "bg-slate-100 dark:bg-[#1E293B] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                                : "bg-red-50/90 dark:bg-red-500/10 text-red-700/85 dark:text-red-300/85 border-red-200/80 dark:border-red-500/25 line-through decoration-red-400/90"
                            }`}
                          >
                            CPT {code}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Subtle Diff Separator Arrow */}
                    <div className="flex items-center gap-2">
                      <div className="h-px flex-1 bg-[#E2E8F0]/80 dark:bg-[#1E293B]" />
                      <span className="h-4.5 w-4.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 flex items-center justify-center">
                        <ArrowDown className="h-2.5 w-2.5 text-[#6366F1] dark:text-indigo-400" />
                      </span>
                      <div className="h-px flex-1 bg-[#E2E8F0]/80 dark:bg-[#1E293B]" />
                    </div>

                    {/* Recommended Code Row (Highlighted Emerald Pills) */}
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 pt-0.5 w-24 shrink-0">
                        Recommended
                      </span>
                      <div className="flex flex-wrap justify-end gap-1.5 flex-1">
                        {insight.suggestedCptCodes.map((code) => (
                          <span
                            key={`rec-${code}`}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono-tabular tabular-nums text-[11.5px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200/90 dark:border-emerald-500/35"
                          >
                            CPT {code}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Optional ICD-10 Diff Row when diagnosis refinement is suggested */}
                    {hasIcdDiff && (
                      <div className="pt-2 border-t border-[#E2E8F0]/80 dark:border-[#1E293B] flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          ICD-10 Refinement
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          <span className="font-mono-tabular tabular-nums px-1.5 py-0.5 rounded bg-red-50/80 dark:bg-red-500/10 text-red-700/80 dark:text-red-300/80 border border-red-200/70 dark:border-red-500/25 line-through">
                            {claim.icd10Codes.join(", ")}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span className="font-mono-tabular tabular-nums font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/35">
                            {insight.suggestedIcd10Codes.join(", ")}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Structured 2-Step Corrective Action */}
                {(insight.correctiveActions && insight.correctiveActions.length > 0
                  ? insight.correctiveActions
                  : insight.appealSteps.slice(0, 2)
                ).length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      2-Step Corrective Action
                    </div>
                    <ul className="space-y-1.5 text-[12px] text-slate-700 dark:text-slate-300">
                      {(insight.correctiveActions &&
                      insight.correctiveActions.length > 0
                        ? insight.correctiveActions
                        : insight.appealSteps.slice(0, 2)
                      ).map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono-tabular tabular-nums text-[11px] text-[#6366F1] dark:text-indigo-400 font-semibold mt-0.5">
                            0{idx + 1}.
                          </span>
                          <span className="leading-snug">{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Live Gemini Generated Appeal Draft */}
                {insight.appealDraft && (
                  <div className="rounded-lg bg-white dark:bg-[#0B0F19] border border-indigo-200/80 dark:border-[#1E293B] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-300">
                        Generated Payer Appeal Draft
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAppealDraft}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
                      >
                        {copiedDraft ? (
                          <>
                            <Check className="h-3 w-3 text-[#10B981]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy Draft
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-[12px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {insight.appealDraft}
                    </p>
                  </div>
                )}
              </>
            )}

            {/* Custom Payer Denial Analysis Input */}
            <div className="pt-3 border-t border-[#6366F1]/20 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="custom-denial-notes"
                  className="text-[11.5px] font-semibold text-slate-800 dark:text-slate-200"
                >
                  Analyze Custom Payer Denial
                </label>
                <span className="text-[10.5px] font-mono-tabular tabular-nums text-slate-400 dark:text-slate-500">
                  CARC / RARC
                </span>
              </div>

              {/* Raw Rejection Code Quick Chips */}
              <div className="flex flex-wrap items-center gap-1">
                {DENIAL_NOTE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => setCustomNotes(preset.text)}
                    className="font-mono-tabular tabular-nums text-[11px] font-medium px-2 py-0.5 rounded bg-white dark:bg-[#0B0F19] border border-indigo-200/80 dark:border-indigo-500/30 text-[#4F46E5] dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <textarea
                  id="custom-denial-notes"
                  rows={2}
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      handleAnalyzeCustomDenial();
                    }
                  }}
                  placeholder="Enter a CARC/RARC rejection code (e.g., CO-16, CO-97, CO-50) or ERA 835 remark..."
                  className="w-full rounded-lg bg-white dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-[12px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/15 resize-none"
                />

                {analysisError && (
                  <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 px-3 py-2 text-[12px] text-red-700 dark:text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{analysisError}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => handleAnalyzeCustomDenial()}
                  className="w-full inline-flex items-center justify-center gap-1.5 h-8.5 px-3 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-white text-[12px] font-medium transition-colors cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Analyzing Rejection Code...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      Run Denial Analysis
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          {/* Section 2: Patient Encounter Summary & Provider NPI */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-900 dark:text-slate-100">
              <UserCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-400" />
              Patient Encounter &amp; Provider Details
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[12px] py-2.5 border-y border-[#E2E8F0] dark:border-[#1E293B]">
              <div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Patient
                </div>
                <div className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {claim.patientName}
                </div>
                <div className="font-mono-tabular tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                  DOB {claim.patientDob}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Date of Service
                </div>
                <div className="font-mono-tabular tabular-nums font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {claim.dateOfService}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {claim.specialty}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Rendering Provider
                </div>
                <div className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {claim.providerName}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Provider NPI
                </div>
                <div className="font-mono-tabular tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {claim.providerNpi}
                </div>
              </div>
            </div>

            <p className="text-[12.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {claim.encounterSummary}
            </p>
          </section>

          {/* Section 3: Submitted Codes & Payer Context */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-900 dark:text-slate-100">
              <FileText className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-400" />
              Payer &amp; Billed Summary
            </div>

            <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] p-3 space-y-2.5 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {claim.payer}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {claim.payerPlan}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400 dark:text-slate-500">
                    Billed Charge
                  </div>
                  <div className="font-mono-tabular tabular-nums text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                    {formatCurrency(claim.amount)}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-3 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">
                  Active ICD-10-CM
                </span>
                <div className="flex flex-wrap gap-1 justify-end">
                  {claim.icd10Codes.map((c) => (
                    <span
                      key={c}
                      className="font-mono-tabular tabular-nums font-medium px-1.5 py-0.5 rounded bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-slate-800 dark:text-slate-200"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Compact Claim Audit Trail Timeline (IST) */}
          <section
            aria-label="Claim Audit Trail"
            className="space-y-2.5 pt-1 pb-2"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-900 dark:text-slate-100">
                <History className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-400" />
                Claim Audit Trail
              </div>
              <span className="font-mono-tabular tabular-nums text-[10.5px] text-slate-400 dark:text-slate-500">
                IST (Asia/Kolkata)
              </span>
            </div>

            <ol className="relative ml-2 border-l border-[#E2E8F0] dark:border-[#1E293B] space-y-3 pl-4">
              {auditEvents.map((ev) => {
                const dotClass =
                  ev.tone === "success"
                    ? "bg-[#10B981]"
                    : ev.tone === "flag"
                    ? "bg-[#F59E0B]"
                    : ev.tone === "ai"
                    ? "bg-[#6366F1]"
                    : "bg-slate-400 dark:bg-slate-500";

                return (
                  <li key={ev.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[20.5px] top-1.5 h-2 w-2 rounded-full ring-2 ring-white dark:ring-[#111827] ${dotClass}`}
                    />
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[12px] font-medium text-slate-800 dark:text-slate-200 leading-snug">
                        {ev.title}
                      </span>
                      <span className="font-mono-tabular tabular-nums text-[10.5px] text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                        {ev.timeIst}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                      {ev.detail}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        {/* Sticky Drawer Footer: Prominent 1-Click Fix CTA */}
        <div className="px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] shrink-0">
          {isCleared ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[12.5px] font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                <span>Synced to {claim.ehrSource} Clearinghouse Batch</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-[#1E293B] text-[13px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => onApplyFixAndSync(claim.id, insight)}
                className="w-full inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] active:bg-[#0B554F] disabled:opacity-60 text-white text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-1 dark:focus-visible:ring-offset-[#0B0F19]"
              >
                <ShieldCheck className="h-4 w-4" />
                Apply Suggested Fix &amp; Sync to EHR
              </button>
              <div className="text-center text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {insight.fixSummary}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
