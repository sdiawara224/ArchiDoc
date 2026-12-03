import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  FileCheck2,
  FilePenLine,
  FileSignature,
  GitBranch,
  MessageSquareText,
  Play,
  Plus,
  RefreshCw,
  Save,
  Settings2,
  UserCheck,
  X,
} from "lucide-react";
import { Avatar, Badge, Button, Field, Input, Modal, PageHeader, Select, Toggle } from "@/components/ui";
import { cn, fmtMoney } from "@/lib/archidoc";

interface WorkflowsViewProps {
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

const steps = [
  { label: "Demande", icon: FilePenLine, done: true },
  { label: "Rédaction", icon: FilePenLine, done: true },
  { label: "Relecture", icon: MessageSquareText, done: true },
  { label: "Validation", icon: UserCheck, current: true },
  { label: "Signature", icon: FileSignature },
  { label: "Exécution", icon: Play },
  { label: "Archivage", icon: FileCheck2 },
];

type ValidationRule = { range: string; validators: string; steps: string; delay: string };

const initialRules: ValidationRule[] = [
  { range: "Moins de 50 M GNF", validators: "Responsable de service", steps: "2 étapes", delay: "24 h" },
  { range: "50 M à 500 M GNF", validators: "Responsable + Juriste", steps: "3 étapes", delay: "48 h" },
  { range: "500 M à 2 Md GNF", validators: "Direction financière + Juriste", steps: "4 étapes", delay: "72 h" },
  { range: "Plus de 2 Md GNF", validators: "Direction générale", steps: "5 étapes", delay: "5 jours" },
];

function loadStored<T>(key: string, fallback: T): T {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

const initialTasks = [
  { id: "wf-1", reference: `JUR-CTR-${new Date().getFullYear()}-0071`, title: "Mission d’audit et de contrôle interne", requester: "Mariama Condé", initials: "MC", color: "from-rose-500 to-pink-600", amount: 145_000_000, step: "Validation direction générale", due: "Aujourd’hui", comments: 3, documents: 4, priority: "Haute" },
  { id: "wf-2", reference: `JUR-AVN-${new Date().getFullYear()}-0021`, title: "Avenant n°3 — bail des locaux de Kaloum", requester: "Fatoumata Bah", initials: "FB", color: "from-sky-500 to-cyan-600", amount: 1_200_000_000, step: "Visa du responsable financier", due: "Demain", comments: 1, documents: 2, priority: "Critique" },
  { id: "wf-3", reference: `JUR-PRO-${new Date().getFullYear()}-0015`, title: "Procédure de versement en masse", requester: "Salifou Diawara", initials: "SD", color: "from-indigo-500 to-violet-600", amount: 0, step: "Validation archiviste", due: "Dans 3 jours", comments: 0, documents: 1, priority: "Normale" },
  { id: "wf-4", reference: `ACH-CTR-${new Date().getFullYear()}-0028`, title: "Renouvellement — fourniture de consommables", requester: "Alpha Condé", initials: "AC", color: "from-fuchsia-500 to-purple-600", amount: 86_000_000, step: "Visa du responsable achats", due: "Dans 5 jours", comments: 2, documents: 3, priority: "Normale" },
];

export default function WorkflowsView({ onToast }: WorkflowsViewProps) {
  const [tasks, setTasks] = useState(() => loadStored("archidoc-workflow-tasks", initialTasks));
  const [selectedId, setSelectedId] = useState(initialTasks[0].id);
  const [comment, setComment] = useState("");
  const [delegation, setDelegation] = useState(() => loadStored("archidoc-workflow-delegation", false));
  const [autoReminders, setAutoReminders] = useState(() => loadStored("archidoc-workflow-reminders", true));
  const [rules, setRules] = useState<ValidationRule[]>(() => loadStored("archidoc-workflow-rules", initialRules));
  const [ruleOpen, setRuleOpen] = useState(false);
  const [ruleRange, setRuleRange] = useState("");
  const [ruleValidators, setRuleValidators] = useState("");
  const [ruleSteps, setRuleSteps] = useState("2");
  const [ruleDelay, setRuleDelay] = useState("24");
  const [previewFile, setPreviewFile] = useState<string | null>(null);
  const selected = tasks.find((t) => t.id === selectedId) ?? tasks[0];

  useEffect(() => {
    try { localStorage.setItem("archidoc-workflow-tasks", JSON.stringify(tasks)); } catch { /* stockage indisponible */ }
  }, [tasks]);

  useEffect(() => {
    try { localStorage.setItem("archidoc-workflow-rules", JSON.stringify(rules)); } catch { /* stockage indisponible */ }
  }, [rules]);

  useEffect(() => {
    try { localStorage.setItem("archidoc-workflow-delegation", JSON.stringify(delegation)); } catch { /* stockage indisponible */ }
  }, [delegation]);

  useEffect(() => {
    try { localStorage.setItem("archidoc-workflow-reminders", JSON.stringify(autoReminders)); } catch { /* stockage indisponible */ }
  }, [autoReminders]);

  const addRule = () => {
    if (!ruleRange.trim() || !ruleValidators.trim()) {
      onToast("Champs requis", "Renseignez le seuil et les valideurs requis.", "error");
      return;
    }
    const steps = Math.max(1, Math.round(Number(ruleSteps) || 1));
    const delay = Math.max(1, Math.round(Number(ruleDelay) || 1));
    setRules((prev) => [...prev, { range: ruleRange.trim(), validators: ruleValidators.trim(), steps: `${steps} étape${steps > 1 ? "s" : ""}`, delay: delay >= 48 && delay % 24 === 0 ? `${delay / 24} jours` : `${delay} h` }]);
    setRuleOpen(false);
    setRuleRange("");
    setRuleValidators("");
    onToast("Règle ajoutée", "Le nouveau seuil de validation a été enregistré localement.", "success");
  };

  const decide = (decision: "approve" | "reject") => {
    if (!selected) return;
    if (decision === "reject" && !comment.trim()) {
      onToast("Commentaire requis", "Précisez les modifications attendues avant de renvoyer la demande.", "error");
      return;
    }
    setTasks((prev) => prev.filter((t) => t.id !== selected.id));
    setSelectedId(tasks.find((t) => t.id !== selected.id)?.id ?? "");
    onToast(
      decision === "approve" ? "Validation enregistrée" : "Demande renvoyée",
      decision === "approve" ? `${selected.reference} passe à l’étape suivante. Le demandeur est notifié.` : `Votre commentaire a été transmis à ${selected.requester}.`,
      decision === "approve" ? "success" : "warning"
    );
    setComment("");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workflows"
        title="Centre de validation"
        description="Examinez les demandes, commentez les pièces et suivez chaque circuit jusqu’à la signature et l’archivage."
        actions={<Button variant="secondary" onClick={() => document.getElementById("workflow-rules")?.scrollIntoView({ behavior: "smooth", block: "start" })}><Settings2 size={16} /> Configurer les circuits</Button>}
      />

      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Circuit type d’un contrat</h2>
            <p className="mt-0.5 text-[11px] text-slate-400">De la demande à l’archivage probant</p>
          </div>
          <Badge tone="indigo"><GitBranch size={11} /> 7 étapes</Badge>
        </div>
        <div className="mt-6 overflow-x-auto pb-2">
          <div className="flex min-w-[800px] items-start">
            {steps.map((step, index) => (
              <div key={step.label} className="flex flex-1 items-start">
                <div className="flex flex-1 flex-col items-center">
                  <span className={cn("relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl border-2 transition-all", step.done ? "border-emerald-500 bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" : step.current ? "border-indigo-500 bg-indigo-50 text-indigo-600 shadow-lg shadow-indigo-500/15 dark:bg-indigo-500/15 dark:text-indigo-300" : "border-slate-200 bg-white text-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-600")}>
                    {step.done ? <Check size={19} strokeWidth={2.7} /> : <step.icon size={19} />}
                    {step.current && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-amber-400 dark:border-[#131c2e]" />}
                  </span>
                  <p className={cn("mt-2.5 text-[11px] font-semibold", step.done ? "text-emerald-600 dark:text-emerald-400" : step.current ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400")}>{step.label}</p>
                  <p className="mt-0.5 text-[9px] text-slate-400">{step.done ? "Terminé" : step.current ? "En cours" : "À venir"}</p>
                </div>
                {index < steps.length - 1 && <div className={cn("mt-5 h-0.5 flex-1 rounded-full", step.done ? "bg-emerald-400" : "bg-slate-200 dark:bg-slate-700")} />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {tasks.length === 0 ? (
        <section className="card">
          <div className="flex min-h-80 flex-col items-center justify-center px-6 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15"><CheckCircle2 size={30} /></span>
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">Tout est à jour !</h2>
            <p className="mt-1 text-xs text-slate-400">Aucune validation ne requiert votre attention.</p>
            <Button variant="secondary" className="mt-5" onClick={() => setTasks(initialTasks)}><RefreshCw size={15} /> Restaurer les exemples</Button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[350px_minmax(0,1fr)]">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 p-4 dark:border-slate-800">
              <div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Mes validations</h2><p className="mt-0.5 text-[10.5px] text-slate-400">{tasks.length} demande{tasks.length > 1 ? "s" : ""} en attente</p></div>
              <Badge tone="amber" dot>{tasks.filter((t) => t.priority !== "Normale").length} urgentes</Badge>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.map((task) => (
                <button key={task.id} type="button" onClick={() => setSelectedId(task.id)} className={cn("w-full border-l-2 p-4 text-left transition-colors", selected?.id === task.id ? "border-l-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/[0.07]" : "border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40")}>
                  <div className="flex items-start gap-2.5">
                    <Avatar initials={task.initials} color={task.color} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold leading-relaxed text-slate-800 dark:text-slate-100">{task.title}</p>
                      <p className="mt-0.5 font-mono text-[9px] text-slate-400">{task.reference}</p>
                    </div>
                    {task.priority !== "Normale" && <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", task.priority === "Critique" ? "bg-rose-500" : "bg-amber-500")} />}
                  </div>
                  <div className="mt-3 flex items-center justify-between pl-9">
                    <span className="text-[10px] text-slate-400"><Clock3 size={10} className="mr-1 inline" />{task.due}</span>
                    <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">{task.amount ? fmtMoney(task.amount, "GNF", true) : "Document interne"}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {selected && (
            <section className="card overflow-hidden">
              <div className="flex flex-wrap items-start gap-3 border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={selected.priority === "Critique" ? "red" : selected.priority === "Haute" ? "amber" : "blue"}>{selected.priority}</Badge>
                    <span className="font-mono text-[10px] text-slate-400">{selected.reference}</span>
                  </div>
                  <h2 className="mt-2 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">{selected.title}</h2>
                  <p className="mt-1 text-xs text-slate-400">Demandé par <strong className="font-semibold text-slate-600 dark:text-slate-300">{selected.requester}</strong> · {selected.step}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_240px]">
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">Montant</p><p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">{selected.amount ? fmtMoney(selected.amount, "GNF", true) : "Sans montant"}</p></div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">Pièces jointes</p><p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">{selected.documents} documents</p></div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">Échéance</p><p className="mt-1 text-sm font-bold text-amber-600 dark:text-amber-400">{selected.due}</p></div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">Pièces à examiner</h3>
                    <div className="mt-2.5 space-y-2">
                      {["Contrat — version finale.pdf", "Annexe financière.xlsx", "Fiche de demande.pdf"].slice(0, Math.min(3, selected.documents)).map((file, i) => (
                        <button key={file} type="button" onClick={() => setPreviewFile(file)} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50/40 dark:border-slate-700 dark:hover:border-indigo-500/30">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-500/15"><FileCheck2 size={15} /></span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">{file}</span><span className="text-[9.5px] text-slate-400">Version {i + 1} · PDF/A · Empreinte vérifiée</span></span>
                          <ChevronRight size={14} className="text-slate-300" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="validation-comment" className="text-xs font-semibold text-slate-800 dark:text-slate-100">Commentaire de validation</label>
                    <textarea id="validation-comment" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ajoutez un commentaire ou une réserve…" className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900/60 dark:text-white" />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Progression</p>
                    <div className="mt-3 flex items-end gap-1"><span className="font-display text-2xl font-bold text-indigo-600 dark:text-indigo-400">4</span><span className="pb-1 text-xs text-slate-400">/ 7 étapes</span></div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full w-[57%] rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" /></div>
                    <div className="mt-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-[10.5px]"><CheckCircle2 size={13} className="text-emerald-500" /><span className="text-slate-500 dark:text-slate-400">Relecture juridique</span><span className="ml-auto text-slate-400">Hier</span></div>
                      <div className="flex items-center gap-2 text-[10.5px]"><Clock3 size={13} className="text-amber-500" /><span className="text-slate-500 dark:text-slate-400">Votre validation</span><span className="ml-auto font-semibold text-amber-500">En cours</span></div>
                      <div className="flex items-center gap-2 text-[10.5px]"><FileSignature size={13} className="text-slate-300" /><span className="text-slate-400">Signature électronique</span></div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Délégation & relances</p>
                    <Toggle checked={delegation} onChange={(value) => { setDelegation(value); onToast(value ? "Délégation activée" : "Délégation désactivée", "Préférence conservée dans ce navigateur pour ce circuit de démonstration.", "info"); }} label="Déléguer mon visa" description="À Mariama Condé · préférence locale" />
                    <Toggle checked={autoReminders} onChange={(value) => { setAutoReminders(value); onToast(value ? "Relances activées" : "Relances désactivées", "Préférence conservée dans ce navigateur. Aucun envoi sans service de messagerie.", "info"); }} label="Relances automatiques" description="Toutes les 48 heures · préférence locale" />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/20 sm:px-6">
                <p className="flex items-center gap-1.5 text-[10px] text-slate-400"><MessageSquareText size={13} /> {selected.comments} commentaire{selected.comments > 1 ? "s" : ""} · Historique complet disponible</p>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => decide("reject")}><X size={15} /> Demander des modifications</Button>
                  <Button variant="primary" onClick={() => decide("approve")}><Check size={15} /> Valider et transmettre</Button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      <section id="workflow-rules" className="card scroll-mt-24 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Règles de validation par montant</h2><p className="mt-0.5 text-[11px] text-slate-400">Circuit paramétrable pour les contrats fournisseurs · enregistré dans ce navigateur</p></div>
          <Button size="sm" variant="secondary" onClick={() => setRuleOpen(true)}><Plus size={14} /> Ajouter une règle</Button>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-xs">
            <thead><tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800"><th className="pb-3 font-semibold">Seuil</th><th className="pb-3 font-semibold">Valideurs requis</th><th className="pb-3 font-semibold">Circuit</th><th className="pb-3 font-semibold">Délai cible</th><th className="pb-3 text-right font-semibold">Statut</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rules.map((rule, i) => (
                <tr key={`${rule.range}-${i}`}><td className="py-3.5 font-semibold text-slate-700 dark:text-slate-200"><CircleDollarSign size={13} className="mr-2 inline text-indigo-500" />{rule.range}</td><td className="py-3.5 text-slate-500 dark:text-slate-400">{rule.validators}</td><td className="py-3.5"><Badge tone="slate">{rule.steps}</Badge></td><td className="py-3.5 text-slate-500 dark:text-slate-400">{rule.delay}</td><td className="py-3.5 text-right"><Badge tone={i === rules.length - 1 ? "violet" : "green"} dot>Actif</Badge></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        title={previewFile ?? "Aperçu du document"}
        description="Aperçu de démonstration d’une pièce du circuit de validation."
        size="md"
        footer={<Button variant="secondary" onClick={() => setPreviewFile(null)}>Fermer</Button>}
      >
        <div className="p-5 sm:p-6">
          <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-700 dark:bg-slate-900/30">
            <FileCheck2 size={30} className="text-indigo-500" />
            <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">{previewFile}</p>
            <p className="mt-1 text-[11px] text-slate-400">Le binaire original sera affiché ici lorsqu’un stockage documentaire sera rattaché à ce circuit.</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={ruleOpen}
        onClose={() => setRuleOpen(false)}
        title="Nouvelle règle de validation"
        description="Définissez un seuil, les valideurs et le délai cible du circuit."
        size="md"
        footer={<><Button variant="secondary" onClick={() => setRuleOpen(false)}>Annuler</Button><Button variant="primary" onClick={addRule}><Save size={15} /> Enregistrer la règle</Button></>}
      >
        <div className="space-y-4 p-5 sm:p-6">
          <Field label="Seuil ou plage de montant" required><Input value={ruleRange} onChange={(e) => setRuleRange(e.target.value)} placeholder="Ex. : 500 M à 1 Md GNF" autoFocus /></Field>
          <Field label="Valideurs requis" required><Input value={ruleValidators} onChange={(e) => setRuleValidators(e.target.value)} placeholder="Ex. : Responsable + Juriste" /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nombre d’étapes"><Input type="number" min="1" step="1" value={ruleSteps} onChange={(e) => setRuleSteps(e.target.value)} /></Field>
            <Field label="Délai cible (heures)"><Select value={ruleDelay} onChange={(e) => setRuleDelay(e.target.value)}><option value="24">24 h</option><option value="48">48 h</option><option value="72">72 h</option><option value="120">5 jours</option></Select></Field>
          </div>
        </div>
      </Modal>
    </div>
  );
}
