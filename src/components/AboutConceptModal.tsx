import { useEffect } from "react";
import { Activity, Clock, Layers, ShieldCheck, X } from "lucide-react";

interface AboutConceptModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutConceptModal({ open, onClose }: AboutConceptModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-concept-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/40 dark:bg-black/65 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Container (Crisp 1px border, restrained elevation) */}
      <div className="relative z-10 w-full max-w-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-[#0F766E] flex items-center justify-center shrink-0">
              <Activity className="h-4.5 w-4.5 text-white stroke-[2.25]" />
            </div>
            <div>
              <h2
                id="about-concept-title"
                className="text-[16px] font-semibold tracking-tight text-slate-900 dark:text-slate-100"
              >
                HBS Pulse — Platform Overview
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Unified Multi-EHR RCM Command Center · Local Operations Hub
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close overview"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">
          <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <span className="font-medium text-slate-900 dark:text-slate-100">
              HBS Pulse
            </span>{" "}
            unifies claim triage, payer denial remediation, and WISER/NSA authorization
            tracking across Epic, athenahealth, Kareo, and AdvancedMD. Built for Local
            Shift A and Shift B coding desks, every queue enforces 48-hour client SLA
            windows and direct clearinghouse write-back from a single workspace.
          </p>

          {/* 3 Operational Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] p-3.5 space-y-2">
              <div className="h-7 w-7 rounded-md bg-[#0F766E]/10 dark:bg-teal-500/15 text-[#0F766E] dark:text-teal-300 flex items-center justify-center">
                <Layers className="h-4 w-4" />
              </div>
              <h3 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                Unified Multi-EHR Queue
              </h3>
              <p className="text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Normalizes EDI 837P claims across Epic, athenahealth, Kareo, and
                AdvancedMD with one-click CPT and ICD-10 clearinghouse sync.
              </p>
            </div>

            <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] p-3.5 space-y-2">
              <div className="h-7 w-7 rounded-md bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                <Clock className="h-4 w-4" />
              </div>
              <h3 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                48-Hour SLA Protection
              </h3>
              <p className="text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Live turnaround timers surface at-risk dollar exposure by shift so coding
                pods resolve high-value claims ahead of contractual deadlines.
              </p>
            </div>

            <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] p-3.5 space-y-2">
              <div className="h-7 w-7 rounded-md bg-[#6366F1]/10 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h3 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                Denial Rates Below 5%
              </h3>
              <p className="text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Automated NCCI/modifier validation and payer rejection-code analysis
                (CO-16, CO-97, CO-50) convert complex denials into clean submissions.
              </p>
            </div>
          </div>

          {/* Operational SLA Targets */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3.5 border-y border-[#E2E8F0] dark:border-[#1E293B]">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Clean Claim Target
              </div>
              <div className="font-mono-tabular tabular-nums text-[18px] font-semibold text-[#10B981] mt-0.5">
                98.4%+
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Denial Rate Ceiling
              </div>
              <div className="font-mono-tabular tabular-nums text-[18px] font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                &lt; 5.0%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Claim Turnaround
              </div>
              <div className="font-mono-tabular tabular-nums text-[18px] font-semibold text-[#0F766E] dark:text-teal-400 mt-0.5">
                48h SLA
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                WISER / NSA Auth
              </div>
              <div className="font-mono-tabular tabular-nums text-[18px] font-semibold text-[#4F46E5] dark:text-indigo-400 mt-0.5">
                &lt; 24h
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#F8FAFC] dark:bg-[#0B0F19] border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-4">
          <span className="text-[12px] text-slate-500 dark:text-slate-400">
            HIPAA-aligned EDI 837P / 835 workflow · Local Shift A &amp; B Operations
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Return to Workspace
          </button>
        </div>
      </div>
    </div>
  );
}
