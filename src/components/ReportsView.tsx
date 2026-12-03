import { useState } from "react";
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
import { cn, fmtMoney, type ArchiveDocument, type AuditEntry, type Contract } from "@/lib/archidoc";

interface ReportsViewProps {
  documents: ArchiveDocument[];
  contracts: Contract[];
  audit: AuditEntry[];
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

const deptAmounts = [
  { name: "Commercial", amount: 2_400_000_000, color: "#6366f1" },
  { name: "Administration", amount: 1_770_000_000, color: "#8b5cf6" },
  { name: "Juridique", amount: 180_000_000, color: "#ec4899" },
  { name: "Technique", amount: 552_000_000, color: "#0ea5e9" },
  { name: "Finances", amount: 320_000_000, color: "#10b981" },
  { name: "RH", amount: 251_000_000, color: "#f59e0b" },
];

export default function ReportsView({ documents, contracts, audit, onToast }: ReportsViewProps) {
  const [period, setPeriod] = useState("2026");
  const [weekly, setWeekly] = useState(true);
  const [monthly, setMonthly] = useState(true);
  const [quarterly, setQuarterly] = useState(false);

  const generate = (type: "contracts" | "documents" | "audit" | "deadlines" | "pdf") => {
    if (type === "documents") {
      downloadBlob(`\ufeff${documentToCSV(documents)}`, "archidoc-inventaire-archives.csv", "text/csv;charset=utf-8");
      onToast("Rapport généré", `${documents.length} documents exportés avec métadonnées et empreintes.`, "success");
      return;
    }
    if (type === "audit") {
      const rows = ["Date;Utilisateur;Action;Référence;Résultat", ...audit.map((e) => `${e.date};${e.user};${e.action};${e.targetRef};${e.result}`)];
      downloadBlob(`\ufeff${rows.join("\n")}`, "archidoc-rapport-audit.csv", "text/csv;charset=utf-8");
      onToast("Rapport généré", `${audit.length} événements d’audit exportés.`, "success");
      return;
    }
    if (type === "pdf") {
      const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Rapport ArchiDoc</title><style>body{font-family:Arial,sans-serif;padding:40px;color:#172033}h1{color:#4f46e5}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{padding:10px;border-bottom:1px solid #e2e8f0;text-align:left;font-size:12px}th{background:#f8fafc}.meta{color:#64748b;font-size:12px}</style></head><body><h1>ArchiDoc — Rapport de synthèse</h1><p class="meta">Généré le ${new Date().toLocaleString("fr-FR")} · Période ${period}</p><table><tr><th>Indicateur</th><th>Valeur</th></tr><tr><td>Documents archivés</td><td>12 847</td></tr><tr><td>Contrats actifs</td><td>86</td></tr><tr><td>Contrats à renouveler</td><td>${contracts.filter((c) => c.status === "À renouveler").length}</td></tr><tr><td>Alertes à traiter</td><td>7</td></tr><tr><td>Intégrité du journal</td><td>Vérifiée</td></tr></table><p class="meta">Document de démonstration — Les données doivent être validées avant diffusion.</p><script>window.print()</script></body></html>`;
      const win = window.open("", "_blank", "width=900,height=700");
      if (win) { win.document.write(html); win.document.close(); } else onToast("Fenêtre bloquée", "Autorisez les fenêtres pop-up pour générer le PDF.", "warning");
      onToast("Rapport PDF", "La fenêtre d’impression permet d’enregistrer le rapport au format PDF.", "info");
      return;
    }
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const source = type === "deadlines" ? contracts.filter((c) => !["Expiré", "Résilié", "Archivé"].includes(c.status)) : contracts;
    const header = ["Référence", "Objet", "Tiers", "Service", "Montant", "Devise", "Date de fin", "Date limite de préavis", "Statut"];
    const rows = source.map((c) => [c.reference, c.title, c.party, c.department, c.amount, c.currency, c.endDate, c.noticeDeadline, c.status]);
    downloadBlob(`\ufeff${[header, ...rows].map((r) => r.map(esc).join(";")).join("\n")}`, type === "deadlines" ? "archidoc-echeancier.csv" : "archidoc-registre-contrats.csv", "text/csv;charset=utf-8");
    onToast("Rapport généré", `${source.length} contrats exportés au format Excel/CSV.`, "success");
  };

  const reports = [
    { id: "contracts" as const, title: "Registre des contrats", description: "Fiches complètes, montants, responsables, reconductions, dates de fin et préavis.", icon: FileSpreadsheet, color: "indigo", meta: `${contracts.length} contrats` },
    { id: "deadlines" as const, title: "Échéancier prévisionnel", description: "Dates limites de préavis, fins de contrat et obligations à venir.", icon: FileClock, color: "amber", meta: "12 prochains mois" },
    { id: "documents" as const, title: "Inventaire des archives", description: "Documents, plan de classement, durées de conservation, versions et empreintes.", icon: FileArchive, color: "emerald", meta: "Fonds complet" },
    { id: "audit" as const, title: "Rapport de traçabilité", description: "Consultations, téléchargements, modifications, suppressions et accès refusés.", icon: ShieldCheck, color: "violet", meta: "Journal d’audit" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Pilotage & reporting"
        title="Rapports"
        description="Générez les registres et indicateurs, exportez-les vers Excel ou PDF et programmez leur envoi périodique."
        actions={<><Select value={period} onChange={(e) => setPeriod(e.target.value)} className="!h-10 !w-auto" aria-label="Période"><option value="2026">Année 2026</option><option value="2025">Année 2025</option><option value="12m">12 derniers mois</option><option value="quarter">Trimestre en cours</option></Select><Button variant="primary" onClick={() => generate("pdf")}><FileText size={16} /> Rapport de synthèse PDF</Button></>}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {reports.map((report) => (
          <article key={report.id} className="card card-hover flex flex-col p-5">
            <div className="flex items-start justify-between">
              <span className={cn("flex h-11 w-11 items-center justify-center rounded-xl", report.color === "indigo" && "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300", report.color === "amber" && "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", report.color === "emerald" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300", report.color === "violet" && "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300")}><report.icon size={21} /></span>
              <Badge tone="slate" className="px-2 py-0.5 text-[9px]">{report.meta}</Badge>
            </div>
            <h2 className="mt-4 font-display text-sm font-semibold text-slate-900 dark:text-white">{report.title}</h2>
            <p className="mt-1.5 flex-1 text-[11px] leading-relaxed text-slate-400">{report.description}</p>
            <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Button size="sm" variant="subtle" className="flex-1" onClick={() => generate(report.id)}><Download size={13} /> Excel / CSV</Button>
              <Button size="sm" variant="secondary" onClick={() => generate("pdf")} title="Générer en PDF"><FileText size={13} /> PDF</Button>
            </div>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="card p-5 sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><BarChart3 size={19} /></span><div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Engagements par service</h2><p className="text-[11px] text-slate-400">Contrats actifs et à renouveler</p></div></div>
            <div className="text-right"><p className="font-display text-lg font-bold text-slate-900 dark:text-white">{fmtMoney(deptAmounts.reduce((s, d) => s + d.amount, 0), "GNF", true)}</p><p className="text-[10px] text-slate-400">Montant total engagé</p></div>
          </div>
          <div className="mt-5 h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptAmounts} layout="vertical" margin={{ top: 0, right: 20, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 6" horizontal={false} stroke="rgba(148,163,184,.2)" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={(v) => `${Math.round(Number(v) / 1_000_000_000 * 10) / 10} Md`} />
                <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 11 }} width={90} />
                <Tooltip content={<ChartTooltip format={(v) => fmtMoney(v, "GNF", true)} />} cursor={{ fill: "rgba(99,102,241,.05)" }} />
                <Bar dataKey="amount" name="Engagé" radius={[0, 6, 6, 0]} barSize={18} animationDuration={800}>{deptAmounts.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><Send size={19} /></span><div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Envois programmés</h2><p className="text-[11px] text-slate-400">Rapports périodiques par e-mail</p></div></div>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            <Toggle checked={weekly} onChange={setWeekly} label="Synthèse hebdomadaire" description="Lundi à 07:00 · Direction" />
            <Toggle checked={monthly} onChange={setMonthly} label="Reporting mensuel" description="1er du mois · Responsables" />
            <Toggle checked={quarterly} onChange={setQuarterly} label="Rapport trimestriel" description="Direction générale" />
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <div className="flex items-center gap-2"><Mail size={14} className="text-indigo-500" /><p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Prochain envoi</p></div>
            <p className="mt-1.5 text-[10.5px] text-slate-400">Lundi 7 décembre 2026 à 07:00</p>
            <p className="mt-0.5 text-[10.5px] text-slate-400">8 destinataires · Format PDF + Excel</p>
          </div>
          <Button variant="primary" className="mt-4 w-full" onClick={() => onToast("Programmation enregistrée", "Les rapports seront envoyés aux destinataires configurés.", "success")}>Enregistrer la programmation</Button>
        </section>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><Table2 size={19} /></span><div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Indicateurs de recette</h2><p className="text-[11px] text-slate-400">Objectifs mesurables du cahier des charges</p></div></div>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Recherche d’un document", value: "< 30 s", target: "Objectif : moins de 30 secondes", progress: 96 },
            { label: "Contrats avec échéances", value: "100 %", target: "86 contrats sur 86", progress: 100 },
            { label: "Actions tracées", value: "100 %", target: "Journal non modifiable", progress: 100 },
            { label: "Alertes déclenchées à temps", value: "99,8 %", target: "Sur les 30 derniers jours", progress: 99.8 },
          ].map((kpi) => (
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
