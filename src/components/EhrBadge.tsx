import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
} from "lucide-react";
import { ClaimStatus, EhrSource } from "../types/rcm";

export const EHR_STYLES: Record<
  EhrSource,
  { bg: string; text: string; border: string; accent: string; code: string }
> = {
  Epic: {
    bg: "bg-rose-50/80 dark:bg-rose-500/10",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-200/80 dark:border-rose-500/25",
    accent: "bg-rose-600 dark:bg-rose-400",
    code: "EP",
  },
  athenahealth: {
    bg: "bg-teal-50/80 dark:bg-teal-500/10",
    text: "text-teal-700 dark:text-teal-300",
    border: "border-teal-200/80 dark:border-teal-500/25",
    accent: "bg-teal-600 dark:bg-teal-400",
    code: "AT",
  },
  Kareo: {
    bg: "bg-sky-50/80 dark:bg-sky-500/10",
    text: "text-sky-700 dark:text-sky-300",
    border: "border-sky-200/80 dark:border-sky-500/25",
    accent: "bg-sky-600 dark:bg-sky-400",
    code: "KR",
  },
  AdvancedMD: {
    bg: "bg-violet-50/80 dark:bg-violet-500/10",
    text: "text-violet-700 dark:text-violet-300",
    border: "border-violet-200/80 dark:border-violet-500/25",
    accent: "bg-violet-600 dark:bg-violet-400",
    code: "AM",
  },
};

export function EhrBadge({ source }: { source: EhrSource }) {
  const style = EHR_STYLES[source];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] font-medium border whitespace-nowrap shrink-0 ${style.bg} ${style.text} ${style.border}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.accent}`} aria-hidden="true" />
      {source}
    </span>
  );
}

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  switch (status) {
    case "Ready for Clearinghouse":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-2 py-0.5 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
          Ready for Clearinghouse
        </span>
      );
    case "Payer Denial":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-red-50 dark:bg-red-500/10 border border-red-200/80 dark:border-red-500/25 px-2 py-0.5 text-[11.5px] font-medium text-red-700 dark:text-red-300 whitespace-nowrap shrink-0">
          <ShieldAlert className="h-3.5 w-3.5 text-[#EF4444] shrink-0" />
          Payer Denial
        </span>
      );
    case "Pre-Submission Flag":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 px-2 py-0.5 text-[11.5px] font-medium text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0">
          <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
          Pre-Submission Flag
        </span>
      );
    case "Prior Auth Pending":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/25 px-2 py-0.5 text-[11.5px] font-medium text-indigo-700 dark:text-indigo-300 whitespace-nowrap shrink-0">
          <Clock className="h-3.5 w-3.5 text-[#6366F1] dark:text-indigo-400 shrink-0" />
          Prior Auth Pending
        </span>
      );
  }
}

export function formatCurrency(amount: number, showCents = true): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(amount);
}

export function formatSlaCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  return `${hh}h ${mm}m left`;
}
