import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Download,
  Eye,
  FileSignature,
  FileText,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  ContractStatusBadge,
  EmptyState,
  PageHeader,
  Select,
  downloadBlob,
  paginationWindow,
} from "@/components/ui";
import {
  CONTRACT_CATEGORIES,
  DEPARTMENTS,
  cn,
  daysUntil,
  deadlineLabel,
  deadlineTone,
  fmtDayMonth,
  fmtMoney,
  nextContractMilestone,
  parseDate,
  type Contract,
  type ContractCategory,
  type ContractStatus,
  type Department,
} from "@/lib/archidoc";
import { loadAlertRules } from "@/lib/alert-rules";

interface ContractsViewProps {
  contracts: Contract[];
  canEdit?: boolean;
  onOpenContract: (contract: Contract) => void;
  onNewContract: () => void;
  onCreateAlert: (contract: Contract) => void;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

const PAGE_SIZE = 8;
const tabs: { id: "all" | "active" | "renew" | "progress" | "closed"; label: string }[] = [
  { id: "all", label: "Tous" },
  { id: "active", label: "Actifs" },
  { id: "renew", label: "À renouveler" },
  { id: "progress", label: "En cours" },
  { id: "closed", label: "Clôturés" },
];

export default function ContractsView({ contracts, canEdit = true, onOpenContract, onNewContract, onCreateAlert, onToast }: ContractsViewProps) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<typeof tabs[number]["id"]>("all");
  const [category, setCategory] = useState<ContractCategory | "all">("all");
  const [department, setDepartment] = useState<Department | "all">("all");
  const [status, setStatus] = useState<ContractStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const counts = useMemo(() => ({
    all: contracts.length,
    active: contracts.filter((c) => c.status === "Actif").length,
    renew: contracts.filter((c) => c.status === "À renouveler").length,
    progress: contracts.filter((c) => ["Brouillon", "En validation", "En attente de signature"].includes(c.status)).length,
    closed: contracts.filter((c) => ["Expiré", "Résilié", "Archivé"].includes(c.status)).length,
  }), [contracts]);
  const alertDelays = loadAlertRules().delays;

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    return contracts.filter((contract) => {
      if (tab === "active" && contract.status !== "Actif") return false;
      if (tab === "renew" && contract.status !== "À renouveler") return false;
      if (tab === "progress" && !["Brouillon", "En validation", "En attente de signature"].includes(contract.status)) return false;
      if (tab === "closed" && !["Expiré", "Résilié", "Archivé"].includes(contract.status)) return false;
      if (category !== "all" && contract.category !== category) return false;
      if (department !== "all" && contract.department !== department) return false;
      if (status !== "all" && contract.status !== status) return false;
      if (q && ![contract.reference, contract.title, contract.party, contract.manager, contract.category, contract.status].join(" ").toLocaleLowerCase("fr").includes(q)) return false;
      return true;
    }).sort((a, b) => parseDate(a.noticeDeadline).getTime() - parseDate(b.noticeDeadline).getTime());
  }, [contracts, query, tab, category, department, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const currencyTotals = useMemo(() => {
    const totals = new Map<Contract["currency"], number>();
    contracts
      .filter((c) => ["Actif", "À renouveler"].includes(c.status))
      .forEach((c) => totals.set(c.currency, (totals.get(c.currency) ?? 0) + c.amount));
    return Array.from(totals.entries());
  }, [contracts]);
  const primaryCurrency: Contract["currency"] = currencyTotals[0]?.[0] ?? "GNF";
  const totalCommitted = currencyTotals[0]?.[1] ?? 0;
  const secondaryCurrencies = currencyTotals
    .slice(1)
    .map(([cur, amt]) => `+ ${fmtMoney(amt, cur, true)}`)
    .join(" · ");
  const urgentCount = contracts.filter((c) => c.status === "À renouveler").length;
  const overdueNotices = contracts.filter((contract) => {
    if (["Expiré", "Résilié", "Archivé", "Brouillon"].includes(contract.status)) return false;
    return daysUntil(contract.noticeDeadline) < 0;
  }).length;

  const reset = () => {
    setQuery("");
    setTab("all");
    setCategory("all");
    setDepartment("all");
    setStatus("all");
    setPage(1);
  };

  const exportContracts = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["Référence", "Objet", "Catégorie", "Tiers", "Service", "Responsable", "Montant", "Devise", "Date de fin", "Préavis (jours)", "Date limite de préavis", "Reconduction", "Statut"];
    const rows = filtered.map((c) => [c.reference, c.title, c.category, c.party, c.department, c.manager, c.amount, c.currency, c.endDate, c.noticeDays, c.noticeDeadline, c.renewal, c.status]);
    downloadBlob(`\ufeff${[header, ...rows].map((r) => r.map(esc).join(";")).join("\n")}`, `archidoc-contrats-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8");
    onToast("Registre exporté", `${filtered.length} contrats exportés au format Excel/CSV.`, "success");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Gestion des contrats"
        title="Portefeuille contractuel"
        description="Pilotez les obligations, les reconductions et les dates limites de préavis. Aucun renouvellement ne doit passer inaperçu."
        actions={
          <>
            <Button variant="secondary" onClick={exportContracts}><Download size={16} /> Exporter le registre</Button>
            {canEdit && <Button variant="primary" onClick={onNewContract}><Plus size={16} /> Nouveau contrat</Button>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "Contrats actifs", value: String(counts.active), sub: `${contracts.length} fiches dans le registre`, icon: FileSignature, tone: "emerald" },
          { label: "À renouveler", value: String(urgentCount), sub: "Décision requise", icon: RefreshCw, tone: "amber" },
          { label: "Engagements actifs", value: fmtMoney(totalCommitted, primaryCurrency, true), sub: secondaryCurrencies || "Tous services confondus", icon: CircleDollarSign, tone: "indigo" },
          { label: "Préavis dépassés", value: String(overdueNotices), sub: overdueNotices > 0 ? "Escalade en cours" : "Aucun retard", icon: ShieldAlert, tone: "rose" },
        ].map((item) => (
          <div key={item.label} className="card flex items-center gap-3 p-4">
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", item.tone === "emerald" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300", item.tone === "amber" && "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", item.tone === "indigo" && "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300", item.tone === "rose" && "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300")}>
              <item.icon size={19} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">{item.value}</p>
              <p className="truncate text-[10.5px] font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
              <p className="mt-0.5 truncate text-[9.5px] text-slate-400">{item.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {urgentCount > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50 to-orange-50/60 p-4 dark:border-amber-500/20 dark:from-amber-500/[0.08] dark:to-orange-500/[0.04] sm:flex-row sm:items-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"><AlertTriangle size={19} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-amber-900 dark:text-amber-200">{urgentCount} contrat{urgentCount > 1 ? "s" : ""} demande{urgentCount > 1 ? "nt" : ""} une décision de renouvellement</p>
            <p className="mt-0.5 text-[11px] text-amber-700/80 dark:text-amber-300/70">Rappels configurés à {alertDelays.map((days) => `J-${days}`).join(", ")} avant la date limite de préavis.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => { setTab("renew"); setPage(1); }} className="border-amber-200 bg-white/80 dark:border-amber-500/20 dark:bg-slate-800">Voir les contrats <ArrowRight size={14} /></Button>
        </div>
      )}

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 dark:border-slate-800">
          <div className="flex gap-1 overflow-x-auto px-4 pt-3 sm:px-5" role="tablist" aria-label="Filtrer les contrats par statut">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => { setTab(item.id); setPage(1); }}
                className={cn("relative flex shrink-0 items-center gap-2 px-3.5 py-3 text-xs font-semibold transition-colors", tab === item.id ? "text-brand-700 dark:text-brand-300" : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200")}
              >
                {item.label}
                <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-bold tabular-nums", tab === item.id ? "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300" : "bg-slate-100 text-slate-400 dark:bg-slate-800")}>{counts[item.id]}</span>
                {tab === item.id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-400 dark:bg-brand-400" />}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-3 p-4 pt-3 sm:p-5 sm:pt-3 lg:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                placeholder="Référence, objet, tiers, responsable…"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 text-[13px] outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-900/50 dark:text-white"
                aria-label="Rechercher un contrat"
              />
              {query && <button type="button" onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"><X size={14} /></button>}
            </div>
            <Button variant={filtersOpen ? "subtle" : "secondary"} onClick={() => setFiltersOpen((v) => !v)}><SlidersHorizontal size={15} /> Filtres avancés</Button>
          </div>
          {filtersOpen && (
            <div className="grid animate-fade-up grid-cols-1 gap-3 px-4 pb-4 sm:grid-cols-3 sm:px-5 sm:pb-5">
              <Select value={category} onChange={(e) => { setCategory(e.target.value as ContractCategory | "all"); setPage(1); }} aria-label="Catégorie">
                <option value="all">Toutes les catégories</option>
                {CONTRACT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
              <Select value={department} onChange={(e) => { setDepartment(e.target.value as Department | "all"); setPage(1); }} aria-label="Service">
                <option value="all">Tous les services</option>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
              <Select value={status} onChange={(e) => { setStatus(e.target.value as ContractStatus | "all"); setPage(1); }} aria-label="Statut">
                <option value="all">Tous les statuts</option>
                {["Brouillon", "En validation", "En attente de signature", "Actif", "À renouveler", "Expiré", "Résilié", "Archivé"].map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={FileSignature}
            title="Aucun contrat trouvé"
            description="Modifiez vos filtres ou créez une nouvelle fiche contrat."
            action={<Button variant="secondary" size="sm" onClick={reset}><RefreshCw size={14} /> Réinitialiser</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/30">
                  <th className="px-5 py-3 sm:px-6">Contrat</th>
                  <th className="px-3 py-3">Catégorie</th>
                  <th className="px-3 py-3">Responsable</th>
                  <th className="px-3 py-3">Montant</th>
                  <th className="px-3 py-3">Prochaine date clé</th>
                  <th className="px-3 py-3">Statut</th>
                  <th className="px-5 py-3 text-right sm:px-6">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pageItems.map((contract) => {
                  const milestone = nextContractMilestone(contract);
                  const nextDate = milestone.date;
                  const nextLabel = milestone.kind === "Préavis" ? "Préavis" : "Fin";
                  const tone = deadlineTone(nextDate);
                  return (
                    <tr key={contract.id} className="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                      <td className="max-w-[350px] px-5 py-4 sm:px-6">
                        <button type="button" onClick={() => onOpenContract(contract)} className="flex w-full items-center gap-3 text-left">
                          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", contract.status === "À renouveler" ? "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" : "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300")}>
                            <FileSignature size={18} />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">{contract.title}</span>
                            <span className="mt-1 flex items-center gap-2">
                              <span className="font-mono text-[9.5px] text-slate-400">{contract.reference}</span>
                              <span className="text-slate-300 dark:text-slate-600">·</span>
                              <span className="truncate text-[10px] text-slate-400">{contract.party}</span>
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="px-3 py-4"><Badge tone="slate" className="px-2 py-0.5 text-[9.5px]">{contract.category}</Badge></td>
                      <td className="px-3 py-4">
                        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{contract.manager}</p>
                        <p className="mt-0.5 max-w-[130px] truncate text-[9.5px] text-slate-400">{contract.department}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-4">
                        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{fmtMoney(contract.amount, contract.currency, true)}</p>
                        <p className="mt-0.5 text-[9.5px] text-slate-400">{contract.renewal === "Tacite" ? "Reconduction tacite" : contract.renewal === "Expresse" ? "Reconduction expresse" : "Non reconductible"}</p>
                      </td>
                      <td className="px-3 py-4">
                        <div className="flex items-center gap-2">
                          <span className={cn("h-2 w-2 shrink-0 rounded-full", tone === "danger" ? "bg-rose-500" : tone === "warning" ? "bg-amber-500" : tone === "normal" ? "bg-sky-500" : "bg-slate-300")} />
                          <div>
                            <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{nextLabel} · {fmtDayMonth(nextDate)}</p>
                            <p className={cn("mt-0.5 text-[9.5px] font-medium", tone === "danger" ? "text-rose-500" : tone === "warning" ? "text-amber-500" : "text-slate-400")}>{deadlineLabel(nextDate)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-4"><ContractStatusBadge status={contract.status} /></td>
                      <td className="px-5 py-4 text-right sm:px-6">
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" onClick={() => onOpenContract(contract)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-400/10 dark:hover:text-brand-300" aria-label="Consulter le contrat"><Eye size={15} /></button>
                          <button type="button" onClick={() => onCreateAlert(contract)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-400/10 dark:hover:text-brand-300" aria-label={`Créer une alerte pour ${contract.title}`}><CalendarClock size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row dark:border-slate-800">
            <p className="text-[11px] text-slate-400">Affichage de <span className="font-semibold text-slate-600 dark:text-slate-300">{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)}</span> sur <span className="font-semibold text-slate-600 dark:text-slate-300">{filtered.length}</span> contrats</p>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 disabled:opacity-40 dark:border-slate-700"><ChevronLeft size={15} /></button>
              {paginationWindow(currentPage, totalPages).map((p, index) => p === "gap" ? <span key={`gap-${index}`} className="px-1 text-xs text-slate-400">…</span> : <button key={p} type="button" onClick={() => setPage(p)} className={cn("h-8 min-w-8 rounded-lg px-2 text-xs font-semibold", p === currentPage ? "bg-brand-400 text-black" : "border border-slate-200 text-slate-500 dark:border-slate-700")} aria-current={p === currentPage ? "page" : undefined}>{p}</button>)}
              <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 disabled:opacity-40 dark:border-slate-700"><ChevronRight size={15} /></button>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { icon: CalendarClock, title: "Alertes multi-échéances", text: "Notifications à 90, 60, 30 et 7 jours, paramétrables par contrat et par service." },
          { icon: CheckCircle2, title: "Dates recalculées", text: "La date de fin et le préavis sont recalculés après chaque avenant, avec historique." },
          { icon: FileText, title: "Dossier contractuel complet", text: "Contrat signé, avenants, garanties, livrables et procès-verbaux réunis au même endroit." },
        ].map((item) => (
          <div key={item.title} className="flex gap-3 rounded-2xl border border-slate-200/80 bg-white/60 p-4 dark:border-slate-800 dark:bg-slate-900/20">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><item.icon size={17} /></span>
            <div><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{item.title}</p><p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">{item.text}</p></div>
          </div>
        ))}
      </div>
    </div>
  );
}
