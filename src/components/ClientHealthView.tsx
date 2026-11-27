import { useMemo } from "react";
import { ArrowUpRight, Building2, CheckCircle2, Clock } from "lucide-react";
import { ClinicAccount } from "../types/rcm";
import { EhrBadge, formatCurrency } from "./EhrBadge";

interface ClientHealthViewProps {
  accounts: ClinicAccount[];
  searchQuery: string;
  lastSyncedLabel: string;
  onJumpToTriageByClinic: (clinicName: string) => void;
}

export function ClientHealthView({
  accounts,
  searchQuery,
  lastSyncedLabel,
  onJumpToTriageByClinic,
}: ClientHealthViewProps) {
  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((a) =>
      [a.name, a.location, a.specialty, a.ehrSource, a.accountLead]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [accounts, searchQuery]);

  const totals = useMemo(() => {
    const total0to30 = accounts.reduce((s, a) => s + a.ar0to30, 0);
    const total31to60 = accounts.reduce((s, a) => s + a.ar31to60, 0);
    const total61to90 = accounts.reduce((s, a) => s + a.ar61to90, 0);
    const total90Plus = accounts.reduce((s, a) => s + a.ar90Plus, 0);
    const grandTotalAr = total0to30 + total31to60 + total61to90 + total90Plus;
    const avgSla =
      accounts.reduce((s, a) => s + a.slaCompliancePct, 0) / accounts.length;
    const totalMonthlyClaims = accounts.reduce(
      (s, a) => s + a.monthlyClaimsVolume,
      0
    );
    const ar90Ratio = grandTotalAr > 0 ? (total90Plus / grandTotalAr) * 100 : 0;

    return {
      total0to30,
      total31to60,
      total61to90,
      total90Plus,
      grandTotalAr,
      avgSla,
      totalMonthlyClaims,
      ar90Ratio,
    };
  }, [accounts]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Client Account &amp; SLA Health
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
            Portfolio-wide 48-hour SLA compliance and Accounts Receivable (A/R) aging breakdown across managed US specialty clinics.
          </p>
        </div>
        <div className="text-[12px] text-slate-500 dark:text-slate-400 font-mono-tabular tabular-nums">
          {accounts.length} Active US Practices · {totals.totalMonthlyClaims.toLocaleString()} Claims/Mo
        </div>
      </div>

      {/* Summary KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
              Active US Clinic Accounts
            </span>
            <Building2 className="h-4 w-4 text-slate-400 dark:text-slate-500" />
          </div>
          <div className="mt-2 font-mono-tabular tabular-nums text-[24px] font-semibold text-slate-900 dark:text-slate-50 leading-none">
            {accounts.length}
          </div>
          <div className="mt-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
            Active across 4 integrated EHR feeds
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
              Portfolio 48h SLA Compliance
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-1.5 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3 text-[#10B981]" />
              Target &ge;97%
            </span>
          </div>
          <div className="mt-2 font-mono-tabular tabular-nums text-[24px] font-semibold text-slate-900 dark:text-slate-50 leading-none">
            {totals.avgSla.toFixed(1)}%
          </div>
          <div className="mt-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
            Local Shift A + B combined SLA
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
              Total Active A/R Managed
            </span>
            <span className="inline-flex items-center rounded bg-teal-50 dark:bg-teal-500/10 border border-teal-200/80 dark:border-teal-500/25 px-1.5 py-0.5 font-mono-tabular tabular-nums text-[10.5px] font-medium text-[#0F766E] dark:text-teal-300">
              34.2 Days in A/R
            </span>
          </div>
          <div className="mt-2 font-mono-tabular tabular-nums text-[24px] font-semibold text-slate-900 dark:text-slate-50 leading-none">
            {formatCurrency(totals.grandTotalAr, false)}
          </div>
          <div className="mt-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
            Across 0–30d through 90+d buckets
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
              90+ Day Aged A/R Share
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-1.5 py-0.5 font-mono-tabular tabular-nums text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300">
              <Clock className="h-3 w-3 text-[#10B981]" />
              &lt;10% MGMA Goal
            </span>
          </div>
          <div className="mt-2 font-mono-tabular tabular-nums text-[24px] font-semibold text-slate-900 dark:text-slate-50 leading-none">
            {totals.ar90Ratio.toFixed(1)}%
          </div>
          <div className="mt-1.5 font-mono-tabular tabular-nums text-[11.5px] text-slate-500 dark:text-slate-400">
            {formatCurrency(totals.total90Plus, false)} aged &gt;90 days
          </div>
        </div>
      </section>

      {/* Clinic Accounts Breakdown Table */}
      <div className="bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-4">
          <h2 className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
            US Clinic Account SLA &amp; Aging A/R Breakdown
          </h2>
          <span className="font-mono-tabular tabular-nums text-[11.5px] text-slate-500 dark:text-slate-400">
            USD · Last synced {lastSyncedLabel}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1040px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC]/80 dark:bg-[#0B0F19]/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
                <th className="py-2.5 pl-4 pr-3">Clinic Account</th>
                <th className="py-2.5 px-3">EHR System</th>
                <th className="py-2.5 px-3">48h SLA Compliance</th>
                <th className="py-2.5 px-3 text-right">0–30d A/R</th>
                <th className="py-2.5 px-3 text-right">31–60d A/R</th>
                <th className="py-2.5 px-3 text-right">61–90d A/R</th>
                <th className="py-2.5 px-3 text-right">90+d A/R</th>
                <th className="py-2.5 px-3 text-right">Total A/R</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Queue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/80 dark:divide-[#1E293B] text-[12.5px]">
              {filteredAccounts.map((clinic) => {
                const clinicTotalAr =
                  clinic.ar0to30 +
                  clinic.ar31to60 +
                  clinic.ar61to90 +
                  clinic.ar90Plus;
                const ar90Share = (clinic.ar90Plus / clinicTotalAr) * 100;
                const isSlaWarning = clinic.slaCompliancePct < 97.0;
                const ar90ColorClass =
                  ar90Share >= 10.0
                    ? "text-[#EF4444] dark:text-red-400"
                    : ar90Share >= 7.0
                    ? "text-amber-700 dark:text-amber-300"
                    : "text-slate-700 dark:text-slate-300";

                return (
                  <tr
                    key={clinic.id}
                    className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/45 transition-colors"
                  >
                    {/* Clinic Account */}
                    <td className="py-3 pl-4 pr-3 align-middle">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {clinic.name}
                      </div>
                      <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {clinic.specialty} · {clinic.location} · Lead: {clinic.accountLead}
                      </div>
                    </td>

                    {/* EHR System */}
                    <td className="py-3 px-3 align-middle">
                      <EhrBadge source={clinic.ehrSource} />
                      <div className="font-mono-tabular tabular-nums text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                        {clinic.monthlyClaimsVolume.toLocaleString()} / mo
                      </div>
                    </td>

                    {/* 48h SLA Compliance % */}
                    <td className="py-3 px-3 align-middle">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`font-mono-tabular tabular-nums text-[12.5px] font-semibold w-12 ${
                            isSlaWarning
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {clinic.slaCompliancePct.toFixed(1)}%
                        </span>
                        <div className="w-24 h-1.5 rounded-full bg-slate-100 dark:bg-[#1E293B] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isSlaWarning ? "bg-[#F59E0B]" : "bg-[#10B981]"
                            }`}
                            style={{ width: `${Math.min(100, clinic.slaCompliancePct)}%` }}
                          />
                        </div>
                      </div>
                      <div className="font-mono-tabular tabular-nums text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        Clean Rate: {clinic.cleanClaimPct.toFixed(1)}%
                      </div>
                    </td>

                    {/* 0-30d */}
                    <td className="py-3 px-3 align-middle text-right font-mono-tabular tabular-nums text-slate-800 dark:text-slate-200">
                      {formatCurrency(clinic.ar0to30, false)}
                    </td>

                    {/* 31-60d */}
                    <td className="py-3 px-3 align-middle text-right font-mono-tabular tabular-nums text-slate-700 dark:text-slate-300">
                      {formatCurrency(clinic.ar31to60, false)}
                    </td>

                    {/* 61-90d */}
                    <td className="py-3 px-3 align-middle text-right font-mono-tabular tabular-nums text-amber-800 dark:text-amber-300">
                      {formatCurrency(clinic.ar61to90, false)}
                    </td>

                    {/* 90+d */}
                    <td className="py-3 px-3 align-middle text-right">
                      <div
                        className={`font-mono-tabular tabular-nums font-semibold ${ar90ColorClass}`}
                      >
                        {formatCurrency(clinic.ar90Plus, false)}
                      </div>
                      <div className="font-mono-tabular tabular-nums text-[10.5px] text-slate-400 dark:text-slate-500">
                        {ar90Share.toFixed(1)}% of A/R
                      </div>
                    </td>

                    {/* Total A/R */}
                    <td className="py-3 px-3 align-middle text-right font-mono-tabular tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {formatCurrency(clinicTotalAr, false)}
                    </td>

                    {/* Action */}
                    <td className="py-3 pl-3 pr-4 align-middle text-right">
                      <button
                        type="button"
                        onClick={() => onJumpToTriageByClinic(clinic.name)}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11.5px] font-medium text-[#0F766E] dark:text-teal-300 bg-[#0F766E]/8 dark:bg-teal-500/15 hover:bg-[#0F766E] hover:text-white dark:hover:bg-teal-600 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Triage
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Portfolio Totals Footer Row */}
            <tfoot>
              <tr className="border-t border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19]/70 font-semibold text-[12.5px]">
                <td className="py-3 pl-4 pr-3 text-slate-900 dark:text-slate-100" colSpan={2}>
                  Portfolio Totals ({accounts.length} US Practices)
                </td>
                <td className="py-3 px-3 font-mono-tabular tabular-nums text-emerald-700 dark:text-emerald-400">
                  {totals.avgSla.toFixed(1)}% Avg
                </td>
                <td className="py-3 px-3 text-right font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(totals.total0to30, false)}
                </td>
                <td className="py-3 px-3 text-right font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(totals.total31to60, false)}
                </td>
                <td className="py-3 px-3 text-right font-mono-tabular tabular-nums text-amber-800 dark:text-amber-300">
                  {formatCurrency(totals.total61to90, false)}
                </td>
                <td
                  className={`py-3 px-3 text-right font-mono-tabular tabular-nums ${
                    totals.ar90Ratio >= 10.0
                      ? "text-[#EF4444] dark:text-red-400"
                      : totals.ar90Ratio >= 7.0
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-slate-900 dark:text-slate-100"
                  }`}
                >
                  {formatCurrency(totals.total90Plus, false)}
                </td>
                <td className="py-3 px-3 text-right font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(totals.grandTotalAr, false)}
                </td>
                <td className="py-3 pl-3 pr-4" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
