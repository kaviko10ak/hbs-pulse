import { DragEvent, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  GripVertical,
  ShieldCheck,
} from "lucide-react";
import {
  ComplianceProgram,
  PriorAuthCard,
  PriorAuthStage,
} from "../types/rcm";
import { EhrBadge, formatCurrency } from "./EhrBadge";

interface PriorAuthKanbanViewProps {
  cards: PriorAuthCard[];
  searchQuery: string;
  onMoveCard: (cardId: string, targetStage: PriorAuthStage) => void;
}

const STAGES: PriorAuthStage[] = [
  "Clinical Review",
  "Payer Submission",
  "Peer-to-Peer Ready",
  "Approved",
];

const STAGE_META: Record<
  PriorAuthStage,
  { subtitle: string; dotColor: string }
> = {
  "Clinical Review": {
    subtitle: "Chart & WISER/GFE packet prep",
    dotColor: "bg-slate-400",
  },
  "Payer Submission": {
    subtitle: "Submitted via Availity / Portal",
    dotColor: "bg-[#6366F1]",
  },
  "Peer-to-Peer Ready": {
    subtitle: "MD brief ready for payer call",
    dotColor: "bg-[#F59E0B]",
  },
  Approved: {
    subtitle: "Auth # synced to EHR order",
    dotColor: "bg-[#10B981]",
  },
};

