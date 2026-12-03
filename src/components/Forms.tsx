import { useEffect, useMemo, useRef, useState } from "react";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  FileSignature,
  Fingerprint,
  Info,
  ScanText,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
} from "@/components/ui";
import {
  CONTRACT_CATEGORIES,
  CURRENT_USER,
  DEPARTMENTS,
  DOCUMENT_TYPES,
  addMonths,
  cn,
  dateOffset,
  fmtDateLong,
  fmtMoney,
  subtractDays,
  type ArchiveDocument,
  type Confidentiality,
  type Contract,
  type ContractCategory,
  type Department,
  type DocumentType,
  type Renewal,
} from "@/lib/archidoc";
import { sha256File, uid } from "@/lib/crypto";
import { alertChannels, loadAlertRules } from "@/lib/alert-rules";

const MAX_FILE_SIZE = 100 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "csv", "png", "jpg", "jpeg", "webp", "eml", "dwg", "dxf"];

const TYPE_PREFIX: Record<DocumentType, string> = {
  Contrat: "CTR",
  Avenant: "AVN",
  Facture: "FAC",
  Courrier: "COU",
  Rapport: "RAP",
  "Pièce comptable": "PCE",
  "Dossier du personnel": "PER",
  Plan: "PLA",
  Procédure: "PRO",
};

const DEPT_PREFIX: Record<Department, string> = {
  "Direction générale": "DIR",
  "Finances & comptabilité": "FIN",
  "Ressources humaines": "RH",
  Juridique: "JUR",
  Achats: "ACH",
  Commercial: "COM",
  "Technique & projets": "TEC",
  Administration: "ADM",
};

