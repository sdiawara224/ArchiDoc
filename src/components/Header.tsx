import { useEffect, useRef, useState } from "react";
import {
  Bell,
  CheckCheck,
  ChevronDown,
  CircleHelp,
  Command,
  FileSignature,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/archidoc";
import { CURRENT_USER, type AlertItem, type Contract, type View } from "@/lib/archidoc";
import { Avatar, Badge } from "@/components/ui";
import { deadlineLabel, fmtDayMonth } from "@/lib/archidoc";

const PAGE_TITLES: Record<View, { title: string; subtitle: string }> = {
  dashboard: { title: "Tableau de bord", subtitle: "Vue d’ensemble de vos archives et contrats" },
  documents: { title: "Documents", subtitle: "Recherche, consultation et cycle de vie" },
  contracts: { title: "Contrats", subtitle: "Portefeuille contractuel et obligations" },
  calendar: { title: "Calendrier", subtitle: "Échéances et dates limites de préavis" },
  alerts: { title: "Alertes", subtitle: "Centre de traitement des échéances" },
  workflows: { title: "Validations", subtitle: "Circuits de validation et délégations" },
  classification: { title: "Plan de classement", subtitle: "Arborescence et règles de conservation" },
  reports: { title: "Rapports", subtitle: "Indicateurs et exports" },
  audit: { title: "Journal d’audit", subtitle: "Traçabilité et preuve d’intégrité" },
  users: { title: "Utilisateurs & rôles", subtitle: "Habilitations et sécurité des accès" },
  settings: { title: "Paramètres", subtitle: "Configuration de votre espace" },
};

interface HeaderProps {
  view: View;
  dark: boolean;
  onToggleTheme: () => void;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  onNewDocument: () => void;
  onNewContract: () => void;
  alerts: AlertItem[];
  contracts: Contract[];
  onMarkAllAlerts: () => void;
  onOpenContract: (contract: Contract) => void;
  onNavigate: (view: View) => void;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
  user?: { name: string; email: string; role: string; initials: string };
  onOpenProfile?: () => void;
  onSignOut?: () => void;
  backendActive?: boolean;
  sidebarAutoHide?: boolean;
  canCreateDocument?: boolean;
  canCreateContract?: boolean;
}

export default function Header({
  view,
  dark,
  onToggleTheme,
  onOpenMenu,
  onOpenSearch,
  onNewDocument,
  onNewContract,
  alerts,
  contracts,
  onMarkAllAlerts,
  onOpenContract,
  onNavigate,
  onToast,
  user,
  onOpenProfile,
  onSignOut,
  backendActive = false,
  sidebarAutoHide = false,
  canCreateDocument = true,
  canCreateContract = true,
}: HeaderProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const page = PAGE_TITLES[view];
  const unread = alerts.filter((a) => !a.treated);
  const displayUser = user ?? CURRENT_USER;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
        setNewOpen(false);
        setUserOpen(false);
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotificationsOpen(false);
        setNewOpen(false);
        setUserOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", key);
    };
  }, []);

  const openAlert = (alert: AlertItem) => {
    const contract = contracts.find((c) => c.id === alert.contractId);
    setNotificationsOpen(false);
    if (contract) onOpenContract(contract);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-900/[0.06] bg-[#f5f7fb]/90 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#0b1120]/90">
      <div ref={rootRef} className="mx-auto flex h-[68px] w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
            !sidebarAutoHide && "lg:hidden"
          )}
          aria-label="Ouvrir le menu"
        >
          <Menu size={19} />
        </button>

        <div className="min-w-0 lg:w-[260px] xl:w-[300px]">
          <h1 className="truncate font-display text-[17px] font-bold leading-tight tracking-tight text-slate-900 dark:text-white">{page.title}</h1>
          <p className="hidden truncate text-[11px] text-slate-400 md:block dark:text-slate-500">{page.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onOpenSearch}
          className="group mx-auto hidden h-10 w-full max-w-md items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white/80 px-3.5 text-left shadow-sm transition-all hover:border-brand-300 hover:shadow-md hover:shadow-brand-500/5 md:flex dark:border-slate-700/70 dark:bg-slate-800/50 dark:hover:border-brand-500/50"
          aria-label="Ouvrir la recherche globale"
        >
          <Search size={16} className="text-slate-400 transition-colors group-hover:text-brand-700" />
          <span className="flex-1 truncate text-xs text-slate-400">Rechercher un document, un contrat, un tiers…</span>
          <kbd className="flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 dark:border-slate-700 dark:bg-slate-900">
            <Command size={10} /> K
          </kbd>
        </button>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2 md:ml-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-white hover:text-brand-700 md:hidden dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Rechercher"
          >
            <Search size={19} />
          </button>

          <span className="mr-1 hidden items-center gap-1.5 rounded-full border border-emerald-200/70 bg-emerald-50/70 px-2.5 py-1.5 text-[10.5px] font-semibold text-emerald-700 xl:inline-flex dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {backendActive ? "Synchronisé" : "Mode local"}
          </span>

          <button
            type="button"
            onClick={onToggleTheme}
            role="switch"
            aria-checked={dark}
            aria-label={dark ? "Activer le mode clair" : "Activer le mode sombre"}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-slate-500 transition-colors hover:border-slate-200 hover:bg-white hover:text-brand-700 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-brand-300"
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen((v) => !v);
                setNewOpen(false);
                setUserOpen(false);
              }}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-slate-500 transition-colors hover:border-slate-200 hover:bg-white hover:text-brand-700 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-brand-300"
              aria-label={`${unread.length} alertes non traitées`}
              aria-expanded={notificationsOpen}
            >
              <Bell size={18} />
              {unread.length > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-[#f5f7fb] bg-rose-500 px-0.5 text-[8px] font-bold text-white dark:border-[#0b1120]">
                  {unread.length}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-[calc(100%+10px)] w-[min(390px,calc(100vw-2rem))] animate-dropdown-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 dark:border-slate-700 dark:bg-[#131d2e]">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-700/60">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">Notifications</p>
                    <p className="text-[11px] text-slate-400">{unread.length} alerte{unread.length > 1 ? "s" : ""} à traiter</p>
                  </div>
                  {unread.length > 0 && (
                    <button type="button" onClick={onMarkAllAlerts} className="flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300">
                      <CheckCheck size={13} /> Tout traiter
                    </button>
                  )}
                </div>
                <div className="max-h-[390px] overflow-y-auto">
                  {[...alerts].sort((a, b) => Number(a.treated) - Number(b.treated)).slice(0, 6).map((alert) => {
                    const contract = contracts.find((c) => c.id === alert.contractId);
                    return (
                      <button
                        key={alert.id}
                        type="button"
                        onClick={() => openAlert(alert)}
                        className={cn(
                          "flex w-full gap-3 border-b border-slate-50 px-4 py-3.5 text-left transition-colors last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60",
                          !alert.treated && "bg-brand-50/35 dark:bg-brand-400/[0.035]"
                        )}
                      >
                        <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", alert.priority === "Critique" ? "bg-rose-50 text-rose-500 dark:bg-rose-500/15" : alert.priority === "Haute" ? "bg-amber-50 text-amber-500 dark:bg-amber-500/15" : "bg-sky-50 text-sky-500 dark:bg-sky-500/15")}>
                          <Bell size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{contract?.title ?? "Contrat"}</span>
                            {!alert.treated && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />}
                          </span>
                          <span className="mt-0.5 line-clamp-2 block text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{alert.message}</span>
                          <span className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-400">
                            <Badge tone={alert.priority === "Critique" ? "red" : alert.priority === "Haute" ? "amber" : "blue"} className="px-1.5 py-0.5 text-[9px]">{alert.priority}</Badge>
                            {fmtDayMonth(alert.dueDate)} · {deadlineLabel(alert.dueDate)}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen(false);
                    onNavigate("alerts");
                  }}
                  className="w-full border-t border-slate-100 bg-slate-50/70 py-3 text-center text-xs font-semibold text-brand-700 hover:bg-brand-50 dark:border-slate-700/60 dark:bg-slate-900/30 dark:text-brand-300"
                >
                  Voir toutes les alertes
                </button>
              </div>
            )}
          </div>

          {(canCreateDocument || canCreateContract) && (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNewOpen((v) => !v);
                setNotificationsOpen(false);
                setUserOpen(false);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-400 to-brand-500 px-3 text-xs font-semibold text-black shadow-lg shadow-brand-600/20 transition-all hover:brightness-110 active:scale-[0.97] sm:px-3.5"
              aria-expanded={newOpen}
            >
              <Plus size={16} strokeWidth={2.5} />
              <span className="hidden sm:inline">Nouveau</span>
              <ChevronDown size={13} className="hidden opacity-80 sm:block" />
            </button>
            {newOpen && (
              <div className="absolute right-0 top-[calc(100%+10px)] w-56 animate-dropdown-in rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl shadow-slate-900/15 dark:border-slate-700 dark:bg-[#131d2e]">
                {canCreateDocument && (
                <button
                  type="button"
                  onClick={() => {
                    setNewOpen(false);
                    onNewDocument();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><Plus size={16} /></span>
                  <span><span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">Verser un document</span><span className="text-[10px] text-slate-400">Import, OCR et indexation</span></span>
                </button>
                )}
                {canCreateContract && (
                <button
                  type="button"
                  onClick={() => {
                    setNewOpen(false);
                    onNewContract();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><FileSignature size={16} /></span>
                  <span><span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">Créer un contrat</span><span className="text-[10px] text-slate-400">Fiche et circuit de validation</span></span>
                </button>
                )}
              </div>
            )}
          </div>
          )}

          <div className="relative ml-0.5">
            <button
              type="button"
              onClick={() => {
                setUserOpen((v) => !v);
                setNotificationsOpen(false);
                setNewOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl p-1 transition-colors hover:bg-white dark:hover:bg-slate-800"
              aria-expanded={userOpen}
              aria-label="Menu utilisateur"
            >
              <Avatar initials={displayUser.initials} size="md" />
              <ChevronDown size={13} className="hidden text-slate-400 lg:block" />
            </button>
            {userOpen && (
              <div className="absolute right-0 top-[calc(100%+10px)] w-64 animate-dropdown-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 dark:border-slate-700 dark:bg-[#131d2e]">
                <div className="flex items-center gap-3 border-b border-slate-100 p-4 dark:border-slate-700/60">
                  <Avatar initials={displayUser.initials} size="lg" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{displayUser.name}</p>
                    <p className="truncate text-[11px] text-slate-400">{displayUser.email}</p>
                    <p className="mt-1 text-[10px] font-semibold text-brand-700 dark:text-brand-300">{displayUser.role}</p>
                  </div>
                </div>
                <div className="p-1.5">
                  <button type="button" onClick={() => { setUserOpen(false); if (onOpenProfile) onOpenProfile(); else onToast("Profil utilisateur", backendActive ? "Votre rôle et votre service sont gérés par un administrateur." : "Profil de démonstration locale, sans authentification distante.", "info"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"><UserRound size={15} /> Mon profil</button>
                  <button type="button" onClick={() => { setUserOpen(false); onNavigate("settings"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"><Settings size={15} /> Préférences</button>
                  <button type="button" onClick={() => { setUserOpen(false); onToast("Centre d’aide", "Le guide utilisateur doit être fourni avec votre déploiement. L’API publique n’est pas encore déployée.", "info"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"><CircleHelp size={15} /> Aide & documentation</button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-700/60" />
                  <button type="button" onClick={() => { setUserOpen(false); if (onSignOut) onSignOut(); else onToast("Démonstration locale", "Aucune session distante n’est ouverte dans ce mode.", "info"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"><LogOut size={15} /> Se déconnecter</button>
                </div>
                <div className="flex items-center gap-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[10px] text-slate-400 dark:border-slate-700/60 dark:bg-slate-900/30">
                  <ShieldCheck size={12} className="text-emerald-500" /> {backendActive ? "Session Supabase · accès RLS actif" : "Démonstration locale · données navigateur"}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
