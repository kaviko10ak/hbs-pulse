import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Filter,
  Minus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { ClaimRecord, ClaimStatus, EhrSource } from "../types/rcm";
import {
  ClaimStatusBadge,
  EHR_STYLES,
  EhrBadge,
  formatCurrency,
  formatSlaCountdown,
} from "./EhrBadge";

interface TriageQueueViewProps {
  claims: ClaimRecord[];
  searchQuery: string;
  selectedEhr: EhrSource | "All";
  onSelectEhr: (ehr: EhrSource | "All") => void;
  selectedStatus: ClaimStatus | "All";
  onSelectStatus: (status: ClaimStatus | "All") => void;
  selectedClaimId: string | null;
  onInspectClaim: (claim: ClaimRecord) => void;
  onBatchValidateAndSync: (claimIds: string[]) => void;
  onResetFilters: () => void;
  isModalOpen: boolean;
  kpiMetrics: {
    cleanClaimRate: number;
    cleanClaimDelta: number;
    activeDenialRate: number;
    atRiskClaimsCount: number;
    atRiskAmount: number;
    recoveredArMtd: number;
    recoveredDeltaPct: number;
  };
}

const EHR_OPTIONS: (EhrSource | "All")[] = [
  "All",
  "Epic",
  "athenahealth",
  "Kareo",
  "AdvancedMD",
];

const STATUS_OPTIONS: (ClaimStatus | "All")[] = [
  "All",
  "Pre-Submission Flag",
  "Payer Denial",
  "Prior Auth Pending",
  "Ready for Clearinghouse",
];

interface KpiSparklineProps {
  points: number[];
  strokeClass: string;
  dotFillClass: string;
  gradientId: string;
  stopColor: string;
  label: string;
}

