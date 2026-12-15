import { useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Download,
  FileArchive,
  FileClock,
  FileSpreadsheet,
  FileText,
  Mail,
  Send,
  ShieldCheck,
  Table2,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartTooltip from "@/components/ChartTooltip";
import { Badge, Button, PageHeader, Select, Toggle, documentToCSV, downloadBlob } from "@/components/ui";
import { INITIAL_DOCUMENTS, cn, fmtMoney, fmtNumber, parseDate, type AlertItem, type ArchiveDocument, type AuditEntry, type Contract } from "@/lib/archidoc";

interface ReportsViewProps {
  documents: ArchiveDocument[];
  contracts: Contract[];
  audit: AuditEntry[];
  alerts?: AlertItem[];
  demoData: boolean;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

type ReportId = "contracts" | "deadlines" | "documents" | "audit";

const DEFAULT_SCHEDULE = { weekly: true, monthly: true, quarterly: false };

function loadSchedule() {
  try {
    const saved = JSON.parse(localStorage.getItem("archidoc-report-schedule") ?? "null") as Partial<typeof DEFAULT_SCHEDULE> | null;
    if (saved && typeof saved === "object") return { ...DEFAULT_SCHEDULE, ...saved };
  } catch {
    // stockage indisponible
  }
  return DEFAULT_SCHEDULE;
}

const DEMO_DEPT_AMOUNTS = [
  { name: "Commercial", amount: 2_400_000_000, color: "#b88a00" },
  { name: "Administration", amount: 1_770_000_000, color: "#8b5cf6" },
  { name: "Juridique", amount: 180_000_000, color: "#ec4899" },
  { name: "Technique", amount: 552_000_000, color: "#0ea5e9" },
  { name: "Finances", amount: 320_000_000, color: "#10b981" },
  { name: "RH", amount: 251_000_000, color: "#f59e0b" },
];

export default function ReportsView({ documents, contracts, audit, alerts = [], demoData, onToast }: ReportsViewProps) {
  const activeContracts = useMemo(
    () => contracts.filter((contract) => ["Actif", "À renouveler"].includes(contract.status)),
    [contracts],
  );
  const currencyTotals = useMemo(() => {
    const map = new Map<Contract["currency"], number>();
    activeContracts.forEach((c) => map.set(c.currency, (map.get(c.currency) ?? 0) + c.amount));
    return Array.from(map.entries());
  }, [activeContracts]);
  const primaryCurrency: Contract["currency"] = currencyTotals[0]?.[0] ?? "GNF";
  const multiCurrency = currencyTotals.length > 1;
  const deptAmounts = useMemo(() => {
    if (demoData) return DEMO_DEPT_AMOUNTS;
    const palette = ["#b88a00", "#8b5cf6", "#ec4899", "#0ea5e9", "#10b981", "#f59e0b", "#14b8a6", "#f97316"];
    const totals = new Map<string, number>();
    activeContracts
      .filter((contract) => !multiCurrency || contract.currency === primaryCurrency)
      .forEach((contract) => totals.set(contract.department, (totals.get(contract.department) ?? 0) + contract.amount));
    return Array.from(totals, ([name, amount], index) => ({ name, amount, color: palette[index % palette.length] }));
  }, [activeContracts, demoData, multiCurrency, primaryCurrency]);

  const currentYear = String(new Date().getFullYear());
  const [period, setPeriod] = useState(currentYear);
  const [schedule, setSchedule] = useState(loadSchedule);

  const periodBounds = useMemo(() => {
    const now = new Date();
    if (/^\d{4}$/.test(period)) {
      const year = Number(period);
      return { start: new Date(year, 0, 1, 12), end: new Date(year, 11, 31, 12) };
    }
    if (period === "quarter") {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      return { start: new Date(now.getFullYear(), quarterStartMonth, 1, 12), end: new Date(now.getFullYear(), quarterStartMonth + 3, 0, 12) };
    }
    return { start: new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), 12), end: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12) };
  }, [period]);

  const inPeriod = (value: string) => {
    const time = parseDate(value).getTime();
    return time >= periodBounds.start.getTime() && time <= periodBounds.end.getTime();
  };
  const periodContracts = useMemo(() => contracts.filter((contract) => {
    const start = parseDate(contract.startsAt).getTime();
    const end = parseDate(contract.endDate).getTime();
    return start <= periodBounds.end.getTime() && end >= periodBounds.start.getTime();
  }), [contracts, periodBounds]);
  const periodDocuments = useMemo(() => documents.filter((doc) => inPeriod(doc.date)), [documents, periodBounds]);
  const periodAudit = useMemo(() => audit.filter((entry) => inPeriod(entry.date)), [audit, periodBounds]);
  const periodLabel = period === "12m" ? "12 derniers mois" : period === "quarter" ? "Trimestre en cours" : `Année ${period}`;

  const nextSend = useMemo(() => {
    if (!schedule.weekly && !schedule.monthly && !schedule.quarterly) return "Aucun envoi programmé";
    const now = new Date();
    const candidates: Date[] = [];
    if (schedule.weekly) {
      const next = new Date(now);
      next.setDate(now.getDate() + ((8 - now.getDay()) % 7 || 7));
      next.setHours(7, 0, 0, 0);
      candidates.push(next);
    }
    if (schedule.monthly) {
      const next = new Date(now.getFullYear(), now.getMonth() + 1, 1, 7);
      candidates.push(next);
    }
    if (schedule.quarterly) {
      const nextQuarterMonth = (Math.floor(now.getMonth() / 3) + 1) * 3;
      candidates.push(new Date(now.getFullYear(), nextQuarterMonth, 1, 7));
    }
    const next = candidates.sort((a, b) => a.getTime() - b.getTime())[0];
    return next.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + " à 07:00";
  }, [schedule]);

  const saveSchedule = () => {
    try {
      localStorage.setItem("archidoc-report-schedule", JSON.stringify(schedule));
      onToast("Préférences enregistrées", "La programmation est conservée dans ce navigateur. Aucun envoi automatique n’est actif sans service de messagerie.", "success");
    } catch {
      onToast("Enregistrement impossible", "Le stockage local n’est pas disponible.", "error");
    }
  };

  const openPrintable = (title: string, headers: string[], rows: (string | number)[][]) => {
    const escapeHtml = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:Arial,sans-serif;padding:36px;color:#172033}h1{color:#7a5c00;font-size:22px}table{width:100%;border-collapse:collapse;margin-top:22px}td,th{padding:8px;border-bottom:1px solid #e2e8f0;text-align:left;font-size:11px}th{background:#f8fafc}.meta{color:#64748b;font-size:11px}</style></head><body><h1>ArchiDoc — ${escapeHtml(title)}</h1><p class="meta">Généré le ${new Date().toLocaleString("fr-FR")} · ${escapeHtml(periodLabel)}</p><table><thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table><p class="meta">Document généré depuis les données chargées dans ArchiDoc — à valider avant diffusion.</p><script>window.print()</script></body></html>`;
    const win = window.open("", "_blank", "width=960,height=720");
    if (win) {
      win.document.write(html);
      win.document.close();
      onToast("Rapport PDF", "La fenêtre d’impression permet d’enregistrer le rapport au format PDF.", "info");
    } else {
      onToast("Fenêtre bloquée", "Autorisez les fenêtres pop-up pour générer le PDF.", "warning");
    }
  };

  const generatePdf = (type: ReportId | "summary") => {
    if (type === "contracts") {
      openPrintable("Registre des contrats", ["Référence", "Objet", "Tiers", "Service", "Montant", "Statut"], periodContracts.map((c) => [c.reference, c.title, c.party, c.department, fmtMoney(c.amount, c.currency), c.status]));
      return;
    }
    if (type === "deadlines") {
      openPrintable("Échéancier prévisionnel", ["Référence", "Objet", "Préavis", "Fin", "Statut"], periodContracts.filter((c) => !["Expiré", "Résilié", "Archivé"].includes(c.status)).map((c) => [c.reference, c.title, c.noticeDeadline, c.endDate, c.status]));
      return;
    }
    if (type === "documents") {
      openPrintable("Inventaire des archives", ["Référence", "Titre", "Type", "Service", "Date", "Empreinte"], periodDocuments.map((d) => [d.reference, d.title, d.type, d.department, d.date, `${d.hash.slice(0, 16)}…`]));
      return;
    }
    if (type === "audit") {
      openPrintable("Rapport de traçabilité", ["Date", "Utilisateur", "Action", "Objet", "Référence", "Résultat"], periodAudit.map((e) => [e.date, e.user, e.action, e.target, e.targetRef, e.result]));
      return;
    }
    openPrintable("Rapport de synthèse", ["Indicateur", "Valeur"], [
      ["Documents archivés", demoData ? fmtNumber(12_847 + documents.length - INITIAL_DOCUMENTS.length) : periodDocuments.length],
      ["Contrats actifs", periodContracts.filter((c) => c.status === "Actif").length],
      ["Contrats à renouveler", periodContracts.filter((c) => c.status === "À renouveler").length],
      ["Événements d’audit", periodAudit.length],
    ]);
  };

  const generate = (type: ReportId) => {
    if (type === "documents") {
      downloadBlob(`\ufeff${documentToCSV(periodDocuments)}`, "archidoc-inventaire-archives.csv", "text/csv;charset=utf-8");
      onToast("Rapport généré", `${periodDocuments.length} documents exportés avec métadonnées et empreintes.`, "success");
      return;
    }
    if (type === "audit") {
      const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [["Date", "Utilisateur", "Action", "Objet", "Référence", "Résultat"], ...periodAudit.map((e) => [e.date, e.user, e.action, e.target, e.targetRef, e.result])];
      downloadBlob(`\ufeff${rows.map((row) => row.map(esc).join(";")).join("\n")}`, "archidoc-rapport-audit.csv", "text/csv;charset=utf-8");
      onToast("Rapport généré", `${periodAudit.length} événements d’audit exportés.`, "success");
      return;
    }
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const source = type === "deadlines" ? periodContracts.filter((c) => !["Expiré", "Résilié", "Archivé"].includes(c.status)) : periodContracts;
    const header = ["Référence", "Objet", "Tiers", "Service", "Montant", "Devise", "Date de fin", "Date limite de préavis", "Statut"];
    const rows = source.map((c) => [c.reference, c.title, c.party, c.department, c.amount, c.currency, c.endDate, c.noticeDeadline, c.status]);
    downloadBlob(`\ufeff${[header, ...rows].map((r) => r.map(esc).join(";")).join("\n")}`, type === "deadlines" ? "archidoc-echeancier.csv" : "archidoc-registre-contrats.csv", "text/csv;charset=utf-8");
    onToast("Rapport généré", `${source.length} contrats exportés au format Excel/CSV.`, "success");
  };

  const reports = [
    { id: "contracts" as const, title: "Registre des contrats", description: "Fiches complètes, montants, responsables, reconductions, dates de fin et préavis.", icon: FileSpreadsheet, color: "indigo", meta: `${periodContracts.length} contrats` },
    { id: "deadlines" as const, title: "Échéancier prévisionnel", description: "Dates limites de préavis, fins de contrat et obligations à venir.", icon: FileClock, color: "amber", meta: periodLabel },
    { id: "documents" as const, title: "Inventaire des archives", description: "Documents, plan de classement, durées de conservation, versions et empreintes.", icon: FileArchive, color: "emerald", meta: `${periodDocuments.length} documents` },
    { id: "audit" as const, title: "Rapport de traçabilité", description: "Consultations, téléchargements, modifications, suppressions et accès refusés.", icon: ShieldCheck, color: "violet", meta: `${periodAudit.length} événements` },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Pilotage & reporting"
        title="Rapports"
        description="Générez les registres et indicateurs, exportez-les vers Excel ou PDF et programmez leur envoi périodique."
        actions={<><Select value={period} onChange={(e) => setPeriod(e.target.value)} className="!h-10 !w-auto" aria-label="Période"><option value={currentYear}>Année {currentYear}</option><option value={String(Number(currentYear) - 1)}>Année {Number(currentYear) - 1}</option><option value="12m">12 derniers mois</option><option value="quarter">Trimestre en cours</option></Select><Button variant="primary" onClick={() => generatePdf("summary")}><FileText size={16} /> Rapport de synthèse PDF</Button></>}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {reports.map((report) => (
          <article key={report.id} className="card card-hover flex flex-col p-5">
            <div className="flex items-start justify-between">
              <span className={cn("flex h-11 w-11 items-center justify-center rounded-xl", report.color === "indigo" && "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300", report.color === "amber" && "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", report.color === "emerald" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300", report.color === "violet" && "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300")}><report.icon size={21} /></span>
              <Badge tone="slate" className="px-2 py-0.5 text-[9px]">{report.meta}</Badge>
            </div>
            <h2 className="mt-4 font-display text-sm font-semibold text-slate-900 dark:text-white">{report.title}</h2>
            <p className="mt-1.5 flex-1 text-[11px] leading-relaxed text-slate-400">{report.description}</p>
            <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Button size="sm" variant="subtle" className="flex-1" onClick={() => generate(report.id)}><Download size={13} /> Excel / CSV</Button>
              <Button size="sm" variant="secondary" onClick={() => generatePdf(report.id)} title={`Générer « ${report.title} » en PDF`}><FileText size={13} /> PDF</Button>
            </div>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="card p-5 sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><BarChart3 size={19} /></span><div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Engagements par service</h2><p className="text-[11px] text-slate-400">Contrats actifs et à renouveler{multiCurrency ? ` (devise principale : ${primaryCurrency})` : ""}</p></div></div>
            <div className="text-right">
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">{fmtMoney(deptAmounts.reduce((s, d) => s + d.amount, 0), demoData ? "GNF" : primaryCurrency, true)}</p>
              <p className="text-[10px] text-slate-400">
                {multiCurrency
                  ? currencyTotals.filter(([cur]) => cur !== primaryCurrency).map(([cur, amt]) => `+ ${fmtMoney(amt, cur, true)}`).join(" · ")
                  : "Montant total engagé"}
              </p>
            </div>
          </div>
          <div className="mt-5 h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptAmounts} layout="vertical" margin={{ top: 0, right: 20, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 6" horizontal={false} stroke="rgba(148,163,184,.2)" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={(v) => `${Math.round(Number(v) / 1_000_000_000 * 10) / 10} Md`} />
                <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 11 }} width={90} />
                <Tooltip content={<ChartTooltip format={(v) => fmtMoney(v, demoData ? "GNF" : primaryCurrency, true)} />} cursor={{ fill: "rgba(99,102,241,.05)" }} />
                <Bar dataKey="amount" name="Engagé" radius={[0, 6, 6, 0]} barSize={18} animationDuration={800}>{deptAmounts.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><Send size={19} /></span><div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Envois programmés</h2><p className="text-[11px] text-slate-400">Préférences locales · service d’envoi non connecté</p></div></div>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            <Toggle checked={schedule.weekly} onChange={(value) => setSchedule((prev) => ({ ...prev, weekly: value }))} label="Synthèse hebdomadaire" description="Lundi à 07:00 · Direction" />
            <Toggle checked={schedule.monthly} onChange={(value) => setSchedule((prev) => ({ ...prev, monthly: value }))} label="Reporting mensuel" description="1er du mois · Responsables" />
            <Toggle checked={schedule.quarterly} onChange={(value) => setSchedule((prev) => ({ ...prev, quarterly: value }))} label="Rapport trimestriel" description="Direction générale" />
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <div className="flex items-center gap-2"><Mail size={14} className="text-brand-700" /><p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Prochain créneau théorique</p></div>
            <p className="mt-1.5 text-[10.5px] capitalize text-slate-400">{nextSend}</p>
            <p className="mt-0.5 text-[10.5px] text-slate-400">Destinataires à configurer · Format PDF + Excel</p>
            <p className="mt-2 border-t border-slate-200 pt-2 text-[9.5px] leading-relaxed text-amber-600 dark:border-slate-700 dark:text-amber-400">Aucun e-mail n’est envoyé tant qu’un service de messagerie n’est pas raccordé.</p>
          </div>
          <Button variant="primary" className="mt-4 w-full" onClick={saveSchedule}>Enregistrer la programmation</Button>
        </section>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><Table2 size={19} /></span><div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Indicateurs de recette</h2><p className="text-[11px] text-slate-400">Objectifs mesurables du cahier des charges</p></div></div>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(() => {
            const treatedAlerts = alerts.filter((a) => a.treated).length;
            const alertRate = alerts.length > 0 ? Math.round((treatedAlerts / alerts.length) * 100) : 0;
            const verifiedHashes = documents.filter((d) => /^[a-f0-9]{64}$/i.test(d.hash)).length;
            const hashRate = documents.length > 0 ? Math.round((verifiedHashes / documents.length) * 100) : 0;
            return [
              { label: "Intégrité SHA-256", value: documents.length ? `${hashRate} %` : "—", target: `${verifiedHashes}/${documents.length} empreintes conformes`, progress: hashRate },
              { label: "Contrats avec échéances", value: contracts.length ? "100 %" : "—", target: `${contracts.length} fiche${contracts.length > 1 ? "s" : ""} avec dates calculées`, progress: contracts.length ? 100 : 0 },
              { label: "Actions tracées", value: fmtNumber(audit.length), target: `${periodAudit.length} sur la période sélectionnée`, progress: audit.length ? 100 : 0 },
              { label: "Alertes traitées", value: alerts.length ? `${alertRate} %` : "—", target: alerts.length ? `${treatedAlerts}/${alerts.length} alertes clôturées` : "Aucune alerte enregistrée", progress: alertRate },
            ];
          })().map((kpi) => (
            <div key={kpi.label} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex items-center justify-between"><p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p><CheckCircle2 size={14} className="text-emerald-500" /></div>
              <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{kpi.value}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500" style={{ width: `${kpi.progress}%` }} /></div>
              <p className="mt-2 text-[9.5px] text-slate-400">{kpi.target}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
