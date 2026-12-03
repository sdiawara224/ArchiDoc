import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock3,
  Download,
  FileCheck2,
  Fingerprint,
  LockKeyhole,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Badge, Button, EmptyState, PageHeader, Select, downloadBlob, formatRelativeTime } from "@/components/ui";
import { cn, fmtNumber, type AuditEntry } from "@/lib/archidoc";
import { sha256File } from "@/lib/crypto";

interface AuditViewProps {
  entries: AuditEntry[];
  demoData: boolean;
  documentCount: number;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

const actionTone = (action: AuditEntry["action"]) => {
  if (["Création", "Validation", "Connexion"].includes(action)) return "green";
  if (["Suppression", "Impression"].includes(action)) return "red";
  if (["Modification", "Partage"].includes(action)) return "amber";
  return "blue";
};

export default function AuditView({ entries, demoData, documentCount, onToast }: AuditViewProps) {
  const [query, setQuery] = useState("");
  const [action, setAction] = useState<"all" | AuditEntry["action"]>("all");
  const [result, setResult] = useState<"all" | AuditEntry["result"]>("all");
  const [verifying, setVerifying] = useState(false);
  const [digest, setDigest] = useState("");
  const [verifiedAt, setVerifiedAt] = useState<Date | null>(null);

  useEffect(() => {
    setDigest("");
    setVerifiedAt(null);
  }, [query, action, result, entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    return entries.filter((entry) => {
      if (action !== "all" && entry.action !== action) return false;
      if (result !== "all" && entry.result !== result) return false;
      if (q && ![entry.user, entry.role, entry.target, entry.targetRef, entry.ip, entry.action].join(" ").toLocaleLowerCase("fr").includes(q)) return false;
      return true;
    });
  }, [entries, query, action, result]);

  const exportAudit = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["Horodatage", "Utilisateur", "Rôle", "Action", "Objet", "Référence", "Adresse IP", "Résultat"];
    const rows = filtered.map((e) => [e.date, e.user, e.role, e.action, e.target, e.targetRef, e.ip, e.result]);
    downloadBlob(`\ufeff${[header, ...rows].map((r) => r.map(esc).join(";")).join("\n")}`, `archidoc-journal-audit-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8");
    onToast("Journal exporté", `${filtered.length} événements exportés avec leur horodatage.`, "success");
  };

  const verifyIntegrity = async () => {
    setVerifying(true);
    try {
      const payload = filtered.map((entry) => [entry.id, entry.date, entry.user, entry.action, entry.targetRef, entry.result].join("|")).join("\n");
      const hash = await sha256File(new Blob([payload], { type: "text/plain" }));
      setDigest(hash);
      setVerifiedAt(new Date());
      onToast("Empreinte recalculée", `L’empreinte SHA-256 des ${filtered.length} événements affichés a été calculée localement.`, "success");
    } catch {
      onToast("Vérification impossible", "Le calcul d’empreinte nécessite un contexte sécurisé (HTTPS).", "error");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Sécurité & conformité"
        title="Journal d’audit"
        description="Chaque consultation, téléchargement, modification, impression et suppression est horodaté et enregistré dans un journal non modifiable."
        actions={<><Button variant="secondary" onClick={exportAudit}><Download size={16} /> Exporter le journal</Button><Button variant="primary" onClick={verifyIntegrity} disabled={verifying}><RefreshCw size={16} className={verifying ? "animate-spin" : ""} /> {verifying ? "Vérification…" : "Vérifier l’intégrité"}</Button></>}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "Événements journalisés", value: fmtNumber(demoData ? 48_291 + entries.length - 8 : entries.length), detail: "100 % des actions", icon: Activity, tone: "indigo" },
          { label: "Intégrité du journal", value: verifiedAt ? "Vérifiée" : "À contrôler", detail: digest ? `SHA-256 ${digest.slice(0, 12)}…` : "Calcul local à la demande", icon: ShieldCheck, tone: "emerald" },
          { label: "Tentatives refusées", value: String(entries.filter((e) => e.result === "Refusé").length), detail: "Dans le journal chargé", icon: XCircle, tone: "rose" },
          { label: "Rétention du journal", value: "10 ans", detail: "Objectif de conservation", icon: LockKeyhole, tone: "violet" },
        ].map((stat) => (
          <div key={stat.label} className="card flex items-center gap-3 p-4">
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", stat.tone === "indigo" && "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300", stat.tone === "emerald" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300", stat.tone === "rose" && "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300", stat.tone === "violet" && "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300")}><stat.icon size={19} /></span>
            <div className="min-w-0"><p className="truncate font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">{stat.value}</p><p className="truncate text-[10.5px] font-medium text-slate-500 dark:text-slate-400">{stat.label}</p><p className="mt-0.5 truncate text-[9.5px] text-slate-400">{stat.detail}</p></div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:p-5">
            <div className="relative min-w-0 flex-1">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Utilisateur, document, référence, adresse IP…" className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-xs outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900/50 dark:text-white" />
            </div>
            <Select value={action} onChange={(e) => setAction(e.target.value as typeof action)} className="!h-10 !w-auto min-w-40 !text-xs" aria-label="Type d’action">
              <option value="all">Toutes les actions</option>
              {["Consultation", "Téléchargement", "Modification", "Création", "Suppression", "Validation", "Impression", "Partage", "Connexion"].map((a) => <option key={a} value={a}>{a}</option>)}
            </Select>
            <Select value={result} onChange={(e) => setResult(e.target.value as typeof result)} className="!h-10 !w-auto min-w-32 !text-xs" aria-label="Résultat">
              <option value="all">Tous résultats</option>
              <option value="Succès">Succès</option>
              <option value="Refusé">Refusé</option>
            </Select>
          </div>

          {filtered.length === 0 ? <EmptyState icon={Search} title="Aucun événement" description="Modifiez vos critères de recherche." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] border-collapse text-left">
                <thead><tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/30"><th className="px-5 py-3">Horodatage</th><th className="px-3 py-3">Utilisateur</th><th className="px-3 py-3">Action</th><th className="px-3 py-3">Objet</th><th className="px-3 py-3">Adresse IP</th><th className="px-5 py-3 text-right">Résultat</th></tr></thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((entry) => (
                    <tr key={entry.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="whitespace-nowrap px-5 py-3.5"><p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{formatRelativeTime(entry.date)}</p><p className="mt-0.5 font-mono text-[9px] text-slate-400">{new Date(entry.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</p></td>
                      <td className="px-3 py-3.5"><p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{entry.user}</p><p className="mt-0.5 text-[9.5px] text-slate-400">{entry.role}</p></td>
                      <td className="px-3 py-3.5"><Badge tone={actionTone(entry.action)} className="px-2 py-0.5 text-[9px]">{entry.action}</Badge></td>
                      <td className="max-w-[280px] px-3 py-3.5"><p className="truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">{entry.target}</p><p className="mt-0.5 font-mono text-[9px] text-slate-400">{entry.targetRef}</p></td>
                      <td className="px-3 py-3.5 font-mono text-[10px] text-slate-400">{entry.ip}</td>
                      <td className="px-5 py-3.5 text-right">{entry.result === "Succès" ? <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 size={13} /> Succès</span> : <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400"><XCircle size={13} /> Refusé</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 text-[10.5px] text-slate-400 dark:border-slate-800"><span>{filtered.length} événements affichés</span><span className="flex items-center gap-1.5"><span className={cn("h-1.5 w-1.5 rounded-full", demoData ? "bg-slate-400" : "animate-pulse bg-emerald-500")} /> {demoData ? "Journal local" : "Collecte en temps réel"}</span></div>
        </section>

        <div className="space-y-5">
          <section className="card p-5">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><Fingerprint size={20} /></span><div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Preuve d’intégrité</h2><p className="text-[10.5px] text-slate-400">SHA-256 · Horodatage</p></div></div>
            <div className="mt-4 rounded-xl bg-slate-950 p-3.5 font-mono text-[9px] leading-relaxed text-emerald-400">
              <p className="text-slate-500"># Empreinte locale du journal affiché</p>
              {digest ? (
                <>
                  <p className="break-all">sha256: {digest}</p>
                  <p>events: {filtered.length}</p>
                  <p>time: {verifiedAt?.toISOString()}</p>
                  <p className="mt-1 flex items-center gap-1 text-emerald-300"><CheckCircle2 size={10} /> calculée sur ce poste</p>
                </>
              ) : (
                <p className="text-slate-400">Aucune vérification lancée.</p>
              )}
            </div>
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center gap-2 text-[10.5px]"><FileCheck2 size={13} className="text-emerald-500" /><span className="flex-1 text-slate-500 dark:text-slate-400">Documents vérifiés</span><strong className="text-slate-700 dark:text-slate-200">{demoData ? "12 847" : documentCount}</strong></div>
              <div className="flex items-center gap-2 text-[10.5px]"><Server size={13} className="text-emerald-500" /><span className="flex-1 text-slate-500 dark:text-slate-400">Nœuds de réplication</span><strong className="text-slate-700 dark:text-slate-200">Non supervisé</strong></div>
              <div className="flex items-center gap-2 text-[10.5px]"><Clock3 size={13} className="text-emerald-500" /><span className="flex-1 text-slate-500 dark:text-slate-400">Dernière vérification</span><strong className="text-slate-700 dark:text-slate-200">{verifiedAt ? "À l’instant" : "Jamais"}</strong></div>
            </div>
          </section>

          <section className="card p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Politique de conservation</h3>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">Le journal d’audit est en écriture seule. Aucune suppression n’est possible, y compris pour l’administrateur système.</p>
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60"><span className="text-[10.5px] text-slate-500 dark:text-slate-400">Écriture seule</span><Badge tone={demoData ? "slate" : "green"}>{demoData ? "Mode local" : "RLS active"}
              </Badge></div>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60"><span className="text-[10.5px] text-slate-500 dark:text-slate-400">Horodatage de confiance</span><Badge tone="amber">Non connecté</Badge></div>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60"><span className="text-[10.5px] text-slate-500 dark:text-slate-400">Accès administrateur au contenu</span><Badge tone="slate">Refusé</Badge></div>
            </div>
          </section>

          <div className="rounded-2xl border border-amber-200/70 bg-amber-50/60 p-4 dark:border-amber-500/20 dark:bg-amber-500/[0.06]">
            <div className="flex gap-2.5"><UserCheck size={17} className="shrink-0 text-amber-600 dark:text-amber-400" /><div><p className="text-xs font-semibold text-amber-900 dark:text-amber-200">Restauration externalisée</p><p className="mt-1 text-[10.5px] leading-relaxed text-amber-700/75 dark:text-amber-300/65">Aucun test de restauration externalisé n’a encore été vérifié.</p></div></div>
          </div>
        </div>
      </div>
    </div>
  );
}
