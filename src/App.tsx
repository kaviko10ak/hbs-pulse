import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Info, X } from "lucide-react";
import { AboutConceptModal } from "./components/AboutConceptModal";
import { ClaimInspectorDrawer } from "./components/ClaimInspectorDrawer";
import { ClientHealthView } from "./components/ClientHealthView";
import { formatCurrency } from "./components/EhrBadge";
import { PriorAuthKanbanView } from "./components/PriorAuthKanbanView";
import { Sidebar } from "./components/Sidebar";
import { TopHeader } from "./components/TopHeader";
import { TriageQueueView } from "./components/TriageQueueView";
import {
  CLINIC_ACCOUNTS,
  INITIAL_CLAIMS,
  INITIAL_PRIOR_AUTH_CARDS,
  SIMULATED_INCOMING_POOL,
} from "./data/mockData";
import {
  AiRiskInsight,
  ClaimRecord,
  ClaimStatus,
  EhrSource,
  NavView,
  PriorAuthCard,
  PriorAuthStage,
  ToastItem,
} from "./types/rcm";

export default function App() {
  const [activeView, setActiveView] = useState<NavView>("triage");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("hbs-pulse-theme") === "dark";
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add("dark");
      window.localStorage.setItem("hbs-pulse-theme", "dark");
    } else {
      root.classList.remove("dark");
      window.localStorage.setItem("hbs-pulse-theme", "light");
    }
  }, [isDarkMode]);

  // Triage Queue state
  const [claims, setClaims] = useState<ClaimRecord[]>(INITIAL_CLAIMS);
  const [selectedEhr, setSelectedEhr] = useState<EhrSource | "All">("All");
  const [selectedStatus, setSelectedStatus] = useState<ClaimStatus | "All">("All");
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);

  // Prior Auth Kanban state
  const [priorAuthCards, setPriorAuthCards] = useState<PriorAuthCard[]>(
    INITIAL_PRIOR_AUTH_CARDS
  );

  // Dynamic KPI tracking
  const [fixedCountDelta, setFixedCountDelta] = useState(0);
  const [deniedFixedDelta, setDeniedFixedDelta] = useState(0);
  const [recoveredExtraUsd, setRecoveredExtraUsd] = useState(0);

  // Client EHR Feed sync state
  const [isSyncingEhr, setIsSyncingEhr] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState("Shift A Live");

  // Simulated counters
  const simCounterRef = useRef(0);
  const nextClaimNumRef = useRef(88418);
  const nextAuthNumRef = useRef(49206);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (title: string, subtitle?: string, variant: ToastItem["variant"] = "success") => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, subtitle, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  // Live 48h SLA countdown ticker (ticks every second for realism)
  useEffect(() => {
    const interval = window.setInterval(() => {
      setClaims((prev) =>
        prev.map((claim) => {
          if (claim.status === "Ready for Clearinghouse") return claim;
          return {
            ...claim,
            slaSecondsRemaining: Math.max(0, claim.slaSecondsRemaining - 1),
          };
        })
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Computed KPI Metrics — At-Risk 48h SLA count & USD bound 100% live to active non-cleared claims
  const kpiMetrics = useMemo(() => {
    const activeAtRiskClaims = claims.filter(
      (c) => c.status !== "Ready for Clearinghouse"
    );
    const atRiskClaimsCount = activeAtRiskClaims.length;
    const atRiskAmount = activeAtRiskClaims.reduce(
      (sum, c) => sum + c.amount,
      0
    );

    const cleanClaimRate = Math.min(99.9, 98.4 + fixedCountDelta * 0.2);
    const cleanClaimDelta = cleanClaimRate - 98.0;
    const activeDenialRate = Math.max(1.2, 3.8 - deniedFixedDelta * 0.3);
    const recoveredArMtd = 142800 + recoveredExtraUsd;
    const recoveredDeltaPct = 12.4 + (recoveredExtraUsd / 142800) * 100;

    return {
      cleanClaimRate,
      cleanClaimDelta,
      activeDenialRate,
      atRiskClaimsCount,
      atRiskAmount,
      recoveredArMtd,
      recoveredDeltaPct,
    };
  }, [claims, fixedCountDelta, deniedFixedDelta, recoveredExtraUsd]);

  const selectedClaim = useMemo(
    () => claims.find((c) => c.id === selectedClaimId) ?? null,
    [claims, selectedClaimId]
  );

  const triageActionCount = useMemo(
    () => claims.filter((c) => c.status !== "Ready for Clearinghouse").length,
    [claims]
  );

  const priorAuthPendingCount = useMemo(
    () => priorAuthCards.filter((c) => c.stage !== "Approved").length,
    [priorAuthCards]
  );

  // 1-Click Fix & Sync to EHR handler
  const handleApplyFixAndSync = useCallback(
    (claimId: string, appliedInsight: AiRiskInsight) => {
      const target = claims.find((c) => c.id === claimId);
      if (!target || target.status === "Ready for Clearinghouse") {
        setSelectedClaimId(null);
        return;
      }

      const wasDenied = target.status === "Payer Denial";
      const nowIst =
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date()) + " IST";

      setClaims((prev) =>
        prev.map((c) => {
          if (c.id !== claimId) return c;
          return {
            ...c,
            cptCodes: appliedInsight.suggestedCptCodes,
            icd10Codes: appliedInsight.suggestedIcd10Codes,
            status: "Ready for Clearinghouse",
            isFixed: true,
            isNewIncoming: false,
            syncedAt: nowIst,
            aiInsight: {
              ...appliedInsight,
              denialProbability: 1,
              riskHeadline:
                "Fix Applied & Verified — Synced to EHR Clearinghouse Queue",
            },
          };
        })
      );

      setFixedCountDelta((d) => d + 1);
      if (wasDenied) setDeniedFixedDelta((d) => d + 1);
      setRecoveredExtraUsd((d) => d + target.amount);

      setSelectedClaimId(null);
      pushToast(
        `Synced ${target.id} to ${target.ehrSource} • Ready for Clearinghouse`,
        `Updated CPT ${appliedInsight.suggestedCptCodes.join(", ")} · Protected ${formatCurrency(
          target.amount
        )}`,
        "success"
      );
    },
    [claims, pushToast]
  );

  // Batch Validate & Sync to Clearinghouse handler
  const handleBatchValidateAndSync = useCallback(
    (claimIds: string[]) => {
      const idSet = new Set(claimIds);
      const actionable = claims.filter(
        (c) => idSet.has(c.id) && c.status !== "Ready for Clearinghouse"
      );

      if (actionable.length === 0) {
        pushToast(
          "Selected claims already synced",
          "All checked claims are already marked Ready for Clearinghouse.",
          "info"
        );
        return;
      }

      const nowIst =
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date()) + " IST";

      const deniedCount = actionable.filter(
        (c) => c.status === "Payer Denial"
      ).length;
      const totalProtected = actionable.reduce((sum, c) => sum + c.amount, 0);

      setClaims((prev) =>
        prev.map((c) => {
          if (!idSet.has(c.id) || c.status === "Ready for Clearinghouse") {
            return c;
          }
          return {
            ...c,
            cptCodes: c.aiInsight.suggestedCptCodes,
            icd10Codes: c.aiInsight.suggestedIcd10Codes,
            status: "Ready for Clearinghouse",
            isFixed: true,
            isNewIncoming: false,
            syncedAt: nowIst,
            aiInsight: {
              ...c.aiInsight,
              denialProbability: 1,
              riskHeadline:
                "Batch Validated & Verified — Synced to EHR Clearinghouse Queue",
            },
          };
        })
      );

      setFixedCountDelta((d) => d + actionable.length);
      if (deniedCount > 0) setDeniedFixedDelta((d) => d + deniedCount);
      setRecoveredExtraUsd((d) => d + totalProtected);

      pushToast(
        `Batch Synced ${actionable.length} ${
          actionable.length === 1 ? "Claim" : "Claims"
        } to Clearinghouse`,
        `Applied coding updates & protected ${formatCurrency(totalProtected)}`,
        "success"
      );
    },
    [claims, pushToast]
  );

  // Update AI insight after Gemini AI re-analysis inside drawer
  const handleUpdateClaimInsight = useCallback(
    (claimId: string, updatedInsight: AiRiskInsight) => {
      setClaims((prev) =>
        prev.map((c) =>
          c.id === claimId ? { ...c, aiInsight: updatedInsight } : c
        )
      );
      pushToast(
        `Denial Audit Complete for ${claimId}`,
        `Suggested CPT: ${updatedInsight.suggestedCptCodes.join(", ")} (${updatedInsight.denialProbability}% risk)`,
        "info"
      );
    },
    [pushToast]
  );

  // Simulate Incoming Claim button handler
  const handleSimulateIncomingClaim = useCallback(() => {
    const template =
      SIMULATED_INCOMING_POOL[simCounterRef.current % SIMULATED_INCOMING_POOL.length];
    simCounterRef.current += 1;
    const newId = `CLM-${nextClaimNumRef.current}`;
    nextClaimNumRef.current += 3;

    const newClaim: ClaimRecord = {
      ...template,
      id: newId,
      isNewIncoming: true,
    };

    setClaims((prev) => [newClaim, ...prev]);

    if (activeView !== "triage") {
      setActiveView("triage");
    }
    setSelectedEhr("All");
    setSelectedStatus("All");

    pushToast(
      `Ingested ${newClaim.ehrSource} Claim ${newClaim.id}`,
      `${newClaim.clinic} · ${newClaim.payer} · ${formatCurrency(newClaim.amount)} queued for review`,
      "info"
    );
  }, [activeView, pushToast]);

  // Move Prior Auth Kanban Card
  const handleMovePriorAuthCard = useCallback(
    (cardId: string, targetStage: PriorAuthStage) => {
      const card = priorAuthCards.find((c) => c.id === cardId);
      if (!card || card.stage === targetStage) return;

      setPriorAuthCards((prev) =>
        prev.map((c) =>
          c.id === cardId
            ? {
                ...c,
                stage: targetStage,
                isUrgent: targetStage === "Approved" ? false : c.isUrgent,
                turnaroundLabel:
                  targetStage === "Approved"
                    ? "Approved <24h SLA"
                    : c.turnaroundLabel,
              }
            : c
        )
      );

      pushToast(
        `${card.id} moved to ${targetStage}`,
        `${card.procedureName} (${card.program})`,
        targetStage === "Approved" ? "success" : "info"
      );
    },
    [priorAuthCards, pushToast]
  );

  // Create urgent Prior Auth / NSA GFE case in Clinical Review column
  const handleCreatePriorAuthCase = useCallback(() => {
    const newCasePool: Omit<PriorAuthCard, "id">[] = [
      {
        program: "WISER",
        patientName: "Evelyn Hartwell",
        clinic: "Apex Cardiology Partners",
        ehrSource: "Epic",
        payer: "UnitedHealthcare",
        procedureName: "Watchman FLX Left Atrial Appendage Closure",
        cptCode: "33340",
        estimatedValue: 34200,
        stage: "Clinical Review",
        turnaroundHoursLeft: 3,
        turnaroundLabel: "03h 40m Urgent <24h",
        isUrgent: true,
        assignedSpecialist: "Karthik S. (Local)",
        clinicalNote:
          "Urgent WISER pre-cert packet queued — CHA2DS2-VASc score 5 & bleeding risk summary uploaded.",
      },
      {
        program: "NSA GFE",
        patientName: "David Morales",
        clinic: "Summit Ortho Group",
        ehrSource: "Kareo",
        payer: "Self-Pay / Uninsured",
        procedureName: "Good Faith Estimate — Cervical Disc Arthroplasty",
        cptCode: "22856",
        estimatedValue: 29800,
        stage: "Clinical Review",
        turnaroundHoursLeft: 4,
        turnaroundLabel: "04h 15m Urgent <24h",
        isUrgent: true,
        assignedSpecialist: "Praveen K. (Local)",
        clinicalNote:
          "Urgent No Surprises Act Good Faith Estimate required for self-pay surgical booking <72h out.",
      },
      {
        program: "WISER",
        patientName: "Lillian Park",
        clinic: "Heartland Vascular Institute",
        ehrSource: "Epic",
        payer: "Aetna",
        procedureName: "Endovascular Abdominal Aortic Aneurysm Repair",
        cptCode: "34705",
        estimatedValue: 52600,
        stage: "Clinical Review",
        turnaroundHoursLeft: 5,
        turnaroundLabel: "05h 05m Urgent <24h",
        isUrgent: true,
        assignedSpecialist: "Anitha V. (Local)",
        clinicalNote:
          "5.8cm AAA CT angiogram report attached for expedited Aetna WISER medical necessity review.",
      },
    ];

    const idx = (nextAuthNumRef.current - 49206) % newCasePool.length;
    const template = newCasePool[idx];
    const prefix = template.program === "WISER" ? "PA" : "NSA";
    const newId = `${prefix}-${nextAuthNumRef.current}`;
    nextAuthNumRef.current += 1;

    const newCard: PriorAuthCard = {
      ...template,
      id: newId,
    };

    setPriorAuthCards((prev) => [newCard, ...prev]);
    pushToast(
      `Created Urgent Case ${newCard.id} in Clinical Review`,
      `${newCard.procedureName} (${newCard.program}) · ${newCard.turnaroundLabel}`,
      "info"
    );
  }, [pushToast]);

  // Sync EHR Feed handler on Client Account Health view
  const handleSyncEhrFeed = useCallback(() => {
    if (isSyncingEhr) return;
    setIsSyncingEhr(true);
    window.setTimeout(() => {
      const nowIst =
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date()) + " IST";
      setLastSyncedLabel(nowIst);
      setIsSyncingEhr(false);
      pushToast(
        "EHR Feeds Synced",
        `Refreshed Epic, athenahealth, Kareo & AdvancedMD A/R snapshots at ${nowIst}`,
        "success"
      );
    }, 650);
  }, [isSyncingEhr, pushToast]);

  // Jump from Client Account Health table to Triage Queue filtered by Clinic Name
  const handleJumpToTriageByClinic = useCallback(
    (clinicName: string) => {
      setSelectedEhr("All");
      setSelectedStatus("All");
      setSearchQuery(clinicName);
      setActiveView("triage");
      pushToast(
        `Filtered Triage Queue to ${clinicName}`,
        "Showing active claims for selected clinic account",
        "info"
      );
    },
    [pushToast]
  );

  const handleResetFilters = useCallback(() => {
    setSelectedEhr("All");
    setSelectedStatus("All");
    setSearchQuery("");
  }, []);

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#0F172A] dark:text-slate-100 transition-colors duration-150">
      {/* Backdrop for the off-canvas mobile menu */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 md:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Left Sidebar (off-canvas below md) */}
      <Sidebar
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          setSelectedClaimId(null);
          setMobileNavOpen(false);
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        triageActionCount={triageActionCount}
        priorAuthPendingCount={priorAuthPendingCount}
        clinicCount={CLINIC_ACCOUNTS.length}
      />

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          activeView={activeView}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSimulateIncomingClaim={handleSimulateIncomingClaim}
          onCreatePriorAuthCase={handleCreatePriorAuthCase}
          onSyncEhrFeed={handleSyncEhrFeed}
          isSyncingEhr={isSyncingEhr}
          onOpenAboutModal={() => setAboutModalOpen(true)}
          isDarkMode={isDarkMode}
          onToggleDarkMode={() => setIsDarkMode((d) => !d)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 px-3 sm:px-5 py-3.5 max-w-[1440px] w-full mx-auto min-w-0">
          {activeView === "triage" && (
            <TriageQueueView
              claims={claims}
              searchQuery={searchQuery}
              selectedEhr={selectedEhr}
              onSelectEhr={setSelectedEhr}
              selectedStatus={selectedStatus}
              onSelectStatus={setSelectedStatus}
              selectedClaimId={selectedClaimId}
              onInspectClaim={(claim) => setSelectedClaimId(claim.id)}
              onBatchValidateAndSync={handleBatchValidateAndSync}
              onResetFilters={handleResetFilters}
              isModalOpen={aboutModalOpen}
              kpiMetrics={kpiMetrics}
            />
          )}

          {activeView === "prior-auth" && (
            <PriorAuthKanbanView
              cards={priorAuthCards}
              searchQuery={searchQuery}
              onMoveCard={handleMovePriorAuthCard}
            />
          )}

          {activeView === "client-health" && (
            <ClientHealthView
              accounts={CLINIC_ACCOUNTS}
              searchQuery={searchQuery}
              lastSyncedLabel={lastSyncedLabel}
              onJumpToTriageByClinic={handleJumpToTriageByClinic}
            />
          )}
        </main>
      </div>

      {/* 480px Right Slide-Over AI Claim Inspector Drawer */}
      <ClaimInspectorDrawer
        claim={selectedClaim}
        onClose={() => setSelectedClaimId(null)}
        onApplyFixAndSync={handleApplyFixAndSync}
        onUpdateClaimInsight={handleUpdateClaimInsight}
      />

      {/* Executive Summary / Pitch Modal */}
      <AboutConceptModal
        open={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
      />

      {/* Toast Notification Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-md w-full pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto bg-[#0F172A] dark:bg-[#111827] text-white rounded-xl px-4 py-3 border border-slate-700/80 dark:border-[#1E293B] flex items-start gap-3"
            >
              {toast.variant === "success" ? (
                <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
              ) : (
                <Info className="h-4 w-4 text-[#6366F1] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-medium leading-snug">
                  {toast.title}
                </div>
                {toast.subtitle && (
                  <div className="text-[12px] text-slate-300 mt-0.5 leading-snug">
                    {toast.subtitle}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((t) => t.id !== toast.id))
                }
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
