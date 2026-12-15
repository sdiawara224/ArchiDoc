import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Download,
  FileCheck2,
  FileClock,
  FileSignature,
  Files,
  Fingerprint,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  XCircle,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import KpiCard from "@/components/KpiCard";
import ChartTooltip from "@/components/ChartTooltip";
import {
  Avatar,
  Badge,
  Button,
  ConfidentialityBadge,
  DocumentIcon,
  SectionHeading,
} from "@/components/ui";
import {
  INITIAL_CONTRACTS,
  INITIAL_DOCUMENTS,
  MONTHLY_ACTIVITY,
  cn,
  deadlineLabel,
  deadlineTone,
  daysUntil,
  nextContractMilestone,
  fmtDateLong,
  fmtDayMonth,
  fmtMoney,
  fmtNumber,
  parseDate,
  type AlertItem,
  type ArchiveDocument,
  type Contract,
  type View,
  type WorkflowRequest,
} from "@/lib/archidoc";

interface DashboardProps {
  documents: ArchiveDocument[];
  contracts: Contract[];
  alerts: AlertItem[];
  workflowRequests?: WorkflowRequest[];
  onOpenDocument: (doc: ArchiveDocument) => void;
  onOpenContract: (contract: Contract) => void;
  onNavigate: (view: View) => void;
  onOpenWorkflow?: (workflowId?: string) => void;
  onSearch: () => void;
  onNewDocument: () => void;
  onNewContract: () => void;
  onDownloadDocument: (doc: ArchiveDocument) => void;
  onMarkAlert: (id: string) => void;
  demoData: boolean;
  userName: string;
  canCreateDocument?: boolean;
  canCreateContract?: boolean;
}

const STATUS_CHART = [
  { key: "Actif" as const, name: "Actifs", color: "#10b981", demo: 68 },
  { key: "À renouveler" as const, name: "À renouveler", color: "#f59e0b", demo: 12 },
  { key: "En validation" as const, name: "En validation", color: "#38bdf8", demo: 4 },
  { key: "En attente de signature" as const, name: "En signature", color: "#8b5cf6", demo: 2 },
];

const validations = [
  { id: "wf-1", title: "Mission d’audit et de contrôle interne", ref: `JUR-CTR-${new Date().getFullYear()}-0071`, requester: "Mariama Condé", initials: "MC", color: "from-rose-500 to-pink-600", step: "Validation direction générale", amount: 145_000_000, due: "Aujourd’hui", urgent: true },
  { id: "wf-2", title: "Avenant n°3 — bail Kaloum", ref: `JUR-AVN-${new Date().getFullYear()}-0021`, requester: "Fatoumata Bah", initials: "FB", color: "from-sky-500 to-cyan-600", step: "Visa du responsable financier", amount: 1_200_000_000, due: "Demain", urgent: false },
  { id: "wf-3", title: "Procédure de versement en masse", ref: `JUR-PRO-${new Date().getFullYear()}-0015`, requester: "Salifou Diawara", initials: "SD", color: "from-brand-400 to-brand-500", step: "Validation archiviste", amount: 0, due: "Dans 3 jours", urgent: false },
];

