import {
  Activity,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Inbox,
  X,
} from "lucide-react";
import { NavView } from "../types/rcm";

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  /** Below the md breakpoint the sidebar is an off-canvas menu. */
  mobileOpen: boolean;
  onCloseMobile: () => void;
  triageActionCount: number;
  priorAuthPendingCount: number;
  clinicCount: number;
}

export function Sidebar({
  activeView,
  onSelectView,
  collapsed: collapsedProp,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  triageActionCount,
  priorAuthPendingCount,
  clinicCount,
}: SidebarProps) {
  // The off-canvas mobile menu is always shown expanded.
  const collapsed = collapsedProp && !mobileOpen;
  const navItems: {
    id: NavView;
    label: string;
    shortLabel: string;
    icon: typeof Inbox;
    count: number;
  }[] = [
    {
      id: "triage",
      label: "Triage Queue",
      shortLabel: "Triage",
      icon: Inbox,
      count: triageActionCount,
    },
    {
      id: "prior-auth",
      label: "Prior Auth (WISER)",
      shortLabel: "Prior Auth",
      icon: ClipboardCheck,
      count: priorAuthPendingCount,
    },
    {
      id: "client-health",
      label: "Client Account Health",
      shortLabel: "Clients",
      icon: Building2,
      count: clinicCount,
    },
  ];

  return (
    <aside
      aria-label="Primary Navigation"
      className={`flex flex-col bg-[#FFFFFF] dark:bg-[#111827] border-r border-[#E2E8F0] dark:border-[#1E293B] shrink-0 select-none fixed inset-y-0 left-0 z-40 shadow-xl transition-[transform,width] duration-200 ease-out md:sticky md:top-0 md:h-screen md:z-auto md:shadow-none md:translate-x-0 ${
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      } ${collapsed ? "w-[68px]" : "w-[240px]"}`}
    >
      {/* Brand Header */}
      <div className="h-12 flex items-center justify-between px-3.5 border-b border-[#E2E8F0] dark:border-[#1E293B]">
        <button
          type="button"
          onClick={() => onSelectView("triage")}
          className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-md cursor-pointer"
          title="HBS Pulse — Unified Multi-EHR RCM Command Center"
        >
          <div className="h-7 w-7 rounded-md bg-[#0F766E] flex items-center justify-center shrink-0">
            <Activity className="h-3.5 w-3.5 text-white stroke-[2.25]" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap truncate">
                HBS Pulse
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight whitespace-nowrap truncate">
                Multi-EHR RCM
              </div>
            </div>
          )}
        </button>

        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden h-8 w-8 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden md:flex h-7 w-7 rounded-md items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Expand toggle when collapsed */}
      {collapsed && (
        <div className="flex justify-center pt-2.5">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="h-7 w-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 px-2.5 py-3 space-y-1">
        {!collapsed && (
          <div className="px-2 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Workspace
          </div>
        )}

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center rounded-lg text-[13px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                collapsed ? "justify-center p-2.5" : "justify-between px-2.5 py-2 gap-2"
              } ${
                isActive
                  ? "bg-[#0F766E]/10 dark:bg-teal-500/15 text-[#0F766E] dark:text-teal-300"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-[#1E293B]/70 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? "text-[#0F766E] dark:text-teal-400"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                />
                {!collapsed && (
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                )}
              </span>

              {!collapsed && (
                <span
                  className={`font-mono-tabular tabular-nums text-[11px] font-medium shrink-0 ${
                    isActive
                      ? "text-[#0F766E] dark:text-teal-300"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Profile Badge */}
      <div className="p-3 border-t border-[#E2E8F0] dark:border-[#1E293B]">
        {collapsed ? (
          <div
            className="mx-auto h-9 w-9 rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center text-xs font-semibold text-[#0F766E] dark:text-teal-400"
            title="Local RCM Hub • Shift A"
          >
            LH
          </div>
        ) : (
          <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F19] border border-[#E2E8F0] dark:border-[#1E293B] p-2.5">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-md bg-[#0F766E]/12 dark:bg-teal-500/15 text-[#0F766E] dark:text-teal-300 font-semibold text-xs flex items-center justify-center shrink-0">
                LH
              </div>
              <div className="min-w-0">
                <div className="text-[12px] font-semibold text-slate-900 dark:text-slate-100 leading-snug truncate">
                  Local RCM Hub
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug truncate">
                  Shift A · US East Desk
                </div>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-[#E2E8F0]/80 dark:border-[#1E293B] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Lead: Karthik S.</span>
              <span className="font-mono-tabular tabular-nums text-[#0F766E] dark:text-teal-400 font-medium">
                CPC
              </span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
