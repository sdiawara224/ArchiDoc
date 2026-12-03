import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  BookOpenCheck,
  ChevronRight,
  Clock3,
  Download,
  Folder,
  FolderOpen,
  FolderPlus,
  Hash,
  LockKeyhole,
  Scale,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Badge, Button, Field, Input, Modal, PageHeader, Select, downloadBlob } from "@/components/ui";
import { CLASSIFICATION_PLAN, INITIAL_DOCUMENTS, cn, type ArchiveDocument, type ClassificationPlanEntry, type Department } from "@/lib/archidoc";
import { createClassificationPlan, fetchClassificationPlans } from "@/lib/backend";

interface ClassificationViewProps {
  documents: ArchiveDocument[];
  demoData: boolean;
  backendActive?: boolean;
  canManagePlans?: boolean;
  userId?: string;
  onOpenDepartment?: (department: Department) => void;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

type Plan = { code: string; label: string; children: string[] };
type CustomPlan = ClassificationPlanEntry;

const BASE_COUNTS: Record<string, number> = { DIR: 428, FIN: 3_042, RH: 1_264, JUR: 1_995, ACH: 1_807, COM: 1_453, TEC: 1_816, ADM: 1_042 };
const PLAN_DEPARTMENT: Record<string, Department> = {
  DIR: "Direction générale",
  FIN: "Finances & comptabilité",
  RH: "Ressources humaines",
  JUR: "Juridique",
  ACH: "Achats",
  COM: "Commercial",
  TEC: "Technique & projets",
  ADM: "Administration",
};
const retention: Record<string, string> = {
  DIR: "Conservation définitive / 10 ans",
  FIN: "10 ans",
  RH: "À valider avec le juriste",
  JUR: "10 ans après la fin du contrat",
  ACH: "10 ans",
  COM: "5 ans après la fin du contrat",
  TEC: "Conservation définitive",
  ADM: "10 ans / selon la pièce",
};

function loadCustomPlans(): CustomPlan[] {
  try {
    const saved = JSON.parse(localStorage.getItem("archidoc-custom-plans") ?? "null") as CustomPlan[] | null;
    if (Array.isArray(saved)) return saved.filter((plan) => plan && typeof plan.code === "string" && typeof plan.label === "string" && Array.isArray(plan.children));
  } catch {
    // stockage indisponible ou JSON invalide
  }
  return [];
}

export default function ClassificationView({
  documents,
  demoData,
  backendActive = false,
  canManagePlans = true,
  userId,
  onOpenDepartment,
  onToast,
}: ClassificationViewProps) {
  const [customPlans, setCustomPlans] = useState<CustomPlan[]>(() => (backendActive ? [] : loadCustomPlans()));
  const [savingPlan, setSavingPlan] = useState(false);
  const [selectedCode, setSelectedCode] = useState("JUR");
  const [expanded, setExpanded] = useState<string[]>(CLASSIFICATION_PLAN.map((p) => p.code));
  const [query, setQuery] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [durationsOpen, setDurationsOpen] = useState(false);
  const [referencesOpen, setReferencesOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newRetention, setNewRetention] = useState("10 ans");
  const [newChildren, setNewChildren] = useState("");
  const plans: Plan[] = useMemo(() => [...CLASSIFICATION_PLAN, ...customPlans], [customPlans]);
  const selected = plans.find((p) => p.code === selectedCode) ?? plans[0];
  const retentionFor = (code: string) => customPlans.find((plan) => plan.code === code)?.retention ?? retention[code] ?? "À définir";

  useEffect(() => {
    if (!backendActive) return;
    let cancelled = false;
    fetchClassificationPlans()
      .then((rows) => {
        if (cancelled) return;
        setCustomPlans(rows);
        setExpanded((prev) => Array.from(new Set([...prev, ...rows.map((r) => r.code)])));
      })
      .catch((error) => {
        if (!cancelled) onToast("Chargement impossible", error instanceof Error ? error.message : "Erreur inconnue", "error");
      });
    return () => { cancelled = true; };
  }, [backendActive, onToast]);

  useEffect(() => {
    if (backendActive) return;
    try { localStorage.setItem("archidoc-custom-plans", JSON.stringify(customPlans)); } catch { /* stockage indisponible */ }
  }, [backendActive, customPlans]);

  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    plans.forEach((plan) => {
      const department = PLAN_DEPARTMENT[plan.code];
      if (!department) {
        result[plan.code] = 0;
        return;
      }
      const current = documents.filter((doc) => doc.department === department).length;
      const initial = INITIAL_DOCUMENTS.filter((doc) => doc.department === department).length;
      result[plan.code] = demoData ? (BASE_COUNTS[plan.code] ?? 0) + current - initial : current;
    });
    return result;
  }, [documents, demoData, plans]);
  const totalCount = demoData
    ? 12_847 + documents.length - INITIAL_DOCUMENTS.length
    : documents.length;

  const toggle = (code: string) => setExpanded((prev) => prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]);

  const exportPlan = () => {
    const rows = ["Code;Rubrique;Sous-rubrique;Durée de conservation", ...plans.flatMap((p) => (p.children.length > 0 ? p.children : [""]).map((child) => `${p.code};${p.label};${child};${retentionFor(p.code)}`))];
    downloadBlob(`\ufeff${rows.join("\n")}`, "archidoc-plan-classement.csv", "text/csv;charset=utf-8");
    onToast("Plan de classement exporté", "L’arborescence et les règles de conservation ont été exportées.", "success");
  };

  const addPlan = async () => {
    const code = newCode.trim().toUpperCase();
    const label = newLabel.trim();
    if (!/^[A-Z0-9]{2,8}$/.test(code) || !label) {
      onToast("Rubrique invalide", "Saisissez un code de 2 à 8 lettres ou chiffres et un libellé.", "error");
      return;
    }
    if (plans.some((plan) => plan.code === code)) {
      onToast("Code déjà utilisé", `La rubrique ${code} existe déjà dans le plan.`, "error");
      return;
    }
    const children = newChildren.split(",").map((child) => child.trim()).filter(Boolean);
    const entry: CustomPlan = { code, label, children, retention: newRetention };

    if (backendActive && userId) {
      setSavingPlan(true);
      try {
        const saved = await createClassificationPlan(entry, userId);
        setCustomPlans((prev) => [...prev, saved]);
      } catch (error) {
        onToast("Création impossible", error instanceof Error ? error.message : "Erreur inconnue", "error");
        return;
      } finally {
        setSavingPlan(false);
      }
    } else {
      setCustomPlans((prev) => [...prev, entry]);
    }

    setExpanded((prev) => [...prev, code]);
    setSelectedCode(code);
    setNewOpen(false);
    setNewCode("");
    setNewLabel("");
    setNewChildren("");
    onToast("Rubrique créée", backendActive ? `${code} · ${label} a été enregistré dans Supabase.` : `${code} · ${label} a été ajouté au plan local.`, "success");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Référentiel documentaire"
        title="Plan de classement"
        description="Organisez les documents par direction, service et type de dossier. Chaque versement applique une règle de conservation et une numérotation automatique."
        actions={
          <>
            <Button variant="secondary" onClick={exportPlan}><Download size={16} /> Exporter</Button>
            {(!backendActive || canManagePlans) && (
              <Button variant="primary" onClick={() => setNewOpen(true)}><FolderPlus size={16} /> Nouvelle rubrique</Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 p-4 dark:border-slate-800">
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher une rubrique…" className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-900/50 dark:text-white" />
            </div>
          </div>
          <div className="max-h-[680px] overflow-y-auto p-3">
            <div className="mb-1 flex items-center gap-2 px-2 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Archive size={15} className="text-brand-700 dark:text-brand-300" /> Fonds d’archives
              <Badge tone="slate" className="ml-auto px-2 py-0.5 text-[9px]">{totalCount.toLocaleString("fr-FR")}</Badge>
            </div>
            <div className="space-y-0.5">
              {plans.map((plan) => {
                const matches = !query || plan.label.toLocaleLowerCase("fr").includes(query.toLocaleLowerCase("fr")) || plan.children.some((c) => c.toLocaleLowerCase("fr").includes(query.toLocaleLowerCase("fr")));
                if (!matches) return null;
                const isExpanded = expanded.includes(plan.code);
                const isSelected = selectedCode === plan.code;
                return (
                  <div key={plan.code}>
                    <div className={cn("flex items-center rounded-xl transition-colors", isSelected ? "bg-brand-50 dark:bg-brand-400/10" : "hover:bg-slate-50 dark:hover:bg-slate-800/50")}>
                      <button type="button" onClick={() => toggle(plan.code)} className="flex h-9 w-8 items-center justify-center text-slate-400" aria-label={isExpanded ? "Réduire" : "Développer"}>
                        <ChevronRight size={14} className={cn("transition-transform", isExpanded && "rotate-90")} />
                      </button>
                      <button type="button" onClick={() => setSelectedCode(plan.code)} className="flex min-w-0 flex-1 items-center gap-2 py-2 pr-3 text-left">
                        {isExpanded ? <FolderOpen size={16} className={isSelected ? "text-brand-700 dark:text-brand-300" : "text-amber-500"} /> : <Folder size={16} className={isSelected ? "text-brand-700 dark:text-brand-300" : "text-amber-500"} />}
                        <span className={cn("truncate text-[11.5px] font-semibold", isSelected ? "text-brand-800 dark:text-brand-300" : "text-slate-600 dark:text-slate-300")}><span className="mr-1.5 font-mono text-[9px] text-slate-400">{plan.code}</span>{plan.label}</span>
                        <span className="ml-auto text-[9px] tabular-nums text-slate-400">{(counts[plan.code] ?? 0).toLocaleString("fr-FR")}</span>
                      </button>
                    </div>
                    {isExpanded && (
                      <div className="ml-[26px] border-l border-slate-200 py-1 pl-3 dark:border-slate-700">
                        {plan.children.map((child) => (
                          <button key={child} type="button" onClick={() => setSelectedCode(plan.code)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] text-slate-500 transition-colors hover:bg-slate-50 hover:text-brand-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-brand-300">
                            <Folder size={13} className="shrink-0 text-slate-300 dark:text-slate-600" />
                            <span className="truncate">{child}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <div className="space-y-5">
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-start gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-500 dark:bg-amber-500/15"><FolderOpen size={24} /></span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-400"><span>Fonds d’archives</span><ChevronRight size={11} /><span className="font-mono text-brand-700 dark:text-brand-300">{selected.code}</span></div>
                <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">{selected.label}</h2>
                <p className="mt-1 text-xs text-slate-400">{selected.children.length} sous-rubriques · {(counts[selected.code] ?? 0).toLocaleString("fr-FR")} documents</p>
              </div>
              <div className="flex items-center gap-2">
                {onOpenDepartment && PLAN_DEPARTMENT[selected.code] && (
                  <Button size="sm" variant="secondary" onClick={() => onOpenDepartment(PLAN_DEPARTMENT[selected.code])}>
                    Voir les documents
                  </Button>
                )}
                <Badge tone="green" dot>Active</Badge>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50"><Clock3 size={16} className="text-brand-700" /><p className="mt-2 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Conservation</p><p className="mt-1 text-xs font-semibold leading-relaxed text-slate-700 dark:text-slate-200">{retentionFor(selected.code)}</p></div>
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50"><Hash size={16} className="text-brand-700" /><p className="mt-2 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Numérotation</p><p className="mt-1 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">{selected.code}-[TYPE]-{new Date().getFullYear()}-0001</p></div>
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50"><LockKeyhole size={16} className="text-emerald-500" /><p className="mt-2 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Confidentialité</p><p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">Interne par défaut</p></div>
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">Sous-rubriques et types de dossiers</h3>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {selected.children.map((child, index) => (
                  <button key={child} type="button" onClick={() => onToast(child, `Rubrique ${selected.code} · ${retentionFor(selected.code)}`, "info")} className="group flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition-all hover:border-brand-200 hover:bg-brand-50/40 dark:border-slate-700 dark:hover:border-brand-500/30">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-500 dark:bg-amber-500/15"><Folder size={16} /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-700 dark:text-slate-200">{child}</span><span className="mt-0.5 block font-mono text-[9px] text-slate-400">{selected.code}-{String(index + 1).padStart(2, "0")}</span></span>
                    <ChevronRight size={14} className="text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><Clock3 size={19} /></span><div><h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Cycle de vie du document</h3><p className="text-[11px] text-slate-400">Sort final contrôlé et destruction sur procès-verbal</p></div></div>
            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
              {[
                { step: "01", title: "Document actif", text: "Utilisation courante, versions et modification selon les droits.", color: "emerald" },
                { step: "02", title: "Archive intermédiaire", text: "Consultation rare, document verrouillé, emprunts tracés.", color: "blue" },
                { step: "03", title: "Sort final", text: "Destruction validée ou conservation définitive.", color: "violet" },
              ].map((stage, i) => (
                <div key={stage.step} className="relative rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                  <span className={cn("text-[10px] font-black tracking-widest", stage.color === "emerald" ? "text-emerald-500" : stage.color === "blue" ? "text-sky-500" : "text-brand-700 dark:text-brand-300")}>ÉTAPE {stage.step}</span>
                  <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-100">{stage.title}</p>
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-400">{stage.text}</p>
                  {i < 2 && <ChevronRight size={16} className="absolute -right-2.5 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-white text-slate-300 dark:bg-[#131c2e] md:block" />}
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-col gap-4 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-5 dark:border-amber-500/20 dark:bg-amber-500/[0.06] sm:flex-row">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"><Scale size={20} /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">Durées à valider juridiquement</h3><Badge tone="amber">OHADA · Guinée</Badge></div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-amber-800/80 dark:text-amber-200/70">Les livres comptables et pièces justificatives sont paramétrés à <strong>10 ans</strong>. Les contrats, dossiers du personnel, documents sociaux et fiscaux doivent être confirmés par un juriste avant application. Un gel juridique bloque toute destruction.</p>
              <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="secondary" className="border-amber-200 bg-white/80 dark:border-amber-500/20 dark:bg-slate-800" onClick={() => setDurationsOpen(true)}><BookOpenCheck size={14} /> Tableau des durées</Button><Button size="sm" variant="ghost" onClick={() => setReferencesOpen(true)}><ShieldCheck size={14} /> Référentiels</Button></div>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Nouvelle rubrique"
        description={backendActive ? "Ajoutez une rubrique personnalisée au plan de classement Supabase." : "Ajoutez une rubrique personnalisée au plan de classement de ce navigateur."}
        size="md"
        footer={<><Button variant="secondary" onClick={() => setNewOpen(false)} disabled={savingPlan}>Annuler</Button><Button variant="primary" onClick={() => { void addPlan(); }} disabled={savingPlan}><FolderPlus size={15} /> {savingPlan ? "Enregistrement…" : "Créer la rubrique"}</Button></>}
      >
        <div className="space-y-4 p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
            <Field label="Code" required hint="2 à 8 caractères"><Input value={newCode} onChange={(e) => setNewCode(e.target.value.toUpperCase())} placeholder="QHSE" maxLength={8} autoFocus /></Field>
            <Field label="Libellé" required><Input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Ex. : Qualité, hygiène et sécurité" /></Field>
          </div>
          <Field label="Durée de conservation"><Select value={newRetention} onChange={(e) => setNewRetention(e.target.value)}><option>5 ans</option><option>10 ans</option><option>10 ans après la fin du contrat</option><option>Conservation définitive</option><option>À valider avec le juriste</option></Select></Field>
          <Field label="Sous-rubriques" hint="Séparez les libellés par des virgules."><Input value={newChildren} onChange={(e) => setNewChildren(e.target.value)} placeholder="Procédures, Audits, Incidents" /></Field>
        </div>
      </Modal>

      <Modal
        open={durationsOpen}
        onClose={() => setDurationsOpen(false)}
        title="Tableau de gestion des durées"
        description="Durées indicatives du plan de classement, à valider selon les obligations légales applicables."
        size="lg"
        footer={<Button variant="secondary" onClick={() => setDurationsOpen(false)}>Fermer</Button>}
      >
        <div className="overflow-x-auto p-5 sm:p-6">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead><tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-700"><th className="pb-3">Code</th><th className="pb-3">Rubrique</th><th className="pb-3">Conservation</th><th className="pb-3 text-right">Sous-rubriques</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {plans.map((plan) => <tr key={plan.code}><td className="py-3 font-mono font-semibold text-brand-700 dark:text-brand-300">{plan.code}</td><td className="py-3 font-medium text-slate-700 dark:text-slate-200">{plan.label}</td><td className="py-3 text-slate-500 dark:text-slate-400">{retentionFor(plan.code)}</td><td className="py-3 text-right text-slate-500">{plan.children.length}</td></tr>)}
            </tbody>
          </table>
        </div>
      </Modal>

      <Modal
        open={referencesOpen}
        onClose={() => setReferencesOpen(false)}
        title="Référentiels d’archivage"
        description="Cadres de référence cités par ArchiDoc — aucune certification n’est revendiquée."
        size="md"
        footer={<Button variant="secondary" onClick={() => setReferencesOpen(false)}>Fermer</Button>}
      >
        <div className="space-y-3 p-5 sm:p-6">
          {[
            ["NF Z42-013 / ISO 14641", "Exigences relatives à la conception et à l’exploitation d’un système d’archivage électronique probant."],
            ["ISO 15489", "Principes de management des documents d’activité et de leurs métadonnées."],
            ["ISO 27001", "Exigences de management de la sécurité de l’information."],
          ].map(([name, description]) => <div key={name} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{name}</p><p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{description}</p></div>)}
        </div>
      </Modal>
    </div>
  );
}
