import {
  Archive,
  LayoutDashboard,
  Files,
  FolderOpen,
  ChartColumn,
  Info,
  HardDrive,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/utils/cn";

interface NavItem {
  label: string;
  icon: LucideIcon;
  badge?: string;
  active?: boolean;
}

const NAV: NavItem[] = [
  { label: "Tableau de bord", icon: LayoutDashboard, active: true },
  { label: "Documents", icon: Files, badge: "—" },
  { label: "Catégories", icon: FolderOpen },
  { label: "Rapports", icon: ChartColumn },
  { label: "Informations", icon: Info },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      {/* Backdrop mobile */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-white/8 bg-gradient-to-b from-[#0d1626] via-[#0e1930] to-[#0b1220] text-slate-300 transition-transform duration-300 ease-out dark:from-[#080d18] dark:via-[#0a111f] dark:to-[#070b14]",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
        aria-label="Navigation principale"
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 pb-6 pt-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 shadow-lg shadow-indigo-950/60">
            <Archive size={21} className="text-white" strokeWidth={2.3} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-[17px] font-bold leading-tight tracking-tight text-white">Archivage</p>
            <p className="text-[11px] font-medium text-slate-400">Gestion documentaire</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Fermer le menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-4">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Menu
          </p>
          <ul className="space-y-1.5">
            {NAV.map(({ label, icon: Icon, active }) => (
              <li key={label}>
                <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition-all duration-200",
                    active
                      ? "bg-gradient-to-r from-indigo-500/90 to-violet-600/90 text-white shadow-lg shadow-indigo-950/50"
                      : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-white/90" aria-hidden="true" />
                  )}
                  <Icon size={18} strokeWidth={active ? 2.3 : 2} className={active ? "text-white" : "text-slate-500 transition-colors group-hover:text-slate-300"} />
                  {label}
                  {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white/90" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Espace de stockage */}
        <div className="p-4">
          <div className="rounded-2xl border border-white/8 bg-white/4 p-4 backdrop-blur-sm">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <HardDrive size={15} strokeWidth={2.2} />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-200">Stockage</p>
                <p className="text-[10.5px] text-slate-500">2,4 Go sur 3,5 Go</p>
              </div>
              <span className="ml-auto text-[11px] font-bold tabular-nums text-emerald-400">68 %</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full w-[68%] rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-[width] duration-1000"
                aria-hidden="true"
              />
            </div>
          </div>
          <p className="mt-3 px-1 text-center text-[10.5px] text-slate-600">Archivage v2.4 — mis à jour aujourd'hui</p>
        </div>
      </aside>
    </>
  );
}