export default function Dashboard({
  documents,
  contracts,
  alerts,
  workflowRequests,
  onOpenDocument,
  onOpenContract,
  onNavigate,
  onOpenWorkflow,
  onSearch,
  onNewDocument,
  onNewContract,
  onDownloadDocument,
  onMarkAlert,
  demoData,
  userName,
  canCreateDocument = true,
  canCreateContract = true,
}: DashboardProps) {
  const [range, setRange] = useState<"6m" | "12m">("12m");
  const [bannerVisible, setBannerVisible] = useState(true);
  const unreadAlerts = alerts.filter((a) => !a.treated);
  const criticalAlerts = unreadAlerts.filter((a) => a.priority === "Critique");
  const activityData = useMemo(() => MONTHLY_ACTIVITY.map((item, index) => {
    const current = documents.filter((doc) => {
      const date = parseDate(doc.date);
      return date.getFullYear() === new Date().getFullYear() && date.getMonth() === index;
    }).length;
    const currentValidated = documents.filter((doc) => {
      const date = parseDate(doc.date);
      return date.getFullYear() === new Date().getFullYear() && date.getMonth() === index && doc.lifecycle !== "Actif";
    }).length;
    if (!demoData) return { month: item.month, ajoutes: current, archives: currentValidated };
    const initial = INITIAL_DOCUMENTS.filter((doc) => parseDate(doc.date).getMonth() === index).length;
    const initialValidated = INITIAL_DOCUMENTS.filter((doc) => parseDate(doc.date).getMonth() === index && doc.lifecycle !== "Actif").length;
    return { month: item.month, ajoutes: Math.max(0, item.ajoutes + current - initial), archives: Math.max(0, item.archives + currentValidated - initialValidated) };
  }), [documents, demoData]);
  const chartData = range === "6m" ? activityData.slice(-6) : activityData;

  const backendValidations = useMemo(() => {
    const pendingRequests = (workflowRequests ?? []).filter((req) => req.status === "En attente");
    if (pendingRequests.length > 0) {
      return pendingRequests.slice(0, 4).map((req) => ({
        id: req.id,
        title: req.title,
        ref: req.reference,
        requester: req.requester,
        initials: req.initials,
        color: req.color,
        step: req.step,
        amount: req.amount,
        due: /^\d{4}-\d{2}-\d{2}$/.test(req.due) ? deadlineLabel(req.due) : req.due,
        urgent: req.priority !== "Normale",
      }));
    }
    return contracts
      .filter((contract) => ["En validation", "En attente de signature"].includes(contract.status))
      .map((contract) => ({
        id: contract.id,
        title: contract.title,
        ref: contract.reference,
        requester: contract.manager,
        initials: contract.manager.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
        color: contract.status === "En validation" ? "from-sky-500 to-cyan-600" : "from-brand-400 to-brand-500",
        step: contract.status === "En validation" ? "Validation en cours" : "Signature en cours",
        amount: contract.amount,
        due: deadlineLabel(contract.noticeDeadline),
        urgent: daysUntil(contract.noticeDeadline) <= 1,
      }));
  }, [contracts, workflowRequests]);
  const pendingValidations = demoData ? validations : backendValidations;
  const criticalTitles = criticalAlerts
    .map((alert) => contracts.find((contract) => contract.id === alert.contractId)?.title)
    .filter((title): title is string => Boolean(title))
    .slice(0, 3);

  const upcoming = useMemo(() => {
    return contracts
      .filter((c) => !["Expiré", "Résilié", "Archivé", "Brouillon"].includes(c.status))
      .map((contract) => {
        const milestone = nextContractMilestone(contract);
        return { contract, type: milestone.kind, dueDate: milestone.date, days: milestone.days };
      })
      .filter((milestone) => milestone.days >= 0)
      .sort((a, b) => a.days - b.days)
      .slice(0, 5);
  }, [contracts]);

  const recentDocuments = documents.slice(0, 5);
  const totalCommitted = contracts.filter((c) => c.status === "Actif" || c.status === "À renouveler").reduce((sum, c) => sum + c.amount, 0);
  const activeContracts = contracts.filter((c) => ["Actif", "À renouveler"].includes(c.status)).length;
  const initialActiveContracts = INITIAL_CONTRACTS.filter((c) => ["Actif", "À renouveler"].includes(c.status)).length;
  const deadlines30 = contracts.filter((c) => {
    if (["Expiré", "Résilié", "Archivé", "Brouillon"].includes(c.status)) return false;
    return [c.noticeDeadline, c.endDate].some((date) => {
      const days = daysUntil(date);
      return days >= 0 && days <= 30;
    });
  }).length;
  const initialDeadlines30 = INITIAL_CONTRACTS.filter((c) => {
    if (["Expiré", "Résilié", "Archivé", "Brouillon"].includes(c.status)) return false;
    return [c.noticeDeadline, c.endDate].some((date) => {
      const days = daysUntil(date);
      return days >= 0 && days <= 30;
    });
  }).length;
  const documentCount = demoData ? 12_847 + documents.length - INITIAL_DOCUMENTS.length : documents.length;
  const activeCount = demoData ? 86 + activeContracts - initialActiveContracts : activeContracts;
  const deadlineCount = demoData ? 7 + deadlines30 - initialDeadlines30 : deadlines30;
  const statusData = useMemo(() => STATUS_CHART.map((status) => {
    const current = contracts.filter((contract) => contract.status === status.key).length;
    const initial = INITIAL_CONTRACTS.filter((contract) => contract.status === status.key).length;
    return {
      name: status.name,
      color: status.color,
      value: demoData ? status.demo + current - initial : current,
    };
  }), [contracts, demoData]);
  const statusTotal = statusData.reduce((sum, status) => sum + status.value, 0);

  const kpis = [
    { label: "Documents archivés", value: documentCount, format: fmtNumber, trend: demoData ? 0.124 : null, spark: demoData ? [42, 48, 45, 58, 62, 59, 71, 78, 74, 88, 94, 104] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], icon: Files, accent: "indigo" as const },
    { label: "Contrats actifs", value: activeCount, format: fmtNumber, trend: demoData ? 0.042 : null, spark: demoData ? [68, 70, 72, 71, 75, 78, 79, 82, 81, 84, 85, 86] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], icon: FileSignature, accent: "emerald" as const },
    { label: "Engagements contractuels", value: totalCommitted, format: (n: number) => fmtMoney(n, "GNF", true), trend: demoData ? 0.081 : null, spark: demoData ? [31, 34, 33, 38, 42, 41, 46, 48, 51, 53, 57, 61] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], icon: CircleDollarSign, accent: "amber" as const },
    { label: "Échéances sous 30 jours", value: deadlineCount, format: fmtNumber, trend: demoData ? -0.125 : null, spark: demoData ? [11, 10, 12, 9, 8, 10, 9, 8, 7, 9, 8, 7] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], icon: CalendarClock, accent: "sky" as const },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold text-slate-400">
            <span className="capitalize">{fmtDateLong(new Date())}</span>
            <span className="h-1 w-1 rounded-full bg-slate-300" />
            <span className={demoData ? "text-brand-700 dark:text-brand-300" : "text-emerald-600 dark:text-emerald-400"}>{demoData ? "Démonstration locale" : "Données synchronisées"}</span>
          </div>
          <h1 className="font-display text-[1.65rem] font-bold tracking-tight text-slate-900 dark:text-white sm:text-[1.85rem]">
            Bonjour, {userName} <span className="inline-block origin-bottom-right animate-wave">👋</span>
          </h1>
          <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">Voici ce qui demande votre attention aujourd’hui.</p>
        </div>
        {(canCreateDocument || canCreateContract) && (
        <div className="flex items-center gap-2">
          {canCreateDocument && <Button variant="secondary" onClick={() => onNewDocument()}><UploadCloud size={16} /> Verser</Button>}
          {canCreateContract && <Button variant="primary" onClick={onNewContract}><Plus size={16} /> Nouveau contrat</Button>}
        </div>
        )}
      </div>

      <button
        type="button"
        onClick={onSearch}
        className="group flex w-full items-center gap-3 rounded-2xl border border-brand-100 bg-gradient-to-r from-white via-white to-brand-50/70 p-3.5 text-left shadow-sm transition-all hover:border-brand-200 hover:shadow-lg hover:shadow-brand-500/5 dark:border-brand-500/15 dark:from-[#131c2e] dark:via-[#131c2e] dark:to-brand-500/[0.07] sm:p-4"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-500 text-black shadow-lg shadow-brand-500/25">
          <Search size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Recherche plein texte dans toutes les archives</span>
          <span className="mt-0.5 block truncate text-xs text-slate-400">Référence, titre, contenu OCR, tiers, métadonnées…</span>
        </span>
        <span className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-400 shadow-sm sm:flex dark:border-slate-700 dark:bg-slate-800">
          <Sparkles size={13} className="text-brand-700 dark:text-brand-300" /> Recherche intelligente
        </span>
        <kbd className="hidden rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-slate-400 sm:block dark:border-slate-700 dark:bg-slate-800">⌘ K</kbd>
      </button>

      {bannerVisible && criticalAlerts.length > 0 && (
        <div className="relative flex animate-fade-up flex-col gap-3 overflow-hidden rounded-2xl border border-rose-200/80 bg-gradient-to-r from-rose-50 via-orange-50/70 to-amber-50/60 p-4 dark:border-rose-500/20 dark:from-rose-500/[0.09] dark:via-orange-500/[0.05] dark:to-amber-500/[0.04] sm:flex-row sm:items-center">
          <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-rose-500 to-orange-400" />
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
            <AlertTriangle size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-rose-900 dark:text-rose-200">{criticalAlerts.length} alerte{criticalAlerts.length > 1 ? "s" : ""} critique{criticalAlerts.length > 1 ? "s" : ""} nécessite{criticalAlerts.length > 1 ? "nt" : ""} une décision</p>
            <p className="mt-0.5 text-xs leading-relaxed text-rose-700/80 dark:text-rose-300/70">
              {criticalTitles.length > 0 ? criticalTitles.join(" · ") : "Des échéances contractuelles demandent votre attention."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 pr-6 sm:pr-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onMarkAlert(criticalAlerts[0].id)}
              title={`Marquer traitée : ${criticalAlerts[0].message}`}
            >
              <CheckCircle2 size={14} /> {criticalAlerts.length === 1 ? "Marquer traitée" : "Traiter la 1ʳᵉ"}
            </Button>
            <Button variant="danger" size="sm" onClick={() => onNavigate("alerts")}>Traiter maintenant <ArrowRight size={14} /></Button>
          </div>
          <button type="button" onClick={() => setBannerVisible(false)} className="absolute right-2 top-2 rounded-lg p-1.5 text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/10" aria-label="Masquer l’alerte"><XCircle size={16} /></button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, i) => (
          <KpiCard key={kpi.label} {...kpi} delay={i * 60} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="card p-5 sm:p-6 xl:col-span-2" aria-label="Activité documentaire">
          <SectionHeading
            icon={Activity}
            title="Activité documentaire"
            description="Documents versés et archives validées"
            action={
              <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/70">
                {(["6m", "12m"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRange(value)}
                    className={cn("rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors", range === value ? "bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300")}
                  >
                    {value === "6m" ? "6 mois" : "12 mois"}
                  </button>
                ))}
              </div>
            }
          />
          <div className="mt-4 flex items-center gap-4 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-400" /> Documents versés</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Archives validées</span>
            {demoData && <span className="ml-auto hidden font-semibold text-emerald-600 sm:block dark:text-emerald-400">+18,2 % ce trimestre</span>}
          </div>
          <div className="mt-2 h-[255px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 12, right: 5, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="area-added" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-brand)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--chart-brand)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="area-archived" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="rgba(148,163,184,.2)" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 11 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--chart-brand)", strokeWidth: 1, strokeDasharray: "4 4" }} />
                <Area type="monotone" dataKey="ajoutes" name="Documents versés" stroke="var(--chart-brand)" strokeWidth={2.5} fill="url(#area-added)" activeDot={{ r: 5, strokeWidth: 2 }} animationDuration={800} />
                <Area type="monotone" dataKey="archives" name="Archives validées" stroke="#10b981" strokeWidth={2} fill="url(#area-archived)" activeDot={{ r: 4, strokeWidth: 2 }} animationDuration={1000} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card flex flex-col p-5 sm:p-6" aria-label="Contrats par statut">
          <SectionHeading icon={FileSignature} title="Portefeuille contrats" description={`${fmtNumber(statusTotal)} contrats actifs et en cours`} />
          <div className="relative mt-2 h-[190px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={57} outerRadius={78} paddingAngle={3} cornerRadius={5} strokeWidth={0} animationDuration={800}>
                  {statusData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{statusTotal}</span>
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">contrats</span>
            </div>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {statusData.map((item) => (
              <div key={item.name} className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="min-w-0 flex-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{item.name}</span>
                <span className="text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">{item.value}</span>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => onNavigate("contracts")} className="mt-4 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-3.5 text-xs font-semibold text-brand-700 hover:text-brand-800 dark:border-slate-700/50 dark:text-brand-300">
            Voir tous les contrats <ArrowRight size={14} />
          </button>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="card overflow-hidden xl:col-span-2" aria-label="Prochaines échéances">
          <div className="flex items-center justify-between p-5 pb-3 sm:px-6">
            <SectionHeading icon={CalendarClock} title="Prochaines échéances" description="Préavis et fins de contrat à anticiper" />
            <button type="button" onClick={() => onNavigate("calendar")} className="hidden items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800 sm:flex dark:text-brand-300">
              Calendrier <ChevronRight size={14} />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcoming.length === 0 && (
              <p className="px-6 py-10 text-center text-xs text-slate-400">Aucune échéance future. Les contrats arrivés à terme restent consultables dans le portefeuille.</p>
            )}
            {upcoming.map(({ contract, type, dueDate }) => {
              const tone = deadlineTone(dueDate);
              return (
                <button
                  key={`${contract.id}-${type}`}
                  type="button"
                  onClick={() => onOpenContract(contract)}
                  className="group flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 sm:gap-4 sm:px-6"
                >
                  <span className={cn("flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border", tone === "danger" ? "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300" : tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300" : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300")}>
                    <span className="text-[15px] font-bold leading-none tabular-nums">{parseDate(dueDate).getDate()}</span>
                    <span className="mt-0.5 text-[8px] font-bold uppercase tracking-wide">{new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(parseDate(dueDate)).replace(".", "")}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">{contract.title}</span>
                      <Badge tone={type === "Préavis" ? "violet" : "blue"} className="hidden px-1.5 py-0.5 text-[9px] sm:inline-flex">{type}</Badge>
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 truncate text-[11px] text-slate-400">
                      <span className="truncate">{contract.party}</span>
                      <span>·</span>
                      <span className="shrink-0 font-mono text-[10px]">{contract.reference}</span>
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-right md:block">
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">{fmtMoney(contract.amount, contract.currency, true)}</span>
                    <span className={cn("mt-0.5 block text-[10px] font-semibold", tone === "danger" ? "text-rose-500" : tone === "warning" ? "text-amber-500" : "text-slate-400")}>{deadlineLabel(dueDate)}</span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
                </button>
              );
            })}
          </div>
        </section>

        <section className="card flex flex-col overflow-hidden" aria-label="Validations en attente">
          <div className="flex items-center justify-between p-5 pb-3 sm:px-6">
            <SectionHeading icon={FileClock} title="À valider" description={`${pendingValidations.length} circuit${pendingValidations.length > 1 ? "s" : ""} attend${pendingValidations.length > 1 ? "ent" : ""} votre action`} />
            <Badge tone="amber" dot>{pendingValidations.length}</Badge>
          </div>
          <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
            {pendingValidations.length === 0 && <p className="px-6 py-10 text-center text-xs text-slate-400">Aucun circuit de validation en cours.</p>}
            {pendingValidations.map((item) => (
              <div key={item.id} className="px-5 py-3.5 sm:px-6">
                <div className="flex items-start gap-3">
                  <Avatar initials={item.initials} color={item.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{item.title}</p>
                    <p className="mt-0.5 truncate text-[10.5px] text-slate-400">{item.requester} · {item.step}</p>
                  </div>
                  {item.urgent && <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" title="Urgent" />}
                </div>
                <div className="mt-2.5 flex items-center justify-between pl-10">
                  <span className="text-[10px] text-slate-400"><Clock3 size={11} className="mr-1 inline" />{item.due}</span>
                  <button type="button" onClick={() => (onOpenWorkflow ? onOpenWorkflow(item.id) : onNavigate("workflows"))} className="text-[11px] font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300">Examiner</button>
                </div>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => onNavigate("workflows")} className="border-t border-slate-100 py-3 text-center text-xs font-semibold text-brand-700 hover:bg-slate-50 dark:border-slate-700/50 dark:text-brand-300 dark:hover:bg-slate-800/50">
            Ouvrir le centre de validation
          </button>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="card overflow-hidden xl:col-span-2" aria-label="Documents récents">
          <div className="flex items-center justify-between p-5 pb-3 sm:px-6">
            <SectionHeading icon={Files} title="Documents récents" description="Derniers versements et indexations OCR" />
            <button type="button" onClick={() => onNavigate("documents")} className="flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300">
              Tout voir <ChevronRight size={14} />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] border-collapse text-left">
              <thead>
                <tr className="border-y border-slate-100 bg-slate-50/60 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/30">
                  <th className="px-6 py-2.5 font-semibold">Document</th>
                  <th className="px-3 py-2.5 font-semibold">Service</th>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Confidentialité</th>
                  <th className="px-6 py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentDocuments.map((doc) => (
                  <tr key={doc.id} className="group transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-6 py-3">
                      <button type="button" onClick={() => onOpenDocument(doc)} className="flex max-w-[330px] items-center gap-3 text-left">
                        <DocumentIcon type={doc.type} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-slate-700 group-hover:text-brand-700 dark:text-slate-200 dark:group-hover:text-brand-300">{doc.title}</span>
                          <span className="mt-0.5 block font-mono text-[9.5px] text-slate-400">{doc.reference}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-[11px] text-slate-500 dark:text-slate-400">{doc.department}</td>
                    <td className="px-3 py-3 text-[11px] text-slate-500 dark:text-slate-400">{fmtDayMonth(doc.date)}</td>
                    <td className="px-3 py-3"><ConfidentialityBadge level={doc.confidentiality} compact /></td>
                    <td className="px-6 py-3 text-right">
                      <button type="button" onClick={() => onDownloadDocument(doc)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-400/10 dark:hover:text-brand-300" aria-label={`Télécharger ${doc.title}`}>
                        <Download size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-5">
          <section className="card relative overflow-hidden p-5 sm:p-6" aria-label="Conformité">
            <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-emerald-500/[0.06] blur-2xl" />
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                <ShieldCheck size={22} />
              </span>
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Conformité & intégrité</h3>
                <p className="mt-0.5 text-[11px] text-slate-400">Indicateurs techniques à superviser</p>
              </div>
              <Badge tone={demoData ? "slate" : "amber"} className="ml-auto">{demoData ? "Démonstration" : "À superviser"}
              </Badge>
            </div>
            <div className="mt-5 space-y-3">
              {[
                { icon: Fingerprint, label: "Empreintes SHA-256", value: "À l’import", ok: true },
                { icon: FileCheck2, label: "Documents indexés", value: fmtNumber(documentCount), ok: true },
                { icon: BadgeCheck, label: "Journal d’audit", value: "Activé", ok: true },
                { icon: ShieldCheck, label: "Restauration externalisée", value: "Non testée", ok: false },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2.5">
                  <item.icon size={14} className={cn("shrink-0", item.ok ? "text-emerald-500" : "text-amber-500")} />
                  <span className="flex-1 text-[11.5px] text-slate-500 dark:text-slate-400">{item.label}</span>
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{item.value}</span>
                  {item.ok ? <CheckCircle2 size={13} className="text-emerald-500" /> : <AlertTriangle size={13} className="text-amber-500" />}
                </div>
              ))}
            </div>
            <button type="button" onClick={() => onNavigate("audit")} className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-50 py-2.5 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-brand-400/10 dark:hover:text-brand-300">
              Consulter le journal d’audit <ArrowUpRight size={13} />
            </button>
          </section>

          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-400 via-brand-400 to-brand-500 p-5 text-black shadow-xl shadow-brand-600/20">
            <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full border-[22px] border-black/10" />
            <div className="absolute -bottom-10 -left-8 h-28 w-28 rounded-full bg-black/[0.05]" />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold backdrop-blur-sm"><Sparkles size={12} /> Assistant d’archivage</span>
              <h3 className="mt-3 font-display text-[15px] font-semibold">Classement assisté</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-black/70">Le moteur d’analyse IA n’est pas connecté. Le plan de classement et les règles de conservation restent disponibles.</p>
              <button type="button" onClick={() => onNavigate("classification")} className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[11px] font-bold text-brand-800 shadow-lg transition-transform hover:scale-[1.02]">
                Ouvrir le plan de classement <ArrowRight size={13} />
              </button>
            </div>
          </section>
        </div>
      </div>

      <footer className="flex flex-col items-center justify-between gap-2 pb-2 pt-3 text-[10.5px] text-slate-400 sm:flex-row">
        <span>ArchiDoc v2.4 · Archivage électronique à valeur probante</span>
        <span className="flex items-center gap-1.5">
          <span className={cn("h-1.5 w-1.5 rounded-full", demoData ? "bg-slate-400" : "bg-amber-500")} />
          {demoData ? "Démonstration locale · aucune sauvegarde serveur" : "Sauvegarde externalisée à superviser · restauration non testée"}
        </span>
      </footer>
    </div>
  );
}
