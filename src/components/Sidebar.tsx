import {
  Archive,
  BarChart3,
  BellRing,
  CalendarDays,
  FileSignature,
  Files,
  FolderTree,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
  Workflow,
  HardDrive,
  LockKeyhole,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/archidoc";
import type { View } from "@/lib/archidoc";

interface NavItem {
  id: View;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  view: View;
  onNavigate: (view: View) => void;
  alertCount: number;
  organizationName: string;
  city: string;
  logo: string;
  backendActive: boolean;
}

const PILOTAGE: NavItem[] = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { id: "calendar", label: "Calendrier des échéances", icon: CalendarDays },
];

const GESTION: NavItem[] = [
  { id: "documents", label: "Documents", icon: Files },
  { id: "contracts", label: "Contrats", icon: FileSignature },
  { id: "workflows", label: "Validations", icon: Workflow },
  { id: "alerts", label: "Alertes", icon: BellRing },
];

const ADMINISTRATION: NavItem[] = [
  { id: "classification", label: "Plan de classement", icon: FolderTree },
  { id: "reports", label: "Rapports", icon: BarChart3 },
  { id: "audit", label: "Journal d’audit", icon: ShieldCheck },
  { id: "users", label: "Utilisateurs & rôles", icon: Users },
];

export default function Sidebar({ open, onClose, view, onNavigate, alertCount, organizationName, city, logo, backendActive }: SidebarProps) {
  const initials = organizationName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "EN";
  const navigate = (next: View) => {
    onNavigate(next);
    onClose();
  };

  const renderItem = (item: NavItem) => {
    const active = view === item.id;
    const Icon = item.icon;
    const badge = item.id === "alerts" ? alertCount : 0;
    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => navigate(item.id)}
          aria-current={active ? "page" : undefined}
          className={cn(
            "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-all duration-200",
            active
              ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-950/40"
              : "text-slate-400 hover:bg-white/[0.055] hover:text-slate-100"
          )}
        >
          {active && <span className="absolute -left-4 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-indigo-300" aria-hidden="true" />}
          <Icon size={18} strokeWidth={active ? 2.3 : 1.9} className={cn("shrink-0", active ? "text-white" : "text-slate-500 group-hover:text-slate-300")} />
          <span className="truncate">{item.label}</span>
          {badge > 0 && (
            <span className={cn("ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums", active ? "bg-white/20 text-white" : "bg-rose-500/15 text-rose-300")}>
              {badge}
            </span>
          )}
        </button>
      </li>
    );
  };

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[270px] flex-col border-r border-white/[0.06] bg-[#0c1425] text-slate-300 transition-transform duration-300 ease-out dark:bg-[#080d17]",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
        aria-label="Navigation principale"
      >
        <div className="flex items-center gap-3 px-5 pb-5 pt-5">
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 shadow-lg shadow-indigo-950/60">
            <Archive size={22} className="text-white" strokeWidth={2.2} />
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0c1425] bg-emerald-400" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-[18px] font-bold leading-tight tracking-tight text-white">ArchiDoc</p>
            <p className="text-[10.5px] font-medium tracking-wide text-slate-500">GED & gestion des contrats</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-lg p-2 text-slate-500 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Fermer le menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mx-4 mb-4 flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.035] px-3 py-2.5">
          {logo ? (
            <img src={logo} alt="" className="h-8 w-8 rounded-lg bg-white object-contain p-0.5" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-[11px] font-black text-white">
              {initials}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-slate-200">{organizationName} · {city}</span>
            <span className="block text-[10px] text-slate-500">{backendActive ? "Espace connecté" : "Démonstration locale"}</span>
          </span>
          <span
            className={cn("ml-auto h-2 w-2 rounded-full", backendActive ? "bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.1)]" : "bg-slate-500")}
            title={backendActive ? "Synchronisé" : "Données locales"}
          />
        </div>

        <nav className="flex-1 overflow-y-auto px-4 pb-4">
          <p className="px-3 pb-2 text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-600">Pilotage</p>
          <ul className="space-y-1">{PILOTAGE.map(renderItem)}</ul>

          <p className="px-3 pb-2 pt-5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-600">Gestion documentaire</p>
          <ul className="space-y-1">{GESTION.map(renderItem)}</ul>

          <p className="px-3 pb-2 pt-5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-600">Administration</p>
          <ul className="space-y-1">{ADMINISTRATION.map(renderItem)}</ul>
        </nav>

        <div className="p-4 pt-2">
          <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.05] to-white/[0.02] p-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                <HardDrive size={15} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-300">{backendActive ? "Stockage privé" : "Stockage navigateur"}</p>
                <p className="truncate text-[10px] text-slate-500">{backendActive ? "Capacité non supervisée" : "Données de démonstration"}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1.5 border-t border-white/[0.06] pt-2.5 text-[9.5px] text-slate-500">
              <LockKeyhole size={11} className={backendActive ? "text-emerald-400" : "text-slate-500"} />
              <span>{backendActive ? "Bucket privé · accès RLS" : "Aucune sauvegarde serveur"}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate("settings")}
            className={cn(
              "mt-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors",
              view === "settings" ? "bg-white/[0.07] text-white" : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"
            )}
          >
            <Settings size={15} />
            Paramètres
          </button>
        </div>
      </aside>
    </>
  );
}