export function PriorAuthKanbanView({
  cards,
  searchQuery,
  onMoveCard,
}: PriorAuthKanbanViewProps) {
  const [programFilter, setProgramFilter] = useState<ComplianceProgram | "All">(
    "All"
  );
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<PriorAuthStage | null>(
    null
  );

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cards.filter((card) => {
      if (programFilter !== "All" && card.program !== programFilter) {
        return false;
      }
      if (!q) return true;
      return [
        card.id,
        card.patientName,
        card.clinic,
        card.payer,
        card.procedureName,
        card.cptCode,
        card.program,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [cards, programFilter, searchQuery]);

  const metrics = useMemo(() => {
    const activeCount = cards.filter((c) => c.stage !== "Approved").length;
    const approvedCount = cards.filter((c) => c.stage === "Approved").length;
    const totalPipeline = cards
      .filter((c) => c.stage !== "Approved")
      .reduce((acc, c) => acc + c.estimatedValue, 0);
    const urgentCount = cards.filter(
      (c) => c.stage !== "Approved" && c.turnaroundHoursLeft < 6
    ).length;
    return { activeCount, approvedCount, totalPipeline, urgentCount };
  }, [cards]);

  function handleDragStart(e: DragEvent<HTMLDivElement>, cardId: string) {
    setDraggedCardId(cardId);
    e.dataTransfer.setData("text/plain", cardId);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>, stage: PriorAuthStage) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverStage !== stage) {
      setDragOverStage(stage);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>, targetStage: PriorAuthStage) {
    e.preventDefault();
    const cardId = e.dataTransfer.getData("text/plain") || draggedCardId;
    setDraggedCardId(null);
    setDragOverStage(null);
    if (cardId) {
      onMoveCard(cardId, targetStage);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header & Program Filter */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Prior Authorization &amp; Compliance Tracker (WISER / NSA)
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
            Manage high-cost specialty prior authorizations and No Surprises Act Good Faith Estimates within 24-hour turnaround SLAs.
          </p>
        </div>

        {/* Segmented Program Filter */}
        <div
          className="inline-flex items-center max-w-full overflow-x-auto p-1 rounded-lg bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B]"
          role="group"
          aria-label="Filter compliance program"
        >
          {(["All", "WISER", "NSA GFE"] as const).map((prog) => {
            const active = programFilter === prog;
            return (
              <button
                key={prog}
                type="button"
                onClick={() => setProgramFilter(prog)}
                className={`h-7 px-2.5 sm:px-3 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                  active
                    ? "bg-[#0F766E] text-white"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {prog === "All"
                  ? "All Programs"
                  : prog === "WISER"
                  ? "WISER High-Cost"
                  : "NSA Good Faith Est."}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
              In-Progress Auth Cases
            </div>
            <div className="font-mono-tabular tabular-nums text-[22px] font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
              {metrics.activeCount}
            </div>
          </div>
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-md font-mono-tabular tabular-nums border ${
              metrics.urgentCount > 0
                ? "text-[#EF4444] dark:text-red-300 bg-red-50 dark:bg-red-500/10 border-red-200/80 dark:border-red-500/25"
                : "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/25"
            }`}
          >
            {metrics.urgentCount} Urgent &lt;6h
          </span>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
              Pending Case Value
            </div>
            <div className="font-mono-tabular tabular-nums text-[22px] font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
              {formatCurrency(metrics.totalPipeline, false)}
            </div>
          </div>
          <span className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/25 px-2 py-0.5 rounded-md">
            WISER + NSA
          </span>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
              &lt;24h Turnaround SLA
            </div>
            <div className="font-mono-tabular tabular-nums text-[22px] font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
              99.2%
            </div>
          </div>
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-2 py-0.5 rounded-md">
            On Target
          </span>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
              Approved &amp; Synced
            </div>
            <div className="font-mono-tabular tabular-nums text-[22px] font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
              {metrics.approvedCount}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
            NSA Compliant
          </span>
        </div>
      </div>

      {/* 4-Column Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
        {STAGES.map((stage, stageIndex) => {
          const columnCards = filteredCards.filter((c) => c.stage === stage);
          const isDropTarget = dragOverStage === stage;
          const stageValue = columnCards.reduce(
            (sum, c) => sum + c.estimatedValue,
            0
          );

          return (
            <div
              key={stage}
              onDragOver={(e) => handleDragOver(e, stage)}
              onDragLeave={() => {
                if (dragOverStage === stage) setDragOverStage(null);
              }}
              onDrop={(e) => handleDrop(e, stage)}
              className={`rounded-xl border transition-colors duration-150 flex flex-col min-h-[460px] ${
                isDropTarget
                  ? "bg-[#0F766E]/[0.04] dark:bg-teal-500/10 border-[#0F766E] border-dashed"
                  : "bg-[#F1F5F9]/60 dark:bg-[#0E1422] border-[#E2E8F0] dark:border-[#1E293B]"
              }`}
            >
              {/* Column Header */}
              <div className="p-3 border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] rounded-t-xl">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${STAGE_META[stage].dotColor}`}
                      aria-hidden="true"
                    />
                    <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {stage}
                    </h2>
                  </div>
                  <span className="font-mono-tabular tabular-nums text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#1E293B] px-1.5 py-0.5 rounded">
                    {columnCards.length}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">{STAGE_META[stage].subtitle}</span>
                  <span className="font-mono-tabular tabular-nums font-medium text-slate-700 dark:text-slate-300 shrink-0 ml-2">
                    {formatCurrency(stageValue, false)}
                  </span>
                </div>
              </div>

              {/* Cards Stack */}
              <div className="p-2.5 space-y-2.5 flex-1">
                {columnCards.length === 0 ? (
                  <div className="h-32 rounded-lg border border-dashed border-slate-300/80 dark:border-[#1E293B] flex items-center justify-center text-[12px] text-slate-400 dark:text-slate-500 text-center px-4">
                    Drag a case here or advance from an adjacent stage
                  </div>
                ) : (
                  columnCards.map((card) => {
                    const isApproved = stage === "Approved";
                    const prevStage = stageIndex > 0 ? STAGES[stageIndex - 1] : null;
                    const nextStage =
                      stageIndex < STAGES.length - 1
                        ? STAGES[stageIndex + 1]
                        : null;

                    return (
                      <div
                        key={card.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, card.id)}
                        onDragEnd={() => {
                          setDraggedCardId(null);
                          setDragOverStage(null);
                        }}
                        className={`bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg p-3 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-slate-300 dark:hover:border-slate-700 transition-all ${
                          draggedCardId === card.id ? "opacity-50" : "opacity-100"
                        }`}
                      >
                        {/* Top line: Case ID + Program + Drag handle */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
                            <span className="font-mono-tabular tabular-nums text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                              {card.id}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap ${
                                card.program === "WISER"
                                  ? "bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-500/30"
                                  : "bg-teal-50 dark:bg-teal-500/15 text-[#0F766E] dark:text-teal-300 border-teal-200/80 dark:border-teal-500/30"
                              }`}
                            >
                              {card.program}
                            </span>
                          </div>
                          <EhrBadge source={card.ehrSource} />
                        </div>

                        {/* Procedure Name & CPT */}
                        <div>
                          <div className="text-[12.5px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {card.procedureName}
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11.5px]">
                            <span className="font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#0B0F19] border border-transparent dark:border-[#1E293B] px-1.5 py-0.5 rounded">
                              CPT {card.cptCode}
                            </span>
                            <span className="font-mono-tabular tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                              {formatCurrency(card.estimatedValue, false)}
                            </span>
                          </div>
                        </div>

                        {/* Patient, Clinic & Payer */}
                        <div className="text-[11.5px] text-slate-600 dark:text-slate-400 space-y-0.5">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {card.patientName} · {card.payer}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400">
                            {card.clinic}
                          </div>
                        </div>

                        {/* Clinical Note */}
                        <p className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                          {card.clinicalNote}
                        </p>

                        {/* <24h Turnaround Badge & Move Controls */}
                        <div className="pt-2 border-t border-[#E2E8F0]/80 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                          {isApproved ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                              {card.turnaroundLabel}
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono-tabular tabular-nums text-[11px] font-semibold border whitespace-nowrap ${
                                card.turnaroundHoursLeft < 6
                                  ? "bg-red-50 dark:bg-red-500/10 text-[#EF4444] dark:text-red-400 border-red-200/80 dark:border-red-500/25"
                                  : "bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/25"
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {card.turnaroundLabel}
                            </span>
                          )}

                          <div className="flex items-center gap-1 shrink-0">
                            {prevStage && (
                              <button
                                type="button"
                                onClick={() => onMoveCard(card.id, prevStage)}
                                title={`Move back to ${prevStage}`}
                                aria-label={`Move ${card.id} back to ${prevStage}`}
                                className="h-6 w-6 rounded border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] hover:bg-slate-200/70 dark:hover:bg-[#1E293B] text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <ArrowLeft className="h-3 w-3" />
                              </button>
                            )}
                            {nextStage && (
                              <button
                                type="button"
                                onClick={() => onMoveCard(card.id, nextStage)}
                                title={`Advance to ${nextStage}`}
                                aria-label={`Advance ${card.id} to ${nextStage}`}
                                className="inline-flex items-center gap-1 h-6 px-2 rounded bg-[#0F766E]/10 dark:bg-teal-500/15 hover:bg-[#0F766E] dark:hover:bg-teal-600 text-[#0F766E] dark:text-teal-300 hover:text-white dark:hover:text-white text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <span>{nextStage === "Approved" ? "Approve" : "Next"}</span>
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
