import { useEffect, useRef, useState } from "react";
import {
  Archive,
  BarChart3,
  BellRing,
  CalendarDays,
  ChevronRight,
  FileSignature,
  Files,
  FolderTree,
  HardDrive,
  LayoutDashboard,
  LockKeyhole,
  PanelLeftClose,
  Pin,
  Settings,
  ShieldCheck,
  Users,
  Workflow,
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
  autoHide?: boolean;
  onToggleAutoHide?: () => void;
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

export default function Sidebar({
  open,
  onClose,
  view,
  onNavigate,
  alertCount,
  organizationName,
  city,
  logo,
  backendActive,
  autoHide = false,
  onToggleAutoHide,
}: SidebarProps) {
  const [hoverOpen, setHoverOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const initials = organizationName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "EN";

  const clearTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  useEffect(() => {
    if (!autoHide) {
      clearTimer();
      setHoverOpen(false);
    }
  }, [autoHide]);

  const handleMouseEnter = () => {
    if (!autoHide) return;
    clearTimer();
    setHoverOpen(true);
  };

  const handleMouseLeave = () => {
    if (!autoHide) return;
    clearTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setHoverOpen(false);
    }, 220);
  };

  const navigate = (next: View) => {
    onNavigate(next);
    onClose();
    if (autoHide) setHoverOpen(false);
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
            "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-all duration-200",
            active
              ? "bg-gradient-to-r from-brand-400 to-brand-500 text-black shadow-lg shadow-brand-950/40"
              : "text-slate-400 hover:bg-white/[0.055] hover:text-slate-100"
          )}
        >
          {active && <span className="absolute -left-4 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-brand-300" aria-hidden="true" />}
          <Icon size={18} strokeWidth={active ? 2.3 : 1.9} className={cn("shrink-0", active ? "text-black" : "text-slate-500 group-hover:text-slate-300")} />
          <span className="truncate">{item.label}</span>
          {badge > 0 && (
            <span className={cn("ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums", active ? "bg-black/10 text-black" : "bg-rose-500/15 text-rose-300")}>
              {badge}
            </span>
          )}
        </button>
      </li>
    );
  };

  const desktopVisible = !autoHide || hoverOpen;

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

      {autoHide && !hoverOpen && !open && (
        <div
          className="fixed inset-y-0 left-0 z-40 hidden w-3.5 lg:block"
          onMouseEnter={handleMouseEnter}
        >
          <button
            type="button"
            onClick={() => setHoverOpen(true)}
            onMouseEnter={handleMouseEnter}
            aria-label="Afficher le menu latéral (masque automatique actif)"
            title="Survoler ou cliquer pour afficher le menu"
            className="group fixed left-0 top-1/2 flex h-16 w-4 -translate-y-1/2 items-center justify-center rounded-r-xl border border-l-0 border-white/10 bg-[#0c1425]/95 text-brand-400 shadow-lg transition-all hover:w-6 hover:bg-[#0c1425] dark:bg-[#080d17]"
          >
            <ChevronRight size={13} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      )}

      <aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-dvh w-[270px] flex-col overflow-hidden border-r border-white/[0.06] bg-[#0c1425] text-slate-300 transition-transform duration-300 ease-out dark:bg-[#080d17]",
          open
            ? "translate-x-0"
            : desktopVisible
              ? "-translate-x-full lg:translate-x-0"
              : "-translate-x-full",
          autoHide && hoverOpen && "lg:shadow-2xl lg:shadow-black/50"
        )}
        aria-label="Navigation principale"
      >
        <div className="relative z-10 flex shrink-0 items-center gap-3 bg-[#0c1425] px-5 pb-4 pt-5 dark:bg-[#080d17]">
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-brand-400 via-brand-400 to-brand-500 shadow-lg shadow-brand-950/60">
            <Archive size={22} className="text-black" strokeWidth={2.2} />
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0c1425] bg-emerald-400" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-[18px] font-bold leading-tight tracking-tight text-white">ArchiDoc</p>
            <p className="text-[10.5px] font-medium tracking-wide text-slate-500">GED & gestion des contrats</p>
          </div>
          {onToggleAutoHide && (
            <button
              type="button"
              onClick={onToggleAutoHide}
              aria-pressed={autoHide}
              aria-label={autoHide ? "Épingler le menu latéral" : "Activer le masque automatique du menu"}
              title={autoHide ? "Épingler le menu" : "Masque automatique"}
              className={cn(
                "ml-auto hidden h-8 w-8 items-center justify-center rounded-lg transition-colors lg:flex",
                autoHide
                  ? "bg-brand-400/15 text-brand-300 hover:bg-brand-400/25"
                  : "text-slate-500 hover:bg-white/10 hover:text-white"
              )}
            >
              {autoHide ? <Pin size={15} /> : <PanelLeftClose size={16} />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-lg p-2 text-slate-500 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Fermer le menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative z-10 mx-4 mb-3 flex shrink-0 items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.035] px-3 py-2.5">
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

        <nav className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          <p className="px-3 pb-1.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-600">Pilotage</p>
          <ul className="space-y-0.5">{PILOTAGE.map(renderItem)}</ul>

          <p className="px-3 pb-1.5 pt-4 text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-600">Gestion documentaire</p>
          <ul className="space-y-0.5">{GESTION.map(renderItem)}</ul>

          <p className="px-3 pb-1.5 pt-4 text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-600">Administration</p>
          <ul className="space-y-0.5">{ADMINISTRATION.map(renderItem)}</ul>
        </nav>

        <div className="relative z-10 shrink-0 border-t border-white/[0.06] bg-[#0c1425] p-3.5 pt-3 dark:bg-[#080d17]">
          <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.05] to-white/[0.02] p-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-400/15 text-brand-300">
                <HardDrive size={15} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-300">{backendActive ? "Stockage privé" : "Stockage navigateur"}</p>
                <p className="truncate text-[10px] text-slate-500">{backendActive ? "Capacité non supervisée" : "Données de démonstration"}</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/[0.06] pt-2 text-[9.5px] text-slate-500">
              <LockKeyhole size={11} className={backendActive ? "text-emerald-400" : "text-slate-500"} />
              <span>{backendActive ? "Bucket privé · accès RLS" : "Aucune sauvegarde serveur"}</span>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-1">
            <button
              type="button"
              onClick={() => navigate("settings")}
              className={cn(
                "flex flex-1 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors",
                view === "settings" ? "bg-white/[0.07] text-white" : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"
              )}
            >
              <Settings size={15} />
              Paramètres
            </button>
            {onToggleAutoHide && (
              <button
                type="button"
                onClick={onToggleAutoHide}
                role="switch"
                aria-checked={autoHide}
                title={autoHide ? "Désactiver le masque automatique" : "Activer le masque automatique"}
                className={cn(
                  "hidden items-center gap-1.5 rounded-xl px-2.5 py-2 text-[10.5px] font-semibold transition-colors lg:inline-flex",
                  autoHide
                    ? "bg-brand-400/15 text-brand-300 hover:bg-brand-400/25"
                    : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"
                )}
              >
                {autoHide ? <Pin size={13} /> : <PanelLeftClose size={13} />}
                <span>Masque auto</span>
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
