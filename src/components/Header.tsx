import { Menu, Moon, Sun, Plus } from "lucide-react";
import { cn } from "@/utils/cn";

interface HeaderProps {
  dark: boolean;
  onToggleTheme: () => void;
  onOpenMenu: () => void;
}

export default function Header({ dark, onToggleTheme, onOpenMenu }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-900/6 bg-[#f5f7fc]/85 backdrop-blur-xl dark:border-white/6 dark:bg-[#0b1120]/85">
      <div className="mx-auto flex h-[68px] w-full max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 lg:hidden dark:border-slate-700/70 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"
          aria-label="Ouvrir le menu"
        >
          <Menu size={19} />
        </button>

        <div className="min-w-0">
          <h1 className="truncate font-display text-[19px] font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
            Tableau de bord
          </h1>
          <p className="hidden truncate text-xs text-slate-400 sm:block dark:text-slate-500">
            Archivage électronique &amp; gestion des contrats
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2.5 sm:gap-3">
          <span className="hidden items-center gap-2 rounded-full border border-emerald-200/70 bg-emerald-50/80 px-3 py-1.5 text-[11.5px] font-semibold text-emerald-700 md:inline-flex dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Synchronisé
          </span>

          {/* Interrupteur clair / sombre */}
          <button
            type="button"
            onClick={onToggleTheme}
            role="switch"
            aria-checked={dark}
            aria-label={dark ? "Activer le mode clair" : "Activer le mode sombre"}
            className={cn(
              "relative flex h-9 w-16 shrink-0 items-center rounded-full border transition-colors duration-300",
              dark
                ? "border-slate-700 bg-slate-800"
                : "border-slate-200 bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800"
            )}
          >
            <span
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-md transition-all duration-300",
                dark ? "translate-x-[31px] text-indigo-500 dark:bg-slate-100" : "translate-x-[3px] text-amber-500"
              )}
            >
              {dark ? <Moon size={14} strokeWidth={2.4} /> : <Sun size={14} strokeWidth={2.4} />}
            </span>
          </button>

          <button
            type="button"
            className="hidden items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all duration-200 hover:shadow-indigo-600/40 hover:brightness-110 active:scale-[0.97] sm:inline-flex"
          >
            <Plus size={16} strokeWidth={2.6} />
            Nouveau document
          </button>
        </div>
      </div>
    </header>
  );
}
