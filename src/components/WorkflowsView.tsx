import { useCallback, useEffect, useMemo, useState } from "react";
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
  Loader2,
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
import {
  DEPARTMENTS,
  cn,
  fmtDate,
  fmtMoney,
  type ArchiveDocument,
  type Contract,
  type Department,
  type WorkflowRequest,
  type WorkflowRule,
} from "@/lib/archidoc";
import {
  createWorkflowRequest,
  createWorkflowRule,
  decideWorkflowRequest,
  fetchWorkflowRequests,
  fetchWorkflowRules,
} from "@/lib/backend";

interface WorkflowsViewProps {
  backendActive?: boolean;
  canValidate?: boolean;
  canConfigureRules?: boolean;
  initialSelectedId?: string | null;
  userId?: string;
  userName?: string;
  userInitials?: string;
  documents?: ArchiveDocument[];
  contracts?: Contract[];
  onRequestsChange?: (requests: WorkflowRequest[]) => void;
  onOpenDocument?: (doc: ArchiveDocument) => void;
  onOpenContract?: (contract: Contract) => void;
  onAudit?: (action: "Validation" | "Création", target: string, ref: string) => void;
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

type ValidationRule = WorkflowRule;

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

const initialTasks: WorkflowRequest[] = [
  { id: "wf-1", reference: `JUR-CTR-${new Date().getFullYear()}-0071`, title: "Mission d’audit et de contrôle interne", requester: "Mariama Condé", initials: "MC", color: "from-rose-500 to-pink-600", department: "Direction générale", amount: 145_000_000, currentStep: 4, step: "Validation direction générale", due: "Aujourd’hui", comments: 3, priority: "Haute", status: "En attente" },
  { id: "wf-2", reference: `JUR-AVN-${new Date().getFullYear()}-0021`, title: "Avenant n°3 — bail des locaux de Kaloum", requester: "Fatoumata Bah", initials: "FB", color: "from-sky-500 to-cyan-600", department: "Juridique", amount: 1_200_000_000, currentStep: 4, step: "Visa du responsable financier", due: "Demain", comments: 1, priority: "Critique", status: "En attente" },
  { id: "wf-3", reference: `JUR-PRO-${new Date().getFullYear()}-0015`, title: "Procédure de versement en masse", requester: "Salifou Diawara", initials: "SD", color: "from-brand-400 to-brand-500", department: "Administration", amount: 0, currentStep: 4, step: "Validation archiviste", due: "Dans 3 jours", comments: 0, priority: "Normale", status: "En attente" },
  { id: "wf-4", reference: `ACH-CTR-${new Date().getFullYear()}-0028`, title: "Renouvellement — fourniture de consommables", requester: "Alpha Condé", initials: "AC", color: "from-brand-300 to-brand-500", department: "Achats", amount: 86_000_000, currentStep: 4, step: "Visa du responsable achats", due: "Dans 5 jours", comments: 2, priority: "Normale", status: "En attente" },
];

export default function WorkflowsView({
  backendActive = false,
  canValidate = true,
  canConfigureRules = true,
  initialSelectedId,
  userId,
  userName = "Utilisateur",
  userInitials = "UT",
  documents = [],
  contracts = [],
  onRequestsChange,
  onOpenDocument,
  onOpenContract,
  onAudit,
  onToast,
}: WorkflowsViewProps) {
  const [tasks, setTasks] = useState<WorkflowRequest[]>(() => (backendActive ? [] : loadStored("archidoc-workflow-tasks", initialTasks)));
  const [loading, setLoading] = useState(backendActive);
  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [selectedId, setSelectedId] = useState<string>(() => initialSelectedId || (backendActive ? "" : initialTasks[0].id));
  const [comment, setComment] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [delegation, setDelegation] = useState(() => loadStored("archidoc-workflow-delegation", false));
  const [autoReminders, setAutoReminders] = useState(() => loadStored("archidoc-workflow-reminders", true));
  const [rules, setRules] = useState<ValidationRule[]>(() => (backendActive ? [] : loadStored("archidoc-workflow-rules", initialRules)));
  const [ruleOpen, setRuleOpen] = useState(false);
  const [ruleRange, setRuleRange] = useState("");
  const [ruleValidators, setRuleValidators] = useState("");
  const [ruleSteps, setRuleSteps] = useState("2");
  const [ruleDelay, setRuleDelay] = useState("24");
  const [savingRule, setSavingRule] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newRef, setNewRef] = useState("");
  const [newDepartment, setNewDepartment] = useState<Department>("Juridique");
  const [newContractId, setNewContractId] = useState("");
  const [newDocumentId, setNewDocumentId] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newPriority, setNewPriority] = useState<WorkflowRequest["priority"]>("Normale");
  const [newDue, setNewDue] = useState(() => new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10));
  const [creatingRequest, setCreatingRequest] = useState(false);
  const [previewFile, setPreviewFile] = useState<string | null>(null);

  const loadRemote = useCallback(async () => {
    if (!backendActive) return;
    setLoading(true);
    try {
      const [remoteTasks, remoteRules] = await Promise.all([fetchWorkflowRequests(), fetchWorkflowRules()]);
      setTasks(remoteTasks);
      onRequestsChange?.(remoteTasks);
      setRules(remoteRules.length > 0 ? remoteRules : initialRules);
      setSelectedId((prev) => (prev && remoteTasks.some((t) => t.id === prev) ? prev : remoteTasks.find((t) => t.status === "En attente")?.id ?? remoteTasks[0]?.id ?? ""));
    } catch (error) {
      onToast("Chargement impossible", error instanceof Error ? error.message : "Erreur inconnue", "error");
    } finally {
      setLoading(false);
    }
  }, [backendActive, onRequestsChange, onToast]);

  useEffect(() => {
    if (initialSelectedId) {
      setTab("pending");
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId]);

  useEffect(() => {
    if (backendActive) {
      onRequestsChange?.(tasks);
    }
  }, [backendActive, onRequestsChange, tasks]);

  useEffect(() => {
    if (backendActive) {
      void loadRemote();
    }
  }, [backendActive, loadRemote]);

  useEffect(() => {
    if (backendActive) return;
    try { localStorage.setItem("archidoc-workflow-tasks", JSON.stringify(tasks)); } catch { /* stockage indisponible */ }
  }, [backendActive, tasks]);

  useEffect(() => {
    if (backendActive) return;
    try { localStorage.setItem("archidoc-workflow-rules", JSON.stringify(rules)); } catch { /* stockage indisponible */ }
  }, [backendActive, rules]);

  useEffect(() => {
    try { localStorage.setItem("archidoc-workflow-delegation", JSON.stringify(delegation)); } catch { /* stockage indisponible */ }
  }, [delegation]);

  useEffect(() => {
    try { localStorage.setItem("archidoc-workflow-reminders", JSON.stringify(autoReminders)); } catch { /* stockage indisponible */ }
  }, [autoReminders]);

  const visibleTasks = useMemo(() => {
    if (!backendActive) return tasks;
    return tasks.filter((t) => (tab === "pending" ? t.status === "En attente" : t.status !== "En attente"));
  }, [backendActive, tab, tasks]);

  const pendingCount = useMemo(() => (backendActive ? tasks.filter((t) => t.status === "En attente").length : tasks.length), [backendActive, tasks]);
  const historyCount = useMemo(() => (backendActive ? tasks.filter((t) => t.status !== "En attente").length : 0), [backendActive, tasks]);
  const selected = visibleTasks.find((t) => t.id === selectedId) ?? visibleTasks[0];
  const linkedDoc = selected?.documentId ? documents.find((d) => d.id === selected.documentId) : undefined;
  const linkedContract = selected?.contractId ? contracts.find((c) => c.id === selected.contractId) : undefined;

  const addRule = async () => {
    if (!ruleRange.trim() || !ruleValidators.trim()) {
      onToast("Champs requis", "Renseignez le seuil et les valideurs requis.", "error");
      return;
    }
    const stepCount = Math.max(1, Math.round(Number(ruleSteps) || 1));
    const delayHours = Math.max(1, Math.round(Number(ruleDelay) || 1));
    const newRule: Omit<ValidationRule, "id"> = {
      range: ruleRange.trim(),
      validators: ruleValidators.trim(),
      steps: `${stepCount} étape${stepCount > 1 ? "s" : ""}`,
      delay: delayHours >= 48 && delayHours % 24 === 0 ? `${delayHours / 24} jours` : `${delayHours} h`,
    };

    if (backendActive && userId) {
      setSavingRule(true);
      try {
        const saved = await createWorkflowRule(newRule, userId);
        setRules((prev) => [...prev, saved]);
      } catch (error) {
        onToast("Enregistrement impossible", error instanceof Error ? error.message : "Erreur inconnue", "error");
        return;
      } finally {
        setSavingRule(false);
      }
    } else {
      setRules((prev) => [...prev, newRule]);
    }

    setRuleOpen(false);
    setRuleRange("");
    setRuleValidators("");
    onToast("Règle ajoutée", backendActive ? "Le nouveau seuil de validation a été enregistré dans Supabase." : "Le nouveau seuil de validation a été enregistré localement.", "success");
  };

  const submitNewRequest = async () => {
    if (!backendActive || !userId) return;
    if (!newTitle.trim()) {
      onToast("Objet requis", "Indiquez l’objet de la demande de validation.", "error");
      return;
    }
    setCreatingRequest(true);
    try {
      const ref = newRef.trim() || `VAL-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      const created = await createWorkflowRequest(
        {
          reference: ref,
          title: newTitle.trim(),
          department: newDepartment,
          documentId: newDocumentId || undefined,
          contractId: newContractId || undefined,
          amount: Math.max(0, Number(newAmount) || 0),
          priority: newPriority,
          due: newDue,
          requesterName: userName,
          requesterInitials: userInitials,
        },
        userId,
      );
      setTasks((prev) => [created, ...prev]);
      setTab("pending");
      setSelectedId(created.id);
      onAudit?.("Création", `Demande de validation — ${created.title}`, created.reference);
      setNewOpen(false);
      setNewTitle("");
      setNewRef("");
      setNewContractId("");
      setNewDocumentId("");
      setNewAmount("");
      onToast("Demande soumise", `${created.reference} est en attente de validation.`, "success");
    } catch (error) {
      onToast("Soumission impossible", error instanceof Error ? error.message : "Erreur inconnue", "error");
    } finally {
      setCreatingRequest(false);
    }
  };

  const decide = async (decision: "approve" | "reject") => {
    if (!selected) return;
    if (decision === "reject" && !comment.trim()) {
      onToast("Commentaire requis", "Précisez les modifications attendues avant de renvoyer la demande.", "error");
      return;
    }

    if (backendActive && userId) {
      setSubmittingDecision(true);
      try {
        const updated = await decideWorkflowRequest(selected.id, decision, comment, userId, selected.comments);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        onAudit?.("Validation", `${decision === "approve" ? "Accord" : "Modifications"} — ${selected.title}`, selected.reference);
        onToast(
          decision === "approve" ? "Validation enregistrée" : "Demande renvoyée",
          decision === "approve" ? `${selected.reference} passe à l’étape suivante.` : `Votre commentaire a été transmis à ${selected.requester}.`,
          decision === "approve" ? "success" : "warning",
        );
        setComment("");
      } catch (error) {
        onToast("Décision impossible", error instanceof Error ? error.message : "Erreur inconnue", "error");
      } finally {
        setSubmittingDecision(false);
      }
      return;
    }

    setTasks((prev) => prev.filter((t) => t.id !== selected.id));
    setSelectedId(tasks.find((t) => t.id !== selected.id)?.id ?? "");
    onToast(
      decision === "approve" ? "Validation enregistrée" : "Demande renvoyée",
      decision === "approve" ? `${selected.reference} passe à l’étape suivante. Le demandeur est notifié.` : `Votre commentaire a été transmis à ${selected.requester}.`,
      decision === "approve" ? "success" : "warning",
    );
    setComment("");
  };

  const handleSelectContractForNew = (contractId: string) => {
    setNewContractId(contractId);
    const contract = contracts.find((c) => c.id === contractId);
    if (contract) {
      if (!newTitle.trim()) setNewTitle(`Validation — ${contract.title}`);
      if (!newRef.trim()) setNewRef(contract.reference);
      setNewDepartment(contract.department);
      if (!newAmount) setNewAmount(String(contract.amount));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workflows"
        title="Centre de validation"
        description="Examinez les demandes, commentez les pièces et suivez chaque circuit jusqu’à la signature et l’archivage."
        actions={
          <>
            <Button variant="secondary" onClick={() => document.getElementById("workflow-rules")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              <Settings2 size={16} /> Configurer les circuits
            </Button>
            {backendActive && (
              <Button variant="primary" onClick={() => setNewOpen(true)}>
                <Plus size={16} /> Nouvelle demande
              </Button>
            )}
          </>
        }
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
                  <span className={cn("relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl border-2 transition-all", step.done ? "border-emerald-500 bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" : step.current ? "border-brand-500 bg-brand-50 text-brand-700 shadow-lg shadow-brand-500/15 dark:bg-brand-400/15 dark:text-brand-300" : "border-slate-200 bg-white text-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-600")}>
                    {step.done ? <Check size={19} strokeWidth={2.7} /> : <step.icon size={19} />}
                    {step.current && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-amber-400 dark:border-[#131c2e]" />}
                  </span>
                  <p className={cn("mt-2.5 text-[11px] font-semibold", step.done ? "text-emerald-600 dark:text-emerald-400" : step.current ? "text-brand-700 dark:text-brand-300" : "text-slate-400")}>{step.label}</p>
                  <p className="mt-0.5 text-[9px] text-slate-400">{step.done ? "Terminé" : step.current ? "En cours" : "À venir"}</p>
                </div>
                {index < steps.length - 1 && <div className={cn("mt-5 h-0.5 flex-1 rounded-full", step.done ? "bg-emerald-400" : "bg-slate-200 dark:bg-slate-700")} />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {backendActive && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900/50">
            <button
              type="button"
              onClick={() => setTab("pending")}
              className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", tab === "pending" ? "bg-brand-400 text-black" : "text-slate-500 hover:text-slate-800 dark:text-slate-400")}
            >
              En attente ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setTab("history")}
              className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", tab === "history" ? "bg-brand-400 text-black" : "text-slate-500 hover:text-slate-800 dark:text-slate-400")}
            >
              Décisions traitées ({historyCount})
            </button>
          </div>
          {!canValidate && <Badge tone="slate">Lecture seule · rôle non valideur</Badge>}
        </div>
      )}

      {loading ? (
        <section className="card flex min-h-72 items-center justify-center">
          <Loader2 size={24} className="animate-spin text-brand-700 dark:text-brand-300" />
        </section>
      ) : visibleTasks.length === 0 ? (
        <section className="card">
          <div className="flex min-h-80 flex-col items-center justify-center px-6 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15"><CheckCircle2 size={30} /></span>
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
              {tab === "history" ? "Aucune décision enregistrée" : "Tout est à jour !"}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {tab === "history" ? "Les demandes validées ou renvoyées apparaîtront ici." : "Aucune validation ne requiert votre attention."}
            </p>
            {!backendActive ? (
              <Button variant="secondary" className="mt-5" onClick={() => setTasks(initialTasks)}><RefreshCw size={15} /> Restaurer les exemples</Button>
            ) : tab === "pending" ? (
              <Button variant="primary" className="mt-5" onClick={() => setNewOpen(true)}><Plus size={15} /> Nouvelle demande</Button>
            ) : null}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[350px_minmax(0,1fr)]">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 p-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Mes validations</h2>
                <p className="mt-0.5 text-[10.5px] text-slate-400">
                  {visibleTasks.length} demande{visibleTasks.length > 1 ? "s" : ""} {tab === "history" ? "traitée(s)" : "en attente"}
                </p>
              </div>
              <Badge tone={tab === "history" ? "slate" : "amber"} dot>{visibleTasks.filter((t) => t.priority !== "Normale").length} urgentes</Badge>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleTasks.map((task) => (
                <button key={task.id} type="button" onClick={() => setSelectedId(task.id)} className={cn("w-full border-l-2 p-4 text-left transition-colors", selected?.id === task.id ? "border-l-brand-500 bg-brand-50/60 dark:bg-brand-400/[0.07]" : "border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40")}>
                  <div className="flex items-start gap-2.5">
                    <Avatar initials={task.initials} color={task.color} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold leading-relaxed text-slate-800 dark:text-slate-100">{task.title}</p>
                      <p className="mt-0.5 font-mono text-[9px] text-slate-400">{task.reference}</p>
                    </div>
                    {task.priority !== "Normale" && <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", task.priority === "Critique" ? "bg-rose-500" : "bg-amber-500")} />}
                  </div>
                  <div className="mt-3 flex items-center justify-between pl-9">
                    <span className="text-[10px] text-slate-400"><Clock3 size={10} className="mr-1 inline" />{/^\d{4}-\d{2}-\d{2}$/.test(task.due) ? fmtDate(task.due) : task.due}</span>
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
                    {backendActive && (
                      <Badge tone={selected.status === "Validée" ? "green" : selected.status === "Modifications demandées" ? "amber" : "indigo"}>
                        {selected.status}
                      </Badge>
                    )}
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
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">Service</p><p className="mt-1 truncate text-sm font-bold text-slate-800 dark:text-slate-100">{selected.department}</p></div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">Échéance</p><p className="mt-1 text-sm font-bold text-amber-600 dark:text-amber-400">{/^\d{4}-\d{2}-\d{2}$/.test(selected.due) ? fmtDate(selected.due) : selected.due}</p></div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">Pièces et dossiers rattachés</h3>
                    <div className="mt-2.5 space-y-2">
                      {linkedDoc && (
                        <button type="button" onClick={() => onOpenDocument?.(linkedDoc)} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/40 dark:border-slate-700 dark:hover:border-brand-500/30">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-500/15"><FileCheck2 size={15} /></span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">{linkedDoc.title}</span><span className="text-[9.5px] text-slate-400">{linkedDoc.reference} · v{linkedDoc.version} · {linkedDoc.format}</span></span>
                          <ChevronRight size={14} className="text-slate-300" />
                        </button>
                      )}
                      {linkedContract && (
                        <button type="button" onClick={() => onOpenContract?.(linkedContract)} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/40 dark:border-slate-700 dark:hover:border-brand-500/30">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><FileSignature size={15} /></span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">{linkedContract.title}</span><span className="text-[9.5px] text-slate-400">{linkedContract.reference} · {linkedContract.party}</span></span>
                          <ChevronRight size={14} className="text-slate-300" />
                        </button>
                      )}
                      {!linkedDoc && !linkedContract && ["Contrat — version finale.pdf", "Annexe financière.xlsx", "Fiche de demande.pdf"].map((file, i) => (
                        <button key={file} type="button" onClick={() => setPreviewFile(file)} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/40 dark:border-slate-700 dark:hover:border-brand-500/30">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-500/15"><FileCheck2 size={15} /></span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">{file}</span><span className="text-[9.5px] text-slate-400">Version {i + 1} · PDF/A · Empreinte vérifiée</span></span>
                          <ChevronRight size={14} className="text-slate-300" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {selected.lastComment && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/40">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Dernier commentaire enregistré</p>
                      <p className="mt-1 text-slate-700 dark:text-slate-200">{selected.lastComment}</p>
                    </div>
                  )}

                  {selected.status === "En attente" && (
                    <div>
                      <label htmlFor="validation-comment" className="text-xs font-semibold text-slate-800 dark:text-slate-100">Commentaire de validation</label>
                      <textarea id="validation-comment" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ajoutez un commentaire ou une réserve…" className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-900/60 dark:text-white" />
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Progression</p>
                    <div className="mt-3 flex items-end gap-1"><span className="font-display text-2xl font-bold text-brand-700 dark:text-brand-300">{selected.currentStep}</span><span className="pb-1 text-xs text-slate-400">/ 7 étapes</span></div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-500" style={{ width: `${Math.round((selected.currentStep / 7) * 100)}%` }} /></div>
                    <div className="mt-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-[10.5px]"><CheckCircle2 size={13} className="text-emerald-500" /><span className="text-slate-500 dark:text-slate-400">Relecture juridique</span><span className="ml-auto text-slate-400">Terminée</span></div>
                      <div className="flex items-center gap-2 text-[10.5px]"><Clock3 size={13} className={selected.status === "Validée" ? "text-emerald-500" : "text-amber-500"} /><span className="text-slate-500 dark:text-slate-400">{selected.status === "Validée" ? "Validation accordée" : "Votre validation"}</span><span className="ml-auto font-semibold text-amber-500">{selected.status}</span></div>
                      <div className="flex items-center gap-2 text-[10.5px]"><FileSignature size={13} className="text-slate-300" /><span className="text-slate-400">Signature électronique</span></div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Délégation & relances</p>
                    <Toggle checked={delegation} onChange={(value) => { setDelegation(value); onToast(value ? "Délégation activée" : "Délégation désactivée", "Préférence conservée dans ce navigateur.", "info"); }} label="Déléguer mon visa" description="Préférence locale du navigateur" />
                    <Toggle checked={autoReminders} onChange={(value) => { setAutoReminders(value); onToast(value ? "Relances activées" : "Relances désactivées", "Préférence conservée dans ce navigateur.", "info"); }} label="Relances automatiques" description="Toutes les 48 heures · préférence locale" />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/20 sm:px-6">
                <p className="flex items-center gap-1.5 text-[10px] text-slate-400"><MessageSquareText size={13} /> {selected.comments} commentaire{selected.comments > 1 ? "s" : ""} · Historique complet disponible</p>
                {selected.status === "En attente" && (
                  <div className="flex gap-2">
                    <Button variant="secondary" disabled={!canValidate || submittingDecision} onClick={() => { void decide("reject"); }}><X size={15} /> Demander des modifications</Button>
                    <Button variant="primary" disabled={!canValidate || submittingDecision} onClick={() => { void decide("approve"); }}>
                      {submittingDecision ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Valider et transmettre
                    </Button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      <section id="workflow-rules" className="card scroll-mt-24 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Règles de validation par montant</h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {backendActive ? "Circuit paramétrable pour les contrats fournisseurs · synchronisé avec Supabase" : "Circuit paramétrable pour les contrats fournisseurs · enregistré dans ce navigateur"}
            </p>
          </div>
          {(!backendActive || canConfigureRules) && (
            <Button size="sm" variant="secondary" onClick={() => setRuleOpen(true)}><Plus size={14} /> Ajouter une règle</Button>
          )}
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-xs">
            <thead><tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800"><th className="pb-3 font-semibold">Seuil</th><th className="pb-3 font-semibold">Valideurs requis</th><th className="pb-3 font-semibold">Circuit</th><th className="pb-3 font-semibold">Délai cible</th><th className="pb-3 text-right font-semibold">Statut</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rules.map((rule, i) => (
                <tr key={rule.id ?? `${rule.range}-${i}`}><td className="py-3.5 font-semibold text-slate-700 dark:text-slate-200"><CircleDollarSign size={13} className="mr-2 inline text-brand-700" />{rule.range}</td><td className="py-3.5 text-slate-500 dark:text-slate-400">{rule.validators}</td><td className="py-3.5"><Badge tone="slate">{rule.steps}</Badge></td><td className="py-3.5 text-slate-500 dark:text-slate-400">{rule.delay}</td><td className="py-3.5 text-right"><Badge tone={i === rules.length - 1 ? "violet" : "green"} dot>Actif</Badge></td></tr>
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
            <FileCheck2 size={30} className="text-brand-700 dark:text-brand-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">{previewFile}</p>
            <p className="mt-1 text-[11px] text-slate-400">Rattachez un document ou contrat réel lors de la création de la demande pour l’ouvrir directement.</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={ruleOpen}
        onClose={() => setRuleOpen(false)}
        title="Nouvelle règle de validation"
        description="Définissez un seuil, les valideurs et le délai cible du circuit."
        size="md"
        footer={<><Button variant="secondary" onClick={() => setRuleOpen(false)} disabled={savingRule}>Annuler</Button><Button variant="primary" onClick={() => { void addRule(); }} disabled={savingRule}><Save size={15} /> {savingRule ? "Enregistrement…" : "Enregistrer la règle"}</Button></>}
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

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Nouvelle demande de validation"
        description="Soumettez un document ou un contrat dans le circuit d’approbation Supabase."
        size="md"
        footer={<><Button variant="secondary" onClick={() => setNewOpen(false)} disabled={creatingRequest}>Annuler</Button><Button variant="primary" onClick={() => { void submitNewRequest(); }} disabled={creatingRequest}><Plus size={15} /> {creatingRequest ? "Envoi…" : "Soumettre la demande"}</Button></>}
      >
        <div className="space-y-4 p-5 sm:p-6">
          <Field label="Objet de la demande" required><Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Ex. : Visa contrat maintenance serveurs" autoFocus /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Contrat rattaché">
              <Select value={newContractId} onChange={(e) => handleSelectContractForNew(e.target.value)}>
                <option value="">Aucun contrat</option>
                {contracts.map((c) => <option key={c.id} value={c.id}>{c.reference} · {c.title}</option>)}
              </Select>
            </Field>
            <Field label="Document rattaché">
              <Select value={newDocumentId} onChange={(e) => setNewDocumentId(e.target.value)}>
                <option value="">Aucun document</option>
                {documents.map((d) => <option key={d.id} value={d.id}>{d.reference} · {d.title}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Service"><Select value={newDepartment} onChange={(e) => setNewDepartment(e.target.value as Department)}>{DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}</Select></Field>
            <Field label="Priorité"><Select value={newPriority} onChange={(e) => setNewPriority(e.target.value as WorkflowRequest["priority"])}><option value="Normale">Normale</option><option value="Haute">Haute</option><option value="Critique">Critique</option></Select></Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Référence"><Input value={newRef} onChange={(e) => setNewRef(e.target.value)} placeholder="Auto" /></Field>
            <Field label="Montant (GNF)"><Input type="number" min="0" value={newAmount} onChange={(e) => setNewAmount(e.target.value)} placeholder="0" /></Field>
            <Field label="Échéance"><Input type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} /></Field>
          </div>
        </div>
      </Modal>
    </div>
  );
}