function KpiSparkline({
  points,
  strokeClass,
  dotFillClass,
  gradientId,
  stopColor,
  label,
}: KpiSparklineProps) {
  const width = 72;
  const height = 28;
  const padX = 3;
  const padY = 4;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;

  const coords = points.map((val, idx) => {
    const x =
      padX + (idx / Math.max(1, points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((val - min) / span) * (height - padY * 2);
    return { x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");

  const last = coords[coords.length - 1];
  const first = coords[0];
  const areaPath = `${linePath} L${last.x.toFixed(1)},${height} L${first.x.toFixed(1)},${height} Z`;

  return (
    <svg
      width={72}
      height={28}
      viewBox="0 0 72 28"
      fill="none"
      role="img"
      aria-label={label}
      className="shrink-0 overflow-visible"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stopColor} stopOpacity="0.2" />
          <stop offset="100%" stopColor={stopColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        className={strokeClass}
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="2.25" className={dotFillClass} />
    </svg>
  );
}

export function TriageQueueView({
  claims,
  searchQuery,
  selectedEhr,
  onSelectEhr,
  selectedStatus,
  onSelectStatus,
  selectedClaimId,
  onInspectClaim,
  onBatchValidateAndSync,
  onResetFilters,
  isModalOpen,
  kpiMetrics,
}: TriageQueueViewProps) {
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  const ehrCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: claims.length,
      Epic: 0,
      athenahealth: 0,
      Kareo: 0,
      AdvancedMD: 0,
    };
    for (const c of claims) {
      counts[c.ehrSource] = (counts[c.ehrSource] || 0) + 1;
    }
    return counts;
  }, [claims]);

  const statusCounts = useMemo(() => {
    const base =
      selectedEhr === "All"
        ? claims
        : claims.filter((c) => c.ehrSource === selectedEhr);
    const counts: Record<string, number> = {
      All: base.length,
      "Pre-Submission Flag": 0,
      "Payer Denial": 0,
      "Prior Auth Pending": 0,
      "Ready for Clearinghouse": 0,
    };
    for (const c of base) {
      counts[c.status] = (counts[c.status] || 0) + 1;
    }
    return counts;
  }, [claims, selectedEhr]);

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = claims.filter((claim) => {
      if (selectedEhr !== "All" && claim.ehrSource !== selectedEhr) return false;
      if (selectedStatus !== "All" && claim.status !== selectedStatus) return false;
      if (!q) return true;
      const haystack = [
        claim.id,
        claim.patientName,
        claim.clinic,
        claim.providerName,
        claim.payer,
        claim.ehrSource,
        claim.specialty,
        ...claim.cptCodes,
        ...claim.icd10Codes,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    // Default SLA ascending sort: active claims first (lowest 48h SLA at Row 1), cleared claims below
    return [...matched].sort((a, b) => {
      const aCleared = a.status === "Ready for Clearinghouse";
      const bCleared = b.status === "Ready for Clearinghouse";
      if (aCleared !== bCleared) return aCleared ? 1 : -1;
      return a.slaSecondsRemaining - b.slaSecondsRemaining;
    });
  }, [claims, searchQuery, selectedEhr, selectedStatus]);

  // Keep checkedIds pruned if a claim leaves the dataset
  useEffect(() => {
    const validIds = new Set(claims.map((c) => c.id));
    setCheckedIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [claims]);

  // Default keyboard focus to Row 1 and keep highlightedId valid against filteredClaims
  useEffect(() => {
    if (filteredClaims.length === 0) {
      if (highlightedId !== null) setHighlightedId(null);
      return;
    }
    if (
      !highlightedId ||
      !filteredClaims.some((c) => c.id === highlightedId)
    ) {
      setHighlightedId(filteredClaims[0].id);
    }
  }, [filteredClaims, highlightedId]);

  // Power-user keyboard navigation: ArrowDown/J, ArrowUp/K, Enter, Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not intercept when typing in inputs/textareas or when modal/drawer is open
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (isEditingField || isModalOpen || selectedClaimId !== null) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (filteredClaims.length === 0) return;

      const currentIdx = highlightedId
        ? filteredClaims.findIndex((c) => c.id === highlightedId)
        : -1;

      if (e.key === "ArrowDown" || e.key === "j" || e.key === "J") {
        e.preventDefault();
        const nextIdx =
          currentIdx < 0
            ? 0
            : Math.min(filteredClaims.length - 1, currentIdx + 1);
        const nextClaim = filteredClaims[nextIdx];
        if (nextClaim) {
          setHighlightedId(nextClaim.id);
          rowRefs.current[nextClaim.id]?.scrollIntoView({ block: "nearest" });
        }
        return;
      }

      if (e.key === "ArrowUp" || e.key === "k" || e.key === "K") {
        e.preventDefault();
        const prevIdx =
          currentIdx < 0
            ? filteredClaims.length - 1
            : Math.max(0, currentIdx - 1);
        const prevClaim = filteredClaims[prevIdx];
        if (prevClaim) {
          setHighlightedId(prevClaim.id);
          rowRefs.current[prevClaim.id]?.scrollIntoView({ block: "nearest" });
        }
        return;
      }

      if (e.key === "Enter" && currentIdx >= 0) {
        // Avoid double-triggering if user focused a specific button or checkbox
        if (target?.tagName === "BUTTON") return;
        e.preventDefault();
        onInspectClaim(filteredClaims[currentIdx]);
        return;
      }

      if (e.key === "Escape") {
        if (checkedIds.length > 0) {
          setCheckedIds([]);
        } else if (highlightedId !== null) {
          setHighlightedId(null);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    filteredClaims,
    highlightedId,
    selectedClaimId,
    isModalOpen,
    checkedIds.length,
    onInspectClaim,
  ]);

  const checkedSet = useMemo(() => new Set(checkedIds), [checkedIds]);

  const visibleCheckedCount = useMemo(
    () => filteredClaims.filter((c) => checkedSet.has(c.id)).length,
    [filteredClaims, checkedSet]
  );

  const allVisibleSelected =
    filteredClaims.length > 0 && visibleCheckedCount === filteredClaims.length;
  const someVisibleSelected =
    visibleCheckedCount > 0 && visibleCheckedCount < filteredClaims.length;

  const selectedSummary = useMemo(() => {
    const selectedClaims = claims.filter((c) => checkedSet.has(c.id));
    const totalAmount = selectedClaims.reduce((sum, c) => sum + c.amount, 0);
    const actionableCount = selectedClaims.filter(
      (c) => c.status !== "Ready for Clearinghouse"
    ).length;
    return {
      count: selectedClaims.length,
      totalAmount,
      actionableCount,
    };
  }, [claims, checkedSet]);

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      const visibleSet = new Set(filteredClaims.map((c) => c.id));
      setCheckedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set(checkedIds);
      for (const c of filteredClaims) merged.add(c.id);
      setCheckedIds(Array.from(merged));
    }
  }

  function toggleRowSelection(claimId: string) {
    setCheckedIds((prev) =>
      prev.includes(claimId)
        ? prev.filter((id) => id !== claimId)
        : [...prev, claimId]
    );
  }

  function handleBatchAction() {
    if (checkedIds.length === 0) return;
    onBatchValidateAndSync(checkedIds);
    setCheckedIds([]);
  }

  return (
    <div className="space-y-3">
      {/* Compact Page Heading */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h1 className="text-[17px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Unified Multi-EHR Triage Queue
          </h1>
          <span className="text-[12px] text-slate-500 dark:text-slate-400">
            Pre-submission scrubbing, denial remediation &amp; 48h SLA enforcement
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11.5px] text-slate-500 dark:text-slate-400">
          <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
            <kbd className="font-mono-tabular px-1 py-0.2 rounded border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[10px]">
              ↑↓
            </kbd>
            <span>/</span>
            <kbd className="font-mono-tabular px-1 py-0.2 rounded border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[10px]">
              J K
            </kbd>
            <span>navigate</span>
            <span aria-hidden="true">·</span>
            <kbd className="font-mono-tabular px-1 py-0.2 rounded border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[10px]">
              ↵
            </kbd>
            <span>inspect</span>
          </span>
          <span className="font-mono-tabular tabular-nums">
            Showing {filteredClaims.length} of {claims.length} claims
          </span>
        </div>
      </div>

      {/* Top KPI Strip (4 Crisp Hairline Cards with 64x22 SVG Sparklines) */}
      <section
        aria-label="Key Performance Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"
      >
        {/* Card 1: Clean Claim Rate */}
        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Clean Claim Rate
            </span>
            <span className="inline-flex items-center rounded bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-1.5 py-0.5 font-mono-tabular tabular-nums text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
              +{kpiMetrics.cleanClaimDelta.toFixed(1)}% vs 98% target
            </span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <div className="font-mono-tabular tabular-nums text-[22px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-none">
                {kpiMetrics.cleanClaimRate.toFixed(1)}%
              </div>
              <div className="text-[10.5px] text-slate-400 dark:text-slate-500 mt-1">
                First-pass acceptance
              </div>
            </div>
            <KpiSparkline
              points={[97.1, 97.4, 97.6, 97.9, 98.1, 98.2, kpiMetrics.cleanClaimRate]}
              strokeClass="stroke-[#10B981]"
              dotFillClass="fill-[#10B981]"
              gradientId="spark-clean"
              stopColor="#10B981"
              label="Clean claim rate 7-day upward trend"
            />
          </div>
        </div>

        {/* Card 2: Active Denial Rate */}
        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Active Denial Rate
            </span>
            <span className="inline-flex items-center rounded bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-1.5 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
              Below 5.0% benchmark
            </span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <div className="font-mono-tabular tabular-nums text-[22px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-none">
                {kpiMetrics.activeDenialRate.toFixed(1)}%
              </div>
              <div className="text-[10.5px] text-slate-400 dark:text-slate-500 mt-1">
                Rolling 30d cohort
              </div>
            </div>
            <KpiSparkline
              points={[5.4, 5.1, 4.7, 4.5, 4.2, 4.0, kpiMetrics.activeDenialRate]}
              strokeClass="stroke-[#10B981]"
              dotFillClass="fill-[#10B981]"
              gradientId="spark-denial"
              stopColor="#10B981"
              label="Active denial rate declining trend"
            />
          </div>
        </div>

        {/* Card 3: At-Risk 48h SLA Claims */}
        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              At-Risk 48h SLA Claims
            </span>
            <span className="inline-flex items-center rounded bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 px-1.5 py-0.5 font-mono-tabular tabular-nums text-[10.5px] font-medium text-amber-800 dark:text-amber-300 whitespace-nowrap">
              {formatCurrency(kpiMetrics.atRiskAmount, false)} at stake
            </span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-1">
                <span className="font-mono-tabular tabular-nums text-[22px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-none">
                  {kpiMetrics.atRiskClaimsCount}
                </span>
                <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                  Claims
                </span>
              </div>
              <div className="text-[10.5px] text-slate-400 dark:text-slate-500 mt-1">
                Within 48h SLA window
              </div>
            </div>
            <KpiSparkline
              points={[19, 17, 18, 15, 16, 15, kpiMetrics.atRiskClaimsCount]}
              strokeClass="stroke-[#F59E0B]"
              dotFillClass="fill-[#F59E0B]"
              gradientId="spark-sla"
              stopColor="#F59E0B"
              label="At-risk 48-hour SLA claims trend"
            />
          </div>
        </div>

        {/* Card 4: Recovered A/R (MTD) */}
        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Recovered A/R (MTD)
            </span>
            <span className="inline-flex items-center rounded bg-teal-50 dark:bg-teal-500/10 border border-teal-200/80 dark:border-teal-500/25 px-1.5 py-0.5 font-mono-tabular tabular-nums text-[10.5px] font-medium text-[#0F766E] dark:text-teal-300 whitespace-nowrap">
              +{kpiMetrics.recoveredDeltaPct.toFixed(1)}% vs prior mo
            </span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <div className="font-mono-tabular tabular-nums text-[22px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-none">
                {formatCurrency(kpiMetrics.recoveredArMtd, false)}
              </div>
              <div className="text-[10.5px] text-slate-400 dark:text-slate-500 mt-1">
                Denials prevented &amp; recovered
              </div>
            </div>
            <KpiSparkline
              points={[108, 114, 121, 127, 134, 139, kpiMetrics.recoveredArMtd / 1000]}
              strokeClass="stroke-[#0F766E] dark:stroke-teal-400"
              dotFillClass="fill-[#0F766E] dark:fill-teal-400"
              gradientId="spark-recovered"
              stopColor="#0F766E"
              label="Recovered A/R month-to-date upward trend"
            />
          </div>
        </div>
      </section>

      {/* Compact Filter Bar */}
      <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl px-3 py-2 space-y-2">
        {/* Row 1: Multi-EHR Source Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter by EHR Source"
          >
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mr-0.5 flex items-center gap-1">
              <Filter className="h-3 w-3" />
              EHR:
            </span>
            {EHR_OPTIONS.map((ehr) => {
              const active = selectedEhr === ehr;
              const style = ehr !== "All" ? EHR_STYLES[ehr] : null;
              return (
                <button
                  key={ehr}
                  type="button"
                  onClick={() => onSelectEhr(ehr)}
                  className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11.5px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? "bg-[#0F766E] text-white border-[#0F766E]"
                      : "bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-700 dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B] hover:bg-slate-100 dark:hover:bg-[#1E293B]"
                  }`}
                >
                  {style && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? "bg-white" : style.accent
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{ehr === "All" ? "All EHRs" : ehr}</span>
                  <span
                    className={`font-mono-tabular tabular-nums text-[10.5px] ${
                      active ? "text-teal-100" : "text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    ({ehrCounts[ehr] ?? 0})
                  </span>
                </button>
              );
            })}
          </div>

          {(selectedEhr !== "All" || selectedStatus !== "All" || searchQuery) && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              Reset filters
            </button>
          )}
        </div>

        {/* Row 2: Status Filter Pills */}
        <div
          className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-[#E2E8F0]/70 dark:border-[#1E293B]"
          role="group"
          aria-label="Filter by Claim Status"
        >
          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mr-1">
            Status:
          </span>
          {STATUS_OPTIONS.map((status) => {
            const active = selectedStatus === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => onSelectStatus(status)}
                className={`inline-flex items-center gap-1 h-6 px-2 rounded text-[11.5px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E293B] hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                <span>{status}</span>
                <span
                  className={`font-mono-tabular tabular-nums text-[10.5px] ${
                    active
                      ? "text-slate-300 dark:text-slate-600"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {statusCounts[status] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* High-Density Interactive Claims Table (44px row height, 1px hairline border) */}
      <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl overflow-hidden">
        {filteredClaims.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-[14px] font-medium text-slate-900 dark:text-slate-100">
              No claims match the active filters
            </p>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-1">
              Clear your search query or reset EHR and status filters to view all active claims.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-[12.5px] font-medium hover:bg-[#0D655E] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1090px]">
              <thead>
                <tr className="h-[34px] border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC]/80 dark:bg-[#0B0F19]/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
                  <th className="w-10 pl-3.5 pr-1 align-middle">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={
                        allVisibleSelected
                          ? "true"
                          : someVisibleSelected
                          ? "mixed"
                          : "false"
                      }
                      aria-label="Select all visible claims"
                      onClick={toggleSelectAllVisible}
                      className={`h-4 w-4 rounded flex items-center justify-center border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                        allVisibleSelected || someVisibleSelected
                          ? "bg-[#0F766E] border-[#0F766E] text-white"
                          : "bg-white dark:bg-[#0B0F19] border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500"
                      }`}
                    >
                      {allVisibleSelected && <Check className="h-3 w-3 stroke-[2.75]" />}
                      {someVisibleSelected && <Minus className="h-3 w-3 stroke-[2.75]" />}
                    </button>
                  </th>
                  <th className="px-2.5">Claim ID &amp; EHR</th>
                  <th className="px-2.5">Provider / Clinic</th>
                  <th className="px-2.5">Payer / Patient</th>
                  <th className="px-2.5">CPT / ICD-10 Codes</th>
                  <th className="px-2.5 text-right">Amount ($)</th>
                  <th className="px-2.5">48h SLA Timer</th>
                  <th className="px-2.5">Status</th>
                  <th className="pl-2.5 pr-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]/80 dark:divide-[#1E293B] text-[12.5px]">
                {filteredClaims.map((claim) => {
                  const isInspected = selectedClaimId === claim.id;
                  const isHighlighted = highlightedId === claim.id;
                  const isChecked = checkedSet.has(claim.id);
                  const isCleared = claim.status === "Ready for Clearinghouse";
                  const isUnder4Hours =
                    !isCleared && claim.slaSecondsRemaining < 4 * 3600;
                  const isUnder3Hours =
                    !isCleared && claim.slaSecondsRemaining < 3 * 3600;
                  const isCriticalSla =
                    !isCleared && claim.slaSecondsRemaining < 6 * 3600;
                  const isWarningSla =
                    !isCleared &&
                    claim.slaSecondsRemaining >= 6 * 3600 &&
                    claim.slaSecondsRemaining < 18 * 3600;

                  const leftUrgencyBorder = isUnder3Hours
                    ? "border-l-2 border-l-[#EF4444]"
                    : isUnder4Hours
                    ? "border-l-2 border-l-[#F59E0B]"
                    : "border-l-2 border-l-transparent";

                  return (
                    <tr
                      key={claim.id}
                      ref={(el) => {
                        rowRefs.current[claim.id] = el;
                      }}
                      onClick={() => {
                        setHighlightedId(claim.id);
                        onInspectClaim(claim);
                      }}
                      className={`h-[44px] group cursor-pointer transition-colors duration-150 ${
                        isHighlighted
                          ? "bg-[#0F766E]/[0.06] dark:bg-teal-500/10 ring-1 ring-inset ring-[#0F766E]/50"
                          : isInspected || isChecked
                          ? "bg-[#0F766E]/[0.04] dark:bg-teal-500/8"
                          : claim.isNewIncoming
                          ? "bg-indigo-50/40 dark:bg-indigo-500/10 hover:bg-indigo-50/70 dark:hover:bg-indigo-500/15"
                          : "hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/45"
                      }`}
                    >
                      {/* Row Selection Checkbox + 2px Coral/Amber Urgency Left Accent (<4h SLA) */}
                      <td
                        className={`w-10 pl-3 pr-1 align-middle ${leftUrgencyBorder}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isChecked}
                          aria-label={`Select claim ${claim.id}`}
                          onClick={() => toggleRowSelection(claim.id)}
                          className={`h-4 w-4 rounded flex items-center justify-center border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                            isChecked
                              ? "bg-[#0F766E] border-[#0F766E] text-white"
                              : "bg-white dark:bg-[#0B0F19] border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500"
                          }`}
                        >
                          {isChecked && <Check className="h-3 w-3 stroke-[2.75]" />}
                        </button>
                      </td>

                      {/* Claim ID & EHR Source Badge */}
                      <td className="px-2.5 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular tabular-nums font-semibold text-[12.5px] text-slate-900 dark:text-slate-100">
                            {claim.id}
                          </span>
                          <EhrBadge source={claim.ehrSource} />
                          {claim.isNewIncoming && (
                            <span className="text-[10px] font-semibold text-[#6366F1] dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 px-1 rounded">
                              New
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Provider / Clinic */}
                      <td className="px-2.5 align-middle max-w-[225px]">
                        <div className="font-medium text-slate-900 dark:text-slate-100 text-[12.5px] leading-tight truncate">
                          {claim.clinic}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] leading-tight truncate">
                          {claim.providerName} · {claim.specialty}
                        </div>
                      </td>

                      {/* Payer & Patient */}
                      <td className="px-2.5 align-middle max-w-[160px]">
                        <div className="font-medium text-slate-800 dark:text-slate-200 text-[12.5px] leading-tight truncate">
                          {claim.payer}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] leading-tight truncate">
                          {claim.patientName}
                        </div>
                      </td>

                      {/* CPT / ICD-10 Codes (JetBrains Mono + tabular-nums, brightened #94A3B8 ICD-10) */}
                      <td className="px-2.5 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <div className="flex items-center gap-1">
                            {claim.cptCodes.map((code) => (
                              <span
                                key={code}
                                className={`font-mono-tabular tabular-nums text-[11px] font-medium px-1.5 py-0.5 rounded border leading-none ${
                                  isCleared
                                    ? "bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/25"
                                    : "bg-slate-100/90 dark:bg-[#0B0F19] text-slate-800 dark:text-slate-200 border-slate-200/80 dark:border-[#1E293B]"
                                }`}
                              >
                                {code}
                              </span>
                            ))}
                          </div>
                          <span className="font-mono-tabular tabular-nums text-[11px] text-slate-500 dark:text-[#94A3B8]">
                            {claim.icd10Codes.join(", ")}
                          </span>
                        </div>
                      </td>

                      {/* Amount ($) (JetBrains Mono + tabular-nums) */}
                      <td className="px-2.5 align-middle text-right whitespace-nowrap">
                        <span className="font-mono-tabular tabular-nums font-semibold text-[12.5px] text-slate-900 dark:text-slate-100">
                          {formatCurrency(claim.amount)}
                        </span>
                      </td>

                      {/* 48h SLA Timer (JetBrains Mono + tabular-nums) */}
                      <td className="px-2.5 align-middle whitespace-nowrap">
                        {isCleared ? (
                          <span className="inline-flex items-center gap-1 font-mono-tabular tabular-nums text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                            SLA Cleared
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-tabular tabular-nums text-[11px] font-semibold border ${
                              isCriticalSla
                                ? "bg-red-50 dark:bg-red-500/10 text-[#EF4444] dark:text-red-400 border-red-200/90 dark:border-red-500/25"
                                : isWarningSla
                                ? "bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-200/90 dark:border-amber-500/25"
                                : "bg-slate-50 dark:bg-[#0B0F19] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-[#1E293B]"
                            }`}
                          >
                            <Clock className="h-3 w-3 shrink-0" />
                            {formatSlaCountdown(claim.slaSecondsRemaining)}
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-2.5 align-middle whitespace-nowrap">
                        <ClaimStatusBadge status={claim.status} />
                      </td>

                      {/* Action */}
                      <td className="pl-2.5 pr-3.5 align-middle text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setHighlightedId(claim.id);
                            onInspectClaim(claim);
                          }}
                          className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            isCleared
                              ? "text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#1E293B] hover:bg-slate-200/70 dark:hover:bg-slate-700"
                              : "text-[#0F766E] dark:text-teal-300 bg-[#0F766E]/8 dark:bg-teal-500/15 hover:bg-[#0F766E] hover:text-white dark:hover:bg-teal-600 dark:hover:text-white"
                          }`}
                        >
                          {isCleared ? (
                            "View"
                          ) : (
                            <>
                              <Sparkles className="h-3 w-3" />
                              Inspect
                              <ArrowRight className="h-3 w-3" />
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Animated Floating Bottom Batch Action Bar */}
      <AnimatePresence>
        {selectedSummary.count > 0 && (
          <motion.div
            key="batch-action-bar"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="region"
            aria-label="Batch claim actions"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[92vw]"
          >
            <div className="flex items-center gap-3.5 rounded-xl bg-[#0F172A] dark:bg-[#111827] text-white border border-slate-700/90 dark:border-[#334155] px-4 py-2.5">
              {/* Count & Exposure */}
              <div className="flex items-center gap-2.5 whitespace-nowrap">
                <span className="inline-flex items-center justify-center h-6 min-w-6 px-1.5 rounded-md bg-[#0F766E] font-mono-tabular tabular-nums text-[12px] font-semibold text-white">
                  {selectedSummary.count}
                </span>
                <div className="text-[12.5px] font-medium text-slate-100">
                  {selectedSummary.count === 1 ? "claim selected" : "claims selected"}
                  <span className="mx-1.5 text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-tabular tabular-nums text-slate-300">
                    {formatCurrency(selectedSummary.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="h-5 w-px bg-slate-700 dark:bg-[#1E293B] shrink-0" aria-hidden="true" />

              {/* Primary Batch CTA */}
              <button
                type="button"
                onClick={handleBatchAction}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#118C83] active:bg-[#0D655E] text-white text-[12.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
              >
                <ShieldCheck className="h-4 w-4" />
                Batch Validate &amp; Sync to Clearinghouse
              </button>

              {/* Clear Selection */}
              <button
                type="button"
                onClick={() => setCheckedIds([])}
                aria-label="Clear selected claims"
                title="Clear selection (Esc)"
                className="h-7 w-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