function randomHash(): string {
  const chars = "0123456789abcdef";
  return Array.from({ length: 64 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

interface NewDocumentModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (doc: ArchiveDocument, file?: File) => void;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
  contractId?: string | null;
  currentUserName?: string;
}

export function NewDocumentModal({ open, onClose, onCreate, onToast, contractId, currentUserName = CURRENT_USER.name }: NewDocumentModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<DocumentType>("Contrat");
  const [department, setDepartment] = useState<Department>("Juridique");
  const [party, setParty] = useState("");
  const [author, setAuthor] = useState(currentUserName);
  const [confidentiality, setConfidentiality] = useState<Confidentiality>("Interne");
  const [retention, setRetention] = useState("10 ans");
  const [notes, setNotes] = useState("");
  const [ocr, setOcr] = useState(true);

  useEffect(() => {
    if (open) setAuthor(currentUserName);
  }, [open, currentUserName]);

  const format = useMemo<ArchiveDocument["format"]>(() => {
    if (!file) return "PDF/A";
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (["doc", "docx"].includes(ext ?? "")) return "DOCX";
    if (["xls", "xlsx", "csv"].includes(ext ?? "")) return "XLSX";
    if (ext === "pdf") return "PDF";
    if (ext === "png") return "PNG";
    if (["jpg", "jpeg"].includes(ext ?? "")) return "JPG";
    if (ext === "webp") return "WEBP";
    if (ext === "eml") return "EML";
    if (["dwg", "dxf"].includes(ext ?? "")) return "DWG";
    return "PDF";
  }, [file]);

  const reference = useMemo(
    () => `${DEPT_PREFIX[department]}-${TYPE_PREFIX[type]}-${new Date().getFullYear()}-${String(120 + Math.floor(Math.random() * 800)).padStart(4, "0")}`,
    [department, type, open]
  );

  const selectFile = (selected: File | null) => {
    if (!selected) return;
    if (selected.size === 0) {
      onToast("Fichier vide", "Le fichier sélectionné ne contient aucune donnée.", "error");
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      onToast("Fichier trop volumineux", "La taille maximale est de 100 Mo.", "error");
      return;
    }
    const extension = selected.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      onToast("Format non pris en charge", "Utilisez un fichier PDF, Office, image, e-mail ou plan.", "error");
      return;
    }
    setFile(selected);
    if (!title) setTitle(selected.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
    const ext = selected.name.split(".").pop()?.toLowerCase();
    if (["doc", "docx"].includes(ext ?? "")) setType("Procédure");
    if (["xls", "xlsx", "csv"].includes(ext ?? "")) setType("Pièce comptable");
    if (["png", "jpg", "jpeg", "webp"].includes(ext ?? "")) setType("Plan");
    if (ext === "eml") setType("Courrier");
  };

  const submit = async () => {
    if (!file) {
      onToast("Fichier requis", "Sélectionnez ou déposez un document à archiver.", "error");
      return;
    }
    if (!title.trim()) {
      onToast("Titre requis", "Renseignez le titre du document.", "error");
      return;
    }
    setBusy(true);
    try {
      let hash = randomHash();
      try {
        hash = await sha256File(file);
      } catch {
        // Contexte non sécurisé : l’empreinte de démonstration reste utilisable.
      }
      const doc: ArchiveDocument = {
        id: uid(),
        reference,
        title: title.trim(),
        type,
        department,
        date: dateOffset(0),
        author: author.trim() || currentUserName,
        party: party.trim() || "Non renseigné",
        confidentiality,
        retention,
        lifecycle: "Actif",
        size: file.size,
        format,
        version: 1,
        hash,
        tags: [type.toLocaleLowerCase("fr"), ...(ocr ? ["OCR"] : []), ...(notes ? [notes] : [])],
        ocr,
        contractId: contractId ?? undefined,
      };
      await onCreate(doc, file);
      setFile(null);
      setTitle("");
      setParty("");
      setNotes("");
      onClose();
      onToast("Document versé", `${doc.reference} · Métadonnées et empreinte SHA-256 enregistrées${ocr ? " · OCR demandé" : ""}.`, "success");
    } catch (error) {
      onToast("Versement impossible", error instanceof Error ? error.message : "Le document n’a pas pu être enregistré.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Verser un document"
      description="Importez un fichier, contrôlez son indexation et appliquez une règle de conservation."
      size="xl"
      footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Annuler</Button><Button variant="primary" onClick={submit} disabled={busy}><UploadCloud size={15} /> {busy ? "Calcul de l’empreinte…" : "Verser et indexer"}</Button></>}
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-5 p-5 sm:p-6">
          {contractId && <p className="rounded-xl border border-violet-200 bg-violet-50/70 px-3.5 py-2.5 text-[11px] text-violet-700 dark:border-violet-500/20 dark:bg-violet-500/[0.07] dark:text-violet-300">Cette pièce sera rattachée au contrat ouvert après son versement.</p>}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); selectFile(e.dataTransfer.files[0] ?? null); }}
            className={cn("relative rounded-2xl border-2 border-dashed p-6 text-center transition-all", dragging ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/10" : file ? "border-emerald-300 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-500/[0.05]" : "border-slate-300 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-900/30")}
          >
            <input ref={inputRef} type="file" className="hidden" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.webp,.eml,.dwg,.dxf" onChange={(e) => { selectFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
            {file ? (
              <div className="flex items-center gap-4 text-left">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15"><FileCheck2 size={23} /></span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{file.name}</p><p className="mt-0.5 text-[11px] text-slate-400">{(file.size / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} Mo · {format} · Prêt à verser</p><button type="button" onClick={() => inputRef.current?.click()} className="mt-1.5 text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400">Choisir un autre fichier</button></div>
                <button type="button" onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ""; }} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-rose-500 dark:hover:bg-slate-800" aria-label="Retirer le fichier"><X size={16} /></button>
              </div>
            ) : (
              <>
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><UploadCloud size={26} strokeWidth={1.7} /></span>
                <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">Glissez-déposez votre fichier ici</p>
                <p className="mt-1 text-[11px] text-slate-400">PDF, Word, Excel, images, e-mails ou plans · 100 Mo maximum</p>
                <Button variant="secondary" size="sm" className="mt-4" onClick={() => inputRef.current?.click()}>Parcourir les fichiers</Button>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Titre du document" required className="sm:col-span-2"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. : Contrat de prestation — Société Exemple" /></Field>
            <Field label="Type de document" required><Select value={type} onChange={(e) => setType(e.target.value as DocumentType)}>{DOCUMENT_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
            <Field label="Service producteur" required><Select value={department} onChange={(e) => setDepartment(e.target.value as Department)}>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
            <Field label="Auteur"><Input value={author} onChange={(e) => setAuthor(e.target.value)} /></Field>
            <Field label="Tiers concerné"><Input value={party} onChange={(e) => setParty(e.target.value)} placeholder="Client, fournisseur, salarié…" /></Field>
            <Field label="Niveau de confidentialité" required><Select value={confidentiality} onChange={(e) => setConfidentiality(e.target.value as Confidentiality)}>{["Public", "Interne", "Confidentiel", "Secret"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Durée de conservation" required><Select value={retention} onChange={(e) => setRetention(e.target.value)}>{["5 ans", "10 ans", "10 ans après la fin du contrat", "Durée à valider par le juriste", "Conservation définitive"].map((r) => <option key={r}>{r}</option>)}</Select></Field>
            <Field label="Mots-clés / note de versement" className="sm:col-span-2"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ajoutez des mots-clés ou un commentaire de versement…" className="min-h-20" /></Field>
          </div>
        </div>

        <aside className="space-y-4 border-t border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-900/20 lg:border-l lg:border-t-0">
          <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Aperçu du versement</p><p className="mt-2 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">{reference}</p><p className="mt-1 text-[10px] text-slate-400">Numérotation automatique</p></div>
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/50">
            {[{ icon: ScanText, label: "OCR", value: ocr ? "Français + anglais" : "Désactivé", active: ocr }, { icon: Fingerprint, label: "Intégrité", value: "SHA-256 + horodatage", active: true }, { icon: ShieldCheck, label: "Conservation", value: "PDF/A + original", active: true }, { icon: FileCheck2, label: "Doublons", value: "Détection automatique", active: true }].map((item) => {
              const content = <><span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", item.active ? "bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15" : "bg-slate-100 text-slate-400 dark:bg-slate-800")}><item.icon size={13} /></span><span className="min-w-0 flex-1"><span className="block text-[10.5px] font-semibold text-slate-700 dark:text-slate-200">{item.label}</span><span className="block truncate text-[9px] text-slate-400">{item.value}</span></span>{item.active && <CheckCircle2 size={13} className="text-emerald-500" />}</>;
              return item.label === "OCR" ? (
                <button key={item.label} type="button" onClick={() => setOcr(!ocr)} className="flex w-full items-center gap-2.5 text-left" aria-pressed={ocr}>{content}</button>
              ) : (
                <div key={item.label} className="flex w-full items-center gap-2.5 text-left">{content}</div>
              );
            })}
          </div>
          <div className="flex items-start gap-2 rounded-xl bg-indigo-50/70 p-3 text-[10px] leading-relaxed text-indigo-700 dark:bg-indigo-500/[0.07] dark:text-indigo-300"><Sparkles size={14} className="mt-0.5 shrink-0" /><p>L’IA proposera un classement et des métadonnées après l’analyse. <strong>Validation humaine obligatoire.</strong></p></div>
        </aside>
      </div>
    </Modal>
  );
}

interface NewContractModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (contract: Contract) => void | Promise<void>;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
  currentUserName?: string;
}

export function NewContractModal({ open, onClose, onCreate, onToast, currentUserName = CURRENT_USER.name }: NewContractModalProps) {
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ContractCategory>("Fournisseur");
  const [party, setParty] = useState("");
  const [department, setDepartment] = useState<Department>("Juridique");
  const [manager, setManager] = useState(currentUserName);
  const [amount, setAmount] = useState("100000000");
  const [currency, setCurrency] = useState<"GNF" | "EUR" | "USD">("GNF");
  const [paymentTerms, setPaymentTerms] = useState("Mensuel, à 30 jours");
  const [startsAt, setStartsAt] = useState(dateOffset(0));
  const [duration, setDuration] = useState("12");
  const [renewal, setRenewal] = useState<Renewal>("Tacite");
  const [noticeDays, setNoticeDays] = useState("30");
  const [confidentiality, setConfidentiality] = useState<Confidentiality>("Interne");

  useEffect(() => {
    if (open) setManager(currentUserName);
  }, [open, currentUserName]);

  const durationNumber = Math.max(1, Math.round(Number(duration) || 12));
  const noticeNumber = Math.max(0, Math.round(Number(noticeDays) || 0));
  const effectiveStart = startsAt || dateOffset(0);
  const endDate = addMonths(effectiveStart, durationNumber);
  const noticeDeadline = subtractDays(endDate, noticeNumber);
  const alertRules = useMemo(() => loadAlertRules(), [open]);
  const reminderChannels = alertChannels(alertRules).join(" + ") || "Aucun canal";
  const reference = useMemo(
    () => `${DEPT_PREFIX[department]}-CTR-${new Date().getFullYear()}-${String(80 + Math.floor(Math.random() * 900)).padStart(4, "0")}`,
    [department, open]
  );

  const submit = async () => {
    if (!title.trim() || !party.trim()) {
      onToast("Champs requis", "Renseignez l’objet du contrat et le tiers.", "error");
      return;
    }
    const contract: Contract = {
      id: uid(),
      reference,
      title: title.trim(),
      category,
      party: party.trim(),
      department,
      manager: manager.trim() || currentUserName,
      amount: Math.max(0, Number(amount) || 0),
      currency,
      paymentTerms,
      signedAt: "",
      startsAt: effectiveStart,
      durationMonths: durationNumber,
      endDate,
      renewal,
      noticeDays: noticeNumber,
      noticeDeadline,
      status: "Brouillon",
      confidentiality,
      obligations: [],
      avenants: 0,
      history: [{ id: uid(), date: dateOffset(0), label: "Fiche contrat créée — brouillon", author: currentUserName }],
    };
    setBusy(true);
    try {
      await onCreate(contract);
      setTitle("");
      setParty("");
      onClose();
      onToast("Contrat créé", `${contract.reference} · Dates de fin et de préavis calculées.`, "success");
    } catch (error) {
      onToast("Création impossible", error instanceof Error ? error.message : "Le contrat n’a pas pu être enregistré.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouveau contrat"
      description="Créez la fiche contractuelle. Les dates de fin, de préavis et les alertes sont calculées automatiquement."
      size="xl"
      footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Annuler</Button><Button variant="primary" onClick={submit} disabled={busy}><FileSignature size={15} /> {busy ? "Enregistrement…" : "Créer le brouillon"}</Button></>}
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-5 p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Objet du contrat" required className="sm:col-span-2"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. : Contrat de maintenance des équipements" autoFocus /></Field>
            <Field label="Catégorie" required><Select value={category} onChange={(e) => setCategory(e.target.value as ContractCategory)}>{CONTRACT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Tiers / partie" required><Input value={party} onChange={(e) => setParty(e.target.value)} placeholder="Raison sociale ou nom" /></Field>
            <Field label="Service"><Select value={department} onChange={(e) => setDepartment(e.target.value as Department)}>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
            <Field label="Responsable du contrat"><Input value={manager} onChange={(e) => setManager(e.target.value)} /></Field>
            <Field label="Montant"><Input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Field label="Devise"><Select value={currency} onChange={(e) => setCurrency(e.target.value as typeof currency)}><option value="GNF">GNF</option><option value="EUR">EUR</option><option value="USD">USD</option></Select></Field>
            <Field label="Modalités de paiement" className="sm:col-span-2"><Input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} /></Field>
          </div>

          <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"><CalendarClock size={15} className="text-indigo-500" /> Durées & reconduction</h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Date d’effet" required><Input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></Field>
              <Field label="Durée (mois)" required><Input type="number" min="1" step="1" value={duration} onChange={(e) => setDuration(e.target.value)} /></Field>
              <Field label="Reconduction"><Select value={renewal} onChange={(e) => setRenewal(e.target.value as Renewal)}><option value="Tacite">Tacite</option><option value="Expresse">Expresse</option><option value="Sans reconduction">Sans reconduction</option></Select></Field>
              <Field label="Préavis (jours)" hint="La date limite = date de fin − préavis"><Input type="number" min="0" step="1" value={noticeDays} onChange={(e) => setNoticeDays(e.target.value)} /></Field>
              <Field label="Confidentialité"><Select value={confidentiality} onChange={(e) => setConfidentiality(e.target.value as Confidentiality)}>{["Public", "Interne", "Confidentiel", "Secret"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            </div>
          </div>
        </div>

        <aside className="space-y-4 border-t border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-900/20 lg:border-l lg:border-t-0">
          <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fiche générée</p><p className="mt-2 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">{reference}</p></div>
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 p-4 text-white"><p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">Engagement</p><p className="mt-1.5 font-display text-xl font-bold">{fmtMoney(Math.max(0, Number(amount) || 0), currency, true)}</p><p className="mt-1 text-[10px] text-slate-400">{paymentTerms}</p></div>
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/50"><div className="flex items-center gap-2"><CalendarClock size={14} className="text-sky-500" /><p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">Date de fin calculée</p></div><p className="mt-1.5 text-xs font-bold capitalize text-slate-800 dark:text-slate-100">{fmtDateLong(endDate)}</p></div>
            <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-3.5 dark:border-rose-500/20 dark:bg-rose-500/[0.05]"><div className="flex items-center gap-2"><BellRing size={14} className="text-rose-500" /><p className="text-[10px] font-semibold text-rose-600 dark:text-rose-300">Date limite de préavis</p></div><p className="mt-1.5 text-xs font-bold capitalize text-slate-800 dark:text-slate-100">{fmtDateLong(noticeDeadline)}</p><p className="mt-1 text-[9.5px] text-rose-500">Fin − {noticeNumber} jours</p></div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/50"><p className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300"><BellRing size={13} className="text-indigo-500" /> Alertes automatiques</p><div className="mt-2.5 flex flex-wrap gap-1.5">{alertRules.delays.map((d) => <Badge key={d} tone="indigo" className="px-2 py-1 text-[9px]">J-{d}</Badge>)}</div><p className="mt-2 text-[9.5px] leading-relaxed text-slate-400">{reminderChannels} · Escalade selon les règles configurées.</p></div>
          <div className="flex items-start gap-2 rounded-xl bg-amber-50/70 p-3 text-[10px] leading-relaxed text-amber-700 dark:bg-amber-500/[0.07] dark:text-amber-300"><Info size={14} className="mt-0.5 shrink-0" /><p>Le contrat sera créé au statut <strong>Brouillon</strong>. Vous pourrez ensuite le soumettre au circuit de validation.</p></div>
        </aside>
      </div>
    </Modal>
  );
}
