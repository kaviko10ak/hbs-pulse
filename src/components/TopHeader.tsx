import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
  X,
} from "lucide-react";
import { NavView } from "../types/rcm";

interface TopHeaderProps {
  activeView: NavView;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSimulateIncomingClaim: () => void;
  onCreatePriorAuthCase: () => void;
  onSyncEhrFeed: () => void;
  isSyncingEhr: boolean;
  onOpenAboutModal: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenMobileNav: () => void;
}

export function TopHeader({
  activeView,
  searchQuery,
  onSearchChange,
  onSimulateIncomingClaim,
  onCreatePriorAuthCase,
  onSyncEhrFeed,
  isSyncingEhr,
  onOpenAboutModal,
  isDarkMode,
  onToggleDarkMode,
  onOpenMobileNav,
}: TopHeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [clockLabel, setClockLabel] = useState<string>("");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const est = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(now);
      const ist = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(now);
      setClockLabel(`${est} EST · ${ist} IST`);
    };
    updateClock();
    const timer = window.setInterval(updateClock, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        return;
      }
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const placeholderByView: Record<NavView, string> = {
    triage: "Search by Patient, Claim ID, CPT, ICD-10, or Payer...",
    "prior-auth": "Filter WISER / NSA cases by Patient, Case ID, CPT, or Payer...",
    "client-health": "Filter US clinic accounts by Clinic, EHR, Location, or Lead...",
  };

  const primaryAction =
    activeView === "prior-auth"
      ? {
          label: "New Auth / GFE Case",
          onClick: onCreatePriorAuthCase,
          isSync: false,
        }
      : activeView === "client-health"
      ? {
          label: isSyncingEhr ? "Syncing EHR Feed..." : "Sync EHR Feed",
          onClick: onSyncEhrFeed,
          isSync: true,
        }
      : {
          label: "Ingest EDI Claim",
          onClick: onSimulateIncomingClaim,
          isSync: false,
        };

  return (
    <header className="h-12 bg-[#FFFFFF] dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-5 shrink-0">
      {/* Mobile menu button */}
      <button
        type="button"
        onClick={onOpenMobileNav}
        aria-label="Open menu"
        className="md:hidden h-8 w-8 -ml-1 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
      >
        <Menu className="h-4 w-4" />
      </button>

      {/* Search Bar */}
      <div className="relative flex-1 min-w-0 max-w-lg">
        <Search className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              if (searchQuery) {
                onSearchChange("");
              } else {
                inputRef.current?.blur();
              }
            }
          }}
          placeholder={placeholderByView[activeView]}
          aria-label="Search claims, patients, CPT codes, or payers (Cmd+K)"
          className="w-full h-8 pl-8 pr-3 sm:pr-14 rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] text-[12.5px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-[#0B0F19] focus:border-[#0F766E] dark:focus:border-teal-500 focus:ring-2 focus:ring-[#0F766E]/15 transition-all"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="hidden sm:inline-flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 h-5 px-1.5 rounded border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] font-mono-tabular text-[10px] font-medium text-slate-400 dark:text-slate-500 pointer-events-none select-none"
          >
            ⌘K
          </kbd>
        )}
      </div>

      {/* Right Zone: Live Shift Status + Night Shift Toggle + About Concept + Context-Aware Primary Action */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <div className="hidden xl:flex items-center gap-2 text-[11.5px] text-slate-600 dark:text-slate-400 whitespace-nowrap mr-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
              aria-hidden="true"
            />
            Shift A Live
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <span className="font-mono-tabular tabular-nums text-slate-500 dark:text-slate-400">
            {clockLabel || "US/IN Bridge"}
          </span>
        </div>

        {/* Night Shift (Dark Mode) Toggle Icon */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-pressed={isDarkMode}
          aria-label={
            isDarkMode
              ? "Switch to Day Mode (Light)"
              : "Switch to Night Shift (Dark Mode)"
          }
          title={
            isDarkMode
              ? "Day Mode (Light)"
              : "Night Shift (Dark Mode — US EST hours)"
          }
          className="h-8 w-8 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-slate-600 dark:text-amber-300 hover:text-slate-900 dark:hover:text-amber-200 flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        >
          {isDarkMode ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenAboutModal}
          aria-label="Platform Overview"
          title="Platform Overview"
          className="inline-flex items-center justify-center gap-1.5 h-8 w-8 lg:w-auto lg:px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 text-[12px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        >
          <BookOpen className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
          <span className="hidden lg:inline">Platform Overview</span>
        </button>

        <button
          type="button"
          onClick={primaryAction.onClick}
          disabled={primaryAction.isSync && isSyncingEhr}
          aria-label={primaryAction.label}
          title={primaryAction.label}
          className="inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:w-auto sm:px-3 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] active:bg-[#0B554F] disabled:opacity-70 text-white text-[12px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-1 dark:focus-visible:ring-offset-[#111827]"
        >
          {primaryAction.isSync ? (
            <RefreshCw
              className={`h-3.5 w-3.5 ${isSyncingEhr ? "animate-spin" : ""}`}
            />
          ) : (
            <Plus className="h-3.5 w-3.5 stroke-[2.25]" />
          )}
          <span className="hidden sm:inline">{primaryAction.label}</span>
        </button>
      </div>
    </header>
  );
}
