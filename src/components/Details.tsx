import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileSignature,
  FileText,
  Fingerprint,
  GitBranch,
  History,
  Info,
  Loader2,
  LockKeyhole,
  MapPin,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  ConfidentialityBadge,
  ContractStatusBadge,
  DocumentIcon,
  Drawer,
  Field,
  FileTypeBadge,
  Input,
  Modal,
  Select,
  formatRelativeTime,
} from "@/components/ui";
import {
  CONTRACT_STATUSES,
  addDays,
  cn,
  deadlineLabel,
  fmtBytes,
  fmtDate,
  fmtDateLong,
  fmtMoney,
  parseDate,
  subtractDays,
  addMonths,
  type AlertItem,
  type ArchiveDocument,
  type AuditEntry,
  type Confidentiality,
  type Contract,
  type ContractStatus,
  type DocumentVersion,
  type Lifecycle,
  isAutomaticAlert,
} from "@/lib/archidoc";
import { sha256File, uid } from "@/lib/crypto";
import { copyText } from "@/lib/clipboard";
import { signedDownloadUrl } from "@/lib/backend";
import { alertChannels, loadAlertRules } from "@/lib/alert-rules";

interface DocumentDetailsProps {
  document: ArchiveDocument | null;
  contract?: Contract;
  auditEntries: AuditEntry[];
  currentUserName: string;
  canEdit?: boolean;
  canToggleLegalHold?: boolean;
  onClose: () => void;
  onDownload: (doc: ArchiveDocument) => void;
  onShare: (doc: ArchiveDocument) => void;
  onOpenContract: (contract: Contract) => void;
  onToggleLegalHold: (doc: ArchiveDocument) => void;
  onUpdateDocument?: (
    doc: ArchiveDocument,
    changes: Partial<Pick<ArchiveDocument, "title" | "party" | "confidentiality" | "retention" | "lifecycle" | "paperLocation" | "tags">>,
  ) => Promise<void> | void;
  onMoveToTrash?: (doc: ArchiveDocument) => Promise<void> | void;
  onUploadVersion?: (doc: ArchiveDocument, file: File, note: string) => Promise<void> | void;
  onDownloadVersion?: (doc: ArchiveDocument, version: DocumentVersion) => void;
  onPrint: (doc: ArchiveDocument) => void;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

export function DocumentDetails({ document, contract, auditEntries, currentUserName, canEdit = true, canToggleLegalHold = true, onClose, onDownload, onShare, onOpenContract, onToggleLegalHold, onUpdateDocument, onMoveToTrash, onUploadVersion, onDownloadVersion, onPrint, onToast }: DocumentDetailsProps) {
  const [tab, setTab] = useState<"preview" | "metadata" | "versions" | "lifecycle">("preview");
  const [zoom, setZoom] = useState(85);
  const [verified, setVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [versionFormOpen, setVersionFormOpen] = useState(false);
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const [versionNote, setVersionNote] = useState("");
  const [uploadingVersion, setUploadingVersion] = useState(false);
  const [editingMeta, setEditingMeta] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editParty, setEditParty] = useState("");
  const [editConfidentiality, setEditConfidentiality] = useState<Confidentiality>("Interne");
  const [editRetention, setEditRetention] = useState("");
  const [editPaperLocation, setEditPaperLocation] = useState("");
  const [editTags, setEditTags] = useState("");

  useEffect(() => {
    if (document) {
      setTab("preview");
      setZoom(85);
      setVerified(false);
      setVerifying(false);
      setVersionFormOpen(false);
      setVersionFile(null);
      setVersionNote("");
      setEditingMeta(false);
      setEditTitle(document.title);
      setEditParty(document.party);
      setEditConfidentiality(document.confidentiality);
      setEditRetention(document.retention);
      setEditPaperLocation(document.paperLocation ?? "");
      setEditTags(document.tags.join(", "));
    }
  }, [document?.id]);

  useEffect(() => {
    let active = true;
    setFileUrl(null);
    if (document?.storagePath) {
      signedDownloadUrl(document.storagePath)
        .then((url) => { if (active) setFileUrl(url); })
        .catch(() => undefined);
    }
    return () => { active = false; };
  }, [document?.id, document?.storagePath]);

  if (!document) return null;

  const verifyDocument = async () => {
    if (!document?.storagePath) {
      onToast("Vérification indisponible", "Cette fiche de démonstration ne contient pas de fichier binaire à contrôler.", "info");
      return;
    }
    setVerifying(true);
    try {
      const url = fileUrl ?? await signedDownloadUrl(document.storagePath);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const digest = await sha256File(await response.blob());
      if (digest.toLowerCase() !== document.hash.toLowerCase()) {
        setVerified(false);
        onToast("Empreinte différente", "Le fichier stocké ne correspond pas à l’empreinte enregistrée. Ouvrez une investigation.", "error");
        return;
      }
      setVerified(true);
      onToast("Document intègre", "L’empreinte SHA-256 recalculée correspond à celle du versement.", "success");
    } catch {
      onToast("Vérification impossible", "Le fichier n’a pas pu être téléchargé pour le contrôle d’intégrité.", "error");
    } finally {
      setVerifying(false);
    }
  };

  const printDocument = () => {
    const esc = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(document.reference)}</title><style>@page{margin:22mm}body{font-family:Arial,sans-serif;color:#1e293b;line-height:1.6}.header{display:flex;justify-content:space-between;border-bottom:2px solid #ffcc08;padding-bottom:15px}.brand{font-weight:bold;color:#7a5c00;font-size:20px}.ref{font-family:monospace;font-size:11px;color:#64748b}h1{font-size:22px;margin-top:35px}.meta{display:grid;grid-template-columns:1fr 1fr;gap:10px;background:#f8fafc;padding:18px;margin:25px 0;font-size:12px}.content{margin-top:35px;font-size:13px}.watermark{position:fixed;top:45%;left:15%;font-size:60px;color:rgba(225,29,72,.08);transform:rotate(-35deg);font-weight:bold}.footer{position:fixed;bottom:0;left:0;right:0;border-top:1px solid #e2e8f0;padding-top:10px;font-size:9px;color:#64748b}</style></head><body><div class="watermark">${esc(currentUserName.toUpperCase())} · ${new Date().toLocaleDateString("fr-FR")}</div><div class="header"><span class="brand">ArchiDoc</span><span class="ref">${esc(document.reference)}<br>Empreinte enregistrée</span></div><h1>${esc(document.title)}</h1><div class="meta"><div><strong>Type</strong><br>${esc(document.type)}</div><div><strong>Service</strong><br>${esc(document.department)}</div><div><strong>Auteur</strong><br>${esc(document.author)}</div><div><strong>Tiers</strong><br>${esc(document.party)}</div><div><strong>Date</strong><br>${fmtDate(document.date)}</div><div><strong>Confidentialité</strong><br>${esc(document.confidentiality)}</div></div><div class="content"><p>Ceci est une copie de consultation générée depuis la plateforme ArchiDoc. Le document original, ses versions et son empreinte SHA-256 sont conservés dans le fonds d’archives.</p><p>Conservation : ${esc(document.retention)}<br>Cycle de vie : ${esc(document.lifecycle)}<br>Version : ${document.version}</p></div><div class="footer">Imprimé par ${esc(currentUserName)} le ${new Date().toLocaleString("fr-FR")} · ${esc(document.hash)}</div><script>window.print()</script></body></html>`;
    const win = window.open("", "_blank", "width=850,height=900");
    if (win) {
      win.document.write(html);
      win.document.close();
      onPrint(document);
      onToast("Impression journalisée", "Un filigrane au nom de l’utilisateur a été ajouté.", "info");
    } else {
      onToast("Fenêtre bloquée", "Autorisez les fenêtres pop-up pour imprimer.", "warning");
    }
  };

  return (
    <Drawer
      open={Boolean(document)}
      onClose={onClose}
      width="xl"
      title={
        <div className="flex items-center gap-3">
          <DocumentIcon type={document.type} />
          <div className="min-w-0">
            <p className="truncate font-display text-[15px] font-bold text-slate-900 dark:text-white">{document.title}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2"><span className="font-mono text-[10px] text-slate-400">{document.reference}</span><FileTypeBadge format={document.format} /><span className="text-[10px] text-slate-400">v{document.version}</span></div>
          </div>
        </div>
      }
      subtitle={
        <div className="flex gap-1 overflow-x-auto px-5 sm:px-6">
          {([{ id: "preview", label: "Aperçu", icon: FileText }, { id: "metadata", label: "Métadonnées", icon: Info }, { id: "versions", label: "Versions", icon: History }, { id: "lifecycle", label: "Cycle de vie & audit", icon: ShieldCheck }] as const).map((item) => (
            <button key={item.id} type="button" onClick={() => setTab(item.id)} className={cn("relative flex shrink-0 items-center gap-1.5 px-3 py-3 text-[11px] font-semibold transition-colors", tab === item.id ? "text-brand-700 dark:text-brand-300" : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200")}>
              <item.icon size={13} />{item.label}{tab === item.id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-400 dark:bg-brand-400" />}
            </button>
          ))}
        </div>
      }
    >
      {tab === "preview" && (
        <div className="flex h-full flex-col bg-slate-100/80 dark:bg-slate-950/40">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-[#101827]">
            <Button size="sm" variant="primary" onClick={() => onDownload(document)}><Download size={14} /> Télécharger</Button>
            <Button size="sm" variant="secondary" onClick={() => onShare(document)}><Share2 size={14} /> Partager</Button>
            <Button size="sm" variant="secondary" onClick={printDocument}><Printer size={14} /> Imprimer</Button>
            {onMoveToTrash && canEdit && (
              <Button
                size="sm"
                variant="secondary"
                disabled={Boolean(document.legalHold)}
                title={document.legalHold ? "Corbeille bloquée par gel juridique" : "Mettre à la corbeille"}
                onClick={() => { void onMoveToTrash(document); }}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 disabled:text-slate-400 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                <Trash2 size={14} /> Corbeille
              </Button>
            )}
            <div className="ml-auto flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button type="button" onClick={() => setZoom(Math.max(60, zoom - 10))} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-700" aria-label="Zoom arrière"><ZoomOut size={14} /></button>
              <span className="w-10 text-center text-[10px] font-semibold tabular-nums text-slate-500">{zoom} %</span>
              <button type="button" onClick={() => setZoom(Math.min(110, zoom + 10))} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-700" aria-label="Zoom avant"><ZoomIn size={14} /></button>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-4 sm:p-7">
            {fileUrl && (document.format === "PDF" || document.format === "PDF/A") ? (
              <iframe src={`${fileUrl}#toolbar=1&navpanes=0`} title={document.title} className="h-[75vh] min-h-[560px] w-full rounded-xl border border-slate-200 bg-white shadow-xl" />
            ) : fileUrl && ["PNG", "JPG", "WEBP"].includes(document.format) ? (
              <div className="flex min-h-[680px] items-start justify-center"><img src={fileUrl} alt={document.title} className="max-h-[75vh] max-w-full rounded-xl bg-white object-contain shadow-xl" /></div>
            ) : (
            <div className="relative mx-auto min-h-[680px] origin-top bg-white p-8 shadow-xl shadow-slate-900/10 transition-all duration-200 sm:p-11" style={{ width: `${zoom}%`, minWidth: 320, maxWidth: 760 }}>
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                <span className="-rotate-[35deg] whitespace-nowrap text-4xl font-black uppercase tracking-wider text-slate-900/[0.035] dark:text-slate-900/[0.04]">Copie de consultation · {currentUserName}</span>
              </div>
              <div className="relative">
                <div className="flex items-start justify-between border-b-2 border-brand-600 pb-4">
                  <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-400 text-black"><Archive size={16} /></span><span className="font-display text-lg font-bold text-brand-800 dark:text-brand-200">ArchiDoc</span></div>
                  <div className="text-right"><p className="font-mono text-[9px] text-slate-400">{document.reference}</p><p className="mt-1 flex items-center justify-end gap-1 text-[8px] font-semibold text-emerald-600"><ShieldCheck size={9} /> EMPREINTE SHA-256</p></div>
                </div>
                <div className="mt-8"><Badge tone="slate">{document.type}</Badge><h2 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight text-slate-900">{document.title}</h2><p className="mt-2 text-xs text-slate-400">{document.party} · {fmtDateLong(document.date)}</p></div>
                <div className="mt-7 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 text-[10px]">
                  <div><p className="font-bold uppercase tracking-wider text-slate-400">Service</p><p className="mt-1 font-medium text-slate-700">{document.department}</p></div>
                  <div><p className="font-bold uppercase tracking-wider text-slate-400">Auteur</p><p className="mt-1 font-medium text-slate-700">{document.author}</p></div>
                  <div><p className="font-bold uppercase tracking-wider text-slate-400">Conservation</p><p className="mt-1 font-medium text-slate-700">{document.retention}</p></div>
                  <div><p className="font-bold uppercase tracking-wider text-slate-400">Confidentialité</p><p className="mt-1 font-medium text-slate-700">{document.confidentiality}</p></div>
                </div>
                <div className="mt-8 space-y-3">
                  {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-2 rounded-full bg-slate-100" style={{ width: `${[100, 94, 98, 72, 100, 88, 96, 55][i]}%` }} />)}
                </div>
                {document.ocr && (
                  <div className="mt-8 rounded-xl border border-brand-100 bg-brand-50/50 p-4">
                    <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300"><Sparkles size={11} /> Texte extrait par OCR</p>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-600">Le présent document est conservé sous la référence {document.reference}. Les parties reconnaissent l’intégrité et l’horodatage de la copie numérique. Toute modification donne lieu à une nouvelle version…</p>
                  </div>
                )}
                <div className="mt-10 flex items-end justify-between border-t border-slate-200 pt-4">
                  <p className="max-w-[300px] font-mono text-[7px] leading-relaxed text-slate-300">SHA-256 : {document.hash}</p>
                  <p className="text-[8px] text-slate-400">Page 1 / 1 · {fmtBytes(document.size)}</p>
                </div>
              </div>
            </div>
            )}
          </div>
        </div>
      )}

      {tab === "metadata" && (
        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <ConfidentialityBadge level={document.confidentiality} />
            <Badge tone={document.lifecycle === "Actif" ? "green" : "blue"}>{document.lifecycle}</Badge>
            {document.ocr && <Badge tone="indigo"><Sparkles size={10} /> OCR français</Badge>}
            {document.legalHold && <Badge tone="red"><LockKeyhole size={10} /> Gel juridique</Badge>}
            <Button
              size="sm"
              variant="secondary"
              className="ml-auto"
              disabled={!canToggleLegalHold}
              title={!canToggleLegalHold ? "Réservé aux rôles habilités (Admin, Archiviste, Juriste, Responsable)" : undefined}
              onClick={() => onToggleLegalHold(document)}
            >
              <LockKeyhole size={13} /> {document.legalHold ? "Lever le gel" : "Appliquer un gel"}
            </Button>
          </div>
          <section>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Métadonnées d’indexation</h3>
              {onUpdateDocument && canEdit && !editingMeta && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditTitle(document.title);
                    setEditParty(document.party);
                    setEditConfidentiality(document.confidentiality);
                    setEditRetention(document.retention);
                    setEditPaperLocation(document.paperLocation ?? "");
                    setEditTags(document.tags.join(", "));
                    setEditingMeta(true);
                  }}
                >
                  <Pencil size={13} /> Modifier
                </Button>
              )}
            </div>
            {editingMeta && onUpdateDocument ? (
              <form
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (!editTitle.trim()) {
                    onToast("Titre requis", "Le titre du document ne peut pas être vide.", "error");
                    return;
                  }
                  setSavingMeta(true);
                  try {
                    const tags = editTags.split(",").map((tag) => tag.trim()).filter(Boolean);
                    await onUpdateDocument(document, {
                      title: editTitle.trim(),
                      party: editParty.trim() || "Non renseigné",
                      confidentiality: editConfidentiality,
                      retention: editRetention.trim() || document.retention,
                      paperLocation: editPaperLocation.trim() || undefined,
                      tags,
                    });
                    setEditingMeta(false);
                  } catch (error) {
                    onToast("Mise à jour impossible", error instanceof Error ? error.message : "Erreur inconnue", "error");
                  } finally {
                    setSavingMeta(false);
                  }
                }}
                className="mt-3 space-y-3 rounded-2xl border border-brand-200 bg-brand-50/40 p-4 dark:border-brand-500/25 dark:bg-brand-400/[0.05]"
              >
                <Field label="Titre" required>
                  <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                </Field>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Tiers">
                    <Input value={editParty} onChange={(e) => setEditParty(e.target.value)} />
                  </Field>
                  <Field label="Confidentialité">
                    <Select value={editConfidentiality} onChange={(e) => setEditConfidentiality(e.target.value as Confidentiality)}>
                      {["Public", "Interne", "Confidentiel", "Secret"].map((c) => <option key={c} value={c}>{c}</option>)}
                    </Select>
                  </Field>
                  <Field label="Durée de conservation">
                    <Input value={editRetention} onChange={(e) => setEditRetention(e.target.value)} />
                  </Field>
                  <Field label="Emplacement papier">
                    <Input value={editPaperLocation} onChange={(e) => setEditPaperLocation(e.target.value)} placeholder="Salle, armoire, boîte…" />
                  </Field>
                </div>
                <Field label="Mots-clés" hint="Séparés par des virgules">
                  <Input value={editTags} onChange={(e) => setEditTags(e.target.value)} placeholder="contrat, fournisseur, OCR" />
                </Field>
                <div className="flex justify-end gap-2 pt-1">
                  <Button size="sm" variant="secondary" type="button" onClick={() => setEditingMeta(false)} disabled={savingMeta}><X size={13} /> Annuler</Button>
                  <Button size="sm" variant="primary" type="submit" disabled={savingMeta}>
                    {savingMeta ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Enregistrer
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <dl className="mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                  {[
                    ["Référence unique", document.reference], ["Titre", document.title], ["Type de document", document.type], ["Service producteur", document.department], ["Date du document", fmtDate(document.date)], ["Auteur", document.author], ["Tiers", document.party], ["Format", document.format], ["Taille", fmtBytes(document.size)], ["Version courante", `v${document.version}`], ["Durée de conservation", document.retention], ["Cycle de vie", document.lifecycle],
                  ].map(([label, value]) => <div key={label} className="border-b border-slate-100 py-3 dark:border-slate-800"><dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</dt><dd className="mt-1 break-words text-xs font-medium text-slate-700 dark:text-slate-200">{value}</dd></div>)}
                </dl>
                {document.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Mots-clés :</span>
                    {document.tags.map((tag) => <Badge key={tag} tone="slate" className="px-2 py-0.5 text-[10px]">{tag}</Badge>)}
                  </div>
                )}
              </>
            )}
          </section>
          <section className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
            <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"><Fingerprint size={15} className="text-brand-700" /> Empreinte & horodatage</h3>
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-slate-950 p-3"><code className="min-w-0 flex-1 break-all font-mono text-[9px] leading-relaxed text-emerald-400">SHA-256:{document.hash}</code><button type="button" onClick={async () => { const copied = await copyText(document.hash); onToast(copied ? "Empreinte copiée" : "Copie automatique bloquée", copied ? "Le hash SHA-256 est dans le presse-papiers." : "Sélectionnez l’empreinte affichée puis utilisez Ctrl+C.", copied ? "success" : "warning"); }} className="shrink-0 text-slate-500 hover:text-white" aria-label="Copier l’empreinte"><Copy size={13} /></button></div>
            <div className="mt-3 flex items-center justify-between gap-3"><p className="text-[10px] text-slate-400">Empreinte enregistrée au versement · {fmtDateLong(document.date)}</p><Button size="sm" variant={verified ? "subtle" : "secondary"} onClick={verifyDocument} disabled={verifying}>{verifying ? <><Loader2 size={13} className="animate-spin" /> Contrôle…</> : verified ? <><CheckCircle2 size={13} /> Vérifiée</> : <><Fingerprint size={13} /> Vérifier</>}</Button></div>
          </section>
          {document.paperLocation && <section className="flex gap-3 rounded-2xl border border-amber-200/70 bg-amber-50/50 p-4 dark:border-amber-500/20 dark:bg-amber-500/[0.05]"><MapPin size={19} className="shrink-0 text-amber-600 dark:text-amber-400" /><div><h3 className="text-xs font-semibold text-amber-900 dark:text-amber-200">Original papier</h3><p className="mt-1 text-[11px] text-amber-800/75 dark:text-amber-200/65">{document.paperLocation}</p><button type="button" onClick={() => onToast("Prêt d’original", "Le module de prêt n’est pas connecté. Contactez directement l’archiviste pour organiser l’emprunt.", "info")} className="mt-2 text-[11px] font-bold text-amber-700 hover:underline dark:text-amber-300">Demander l’emprunt →</button></div></section>}
          {contract && <button type="button" onClick={() => onOpenContract(contract)} className="flex w-full items-center gap-3 rounded-2xl border border-brand-200/70 bg-brand-50/50 p-4 text-left dark:border-brand-500/20 dark:bg-brand-400/[0.05]"><FileSignature size={19} className="text-brand-700 dark:text-brand-300" /><span className="min-w-0 flex-1"><span className="block text-[10px] font-semibold uppercase tracking-wider text-brand-700">Contrat associé</span><span className="mt-0.5 block truncate text-xs font-semibold text-brand-900 dark:text-brand-200">{contract.title}</span></span><ExternalLink size={15} className="text-brand-600" /></button>}
        </div>
      )}

      {tab === "versions" && (
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Historique des versions</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">Chaque version conserve son empreinte et son auteur.</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="indigo">Version {document.version} active</Badge>
              {onUploadVersion && canEdit && (
                <Button size="sm" variant="primary" onClick={() => setVersionFormOpen((open) => !open)}>
                  <UploadCloud size={14} /> Nouvelle version
                </Button>
              )}
            </div>
          </div>

          {versionFormOpen && onUploadVersion && (
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (!versionFile) {
                  onToast("Fichier requis", "Sélectionnez un fichier pour créer une nouvelle version.", "error");
                  return;
                }
                setUploadingVersion(true);
                try {
                  await onUploadVersion(document, versionFile, versionNote);
                  setVersionFormOpen(false);
                  setVersionFile(null);
                  setVersionNote("");
                } catch (error) {
                  onToast("Mise à jour impossible", error instanceof Error ? error.message : "La nouvelle version n’a pas pu être enregistrée.", "error");
                } finally {
                  setUploadingVersion(false);
                }
              }}
              className="mt-4 space-y-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-4 dark:border-brand-500/25 dark:bg-brand-400/[0.06]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Déposer la version v{document.version + 1}</p>
                <span className="text-[10px] text-slate-400">Calcul SHA-256 automatique</span>
              </div>
              <Field label="Nouveau fichier" required>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.webp,.eml,.dwg,.dxf"
                  onChange={(e) => setVersionFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-100 file:px-3 file:py-1 file:text-[11px] file:font-semibold file:text-brand-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                />
              </Field>
              <Field label="Note de révision">
                <Input
                  value={versionNote}
                  onChange={(e) => setVersionNote(e.target.value)}
                  placeholder="Ex. : Correction annexe financière après relecture"
                />
              </Field>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="secondary" type="button" onClick={() => setVersionFormOpen(false)} disabled={uploadingVersion}>Annuler</Button>
                <Button size="sm" variant="primary" type="submit" disabled={uploadingVersion}>
                  {uploadingVersion ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                  Enregistrer v{document.version + 1}
                </Button>
              </div>
            </form>
          )}

          <div className="relative mt-6 space-y-4 before:absolute before:bottom-5 before:left-[19px] before:top-5 before:w-px before:bg-slate-200 dark:before:bg-slate-700">
            {(document.versions && document.versions.length > 0
              ? document.versions
              : Array.from({ length: document.version }).map((_, index): DocumentVersion => {
                  const version = document.version - index;
                  const isCurrent = version === document.version;
                  return {
                    id: `${document.id}-v${version}`,
                    version,
                    date: isCurrent ? document.date : "",
                    author: isCurrent ? document.author : "",
                    size: isCurrent ? document.size : 0,
                    hash: isCurrent ? document.hash : "",
                    note: isCurrent
                      ? "Version validée et versée dans le fonds d’archives"
                      : "Version antérieure — les métadonnées détaillées ne sont pas jointes à ce jeu de données.",
                    storagePath: isCurrent ? document.storagePath : undefined,
                  };
                })
            ).map((entry) => {
              const current = entry.version === document.version;
              return (
                <div key={entry.id} className="relative flex gap-4">
                  <span className={cn("relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2", current ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300" : "border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-800")}><History size={16} /></span>
                  <div className={cn("min-w-0 flex-1 rounded-2xl border p-4", current ? "border-brand-200 bg-brand-50/40 dark:border-brand-500/25 dark:bg-brand-400/[0.05]" : "border-slate-200 dark:border-slate-700")}>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Version {entry.version}.0</p>
                      {current && <Badge tone="green" className="px-2 py-0.5 text-[9px]">Courante</Badge>}
                      {entry.date && <span className="ml-auto text-[10px] text-slate-400">{fmtDate(entry.date)}</span>}
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{entry.note}</p>
                    {entry.hash && <p className="mt-1.5 truncate font-mono text-[9.5px] text-slate-400">SHA-256 : {entry.hash.slice(0, 20)}…</p>}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      {entry.author ? (
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <Avatar initials={entry.author.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AD"} size="sm" />
                          <span>{entry.author}</span>
                          {entry.size > 0 && <><span>·</span><span>{fmtBytes(entry.size)}</span></>}
                        </div>
                      ) : <Badge tone="slate">Version archivée</Badge>}
                      {(entry.storagePath || (current && !document.storagePath)) && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onDownloadVersion ? onDownloadVersion(document, entry) : onDownload(document)}
                        >
                          <Download size={13} /> Télécharger
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "lifecycle" && (
        <div className="space-y-5 p-5 sm:p-6">
          <section className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Cycle de vie</h3>
            <div className="mt-5 flex items-center">
              {["Actif", "Archive intermédiaire", "Sort final"].map((stage, i) => {
                const current = document.lifecycle === stage || (i === 2 && ["Conservation définitive", "À détruire"].includes(document.lifecycle));
                const passed = i === 0 || (i === 1 && document.lifecycle !== "Actif");
                return <div key={stage} className="flex flex-1 items-center last:flex-none"><div className="flex flex-col items-center"><span className={cn("flex h-9 w-9 items-center justify-center rounded-full border-2", current ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-400/15" : passed ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-200 text-slate-300 dark:border-slate-700")}>{passed && !current ? <Check size={15} /> : <span className="text-[10px] font-bold">{i + 1}</span>}</span><p className={cn("mt-2 whitespace-nowrap text-[9.5px] font-semibold", current ? "text-brand-700 dark:text-brand-300" : "text-slate-400")}>{stage}</p></div>{i < 2 && <div className={cn("mx-2 mb-6 h-0.5 flex-1", passed ? "bg-emerald-400" : "bg-slate-200 dark:bg-slate-700")} />}</div>;
              })}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
              <div className="flex items-center gap-2.5">
                <Clock3 size={16} className="text-brand-700" />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Conservation : <strong className="text-slate-700 dark:text-slate-200">{document.retention}</strong></p>
              </div>
              {onUpdateDocument && canEdit && (
                <Select
                  aria-label="Statut du cycle de vie"
                  value={document.lifecycle}
                  disabled={savingMeta}
                  onChange={async (e) => {
                    const next = e.target.value as Lifecycle;
                    if (next === document.lifecycle) return;
                    if (next === "À détruire" && document.legalHold) {
                      onToast("Gel juridique actif", "Le passage au statut « À détruire » est bloqué tant que le gel juridique est actif.", "warning");
                      return;
                    }
                    setSavingMeta(true);
                    try {
                      await onUpdateDocument(document, { lifecycle: next });
                    } catch (error) {
                      onToast("Mise à jour impossible", error instanceof Error ? error.message : "Erreur inconnue", "error");
                    } finally {
                      setSavingMeta(false);
                    }
                  }}
                  className="!h-8 !w-auto !text-[11px]"
                >
                  {(["Actif", "Archive intermédiaire", "Conservation définitive", "À détruire"] as const).map((state) => (
                    <option key={state} value={state} disabled={state === "À détruire" && Boolean(document.legalHold)}>
                      {state}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          </section>

          <section>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Traçabilité récente</h3>
            <div className="mt-4 space-y-4">
              {auditEntries.filter((entry) => entry.targetRef === document.reference).length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-[11px] text-slate-400 dark:border-slate-700">Aucun événement journalisé pour cette référence dans les données chargées.</p>
              ) : auditEntries.filter((entry) => entry.targetRef === document.reference).slice(0, 6).map((entry) => {
                const Icon = entry.action === "Téléchargement" || entry.action === "Impression" ? Download : entry.action === "Création" ? Archive : entry.action === "Suppression" ? AlertTriangle : FileText;
                return (
                  <div key={entry.id} className="flex gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-500 dark:bg-sky-500/15"><Icon size={14} /></span>
                    <div className="min-w-0 flex-1 border-b border-slate-100 pb-4 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{entry.action}</p><span className="shrink-0 text-[9.5px] text-slate-400">{formatRelativeTime(entry.date)}</span></div>
                      <p className="mt-0.5 text-[10.5px] text-slate-400">{entry.user} · {entry.role}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="flex items-center gap-2.5 rounded-2xl bg-slate-950 p-4 font-mono text-[9px] text-emerald-400"><ShieldCheck size={16} className="shrink-0" /><span className="break-all">Journal append-only · dernière empreinte {document.hash.slice(0, 28)}…</span></div>
        </div>
      )}
    </Drawer>
  );
}

interface ContractDetailsProps {
  contract: Contract | null;
  documents: ArchiveDocument[];
  alerts: AlertItem[];
  currentUserName: string;
  canEdit?: boolean;
  onClose: () => void;
  onOpenDocument: (doc: ArchiveDocument) => void;
  onUpdateContract: (contract: Contract) => Promise<void> | void;
  onSubmitValidation?: (contract: Contract) => Promise<void> | void;
  onMarkAlert: (id: string) => void;
  onCreateAlert: (contract: Contract) => void;
  onAddDocument: (contract: Contract) => void;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

export function ContractDetails({ contract, documents, alerts, currentUserName, canEdit = true, onClose, onOpenDocument, onUpdateContract, onSubmitValidation, onMarkAlert, onCreateAlert, onAddDocument, onToast }: ContractDetailsProps) {
  const [tab, setTab] = useState<"summary" | "alerts" | "documents" | "execution">("summary");
  const [avenantOpen, setAvenantOpen] = useState(false);
  const [avenantEnd, setAvenantEnd] = useState("");
  const [avenantNote, setAvenantNote] = useState("");
  const [obligationOpen, setObligationOpen] = useState(false);
  const [obligationLabel, setObligationLabel] = useState("");
  const [obligationDate, setObligationDate] = useState("");
  const [savingContract, setSavingContract] = useState(false);

  useEffect(() => {
    if (contract) {
      setTab("summary");
      setAvenantEnd(contract.endDate);
      setObligationOpen(false);
      setObligationLabel("");
      setObligationDate(new Date().toISOString().slice(0, 10));
    }
  }, [contract?.id]);

  if (!contract) return null;

  const relatedDocs = documents.filter((d) => d.contractId === contract.id);
  const contractAlerts = alerts.filter((a) => a.contractId === contract.id);
  const automaticAlerts = contractAlerts
    .filter(isAutomaticAlert)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const alertRules = loadAlertRules();
  const reminderDelays = alertRules.delays;
  const configuredChannels = alertChannels(alertRules).join(" + ") || "Aucun canal";
  // Les alertes enregistrées font foi ; à défaut, on affiche le calendrier
  // configuré plutôt que les anciens délais codés en dur.
  const automaticReminders = automaticAlerts.length > 0
    ? automaticAlerts.map((alert) => ({
        id: alert.id,
        days: Math.max(0, Math.round((parseDate(contract.noticeDeadline).getTime() - parseDate(alert.dueDate).getTime()) / 86_400_000)),
        date: alert.dueDate,
        channels: alert.channels.join(" + ") || "Application",
        passed: parseDate(alert.dueDate).getTime() <= Date.now(),
      }))
    : reminderDelays.map((days) => ({
        id: `configured-${days}`,
        days,
        date: subtractDays(contract.noticeDeadline, days),
        channels: configuredChannels,
        passed: parseDate(subtractDays(contract.noticeDeadline, days)).getTime() <= Date.now(),
      }));
  const start = parseDate(contract.startsAt).getTime();
  const end = parseDate(contract.endDate).getTime();
  const now = Date.now();
  const progress = Math.max(0, Math.min(100, ((now - start) / Math.max(1, end - start)) * 100));
  const daysToEnd = Math.ceil((end - now) / 86_400_000);

  const commitContractUpdate = async (updated: Contract, title: string, description: string): Promise<boolean> => {
    setSavingContract(true);
    try {
      await onUpdateContract(updated);
      onToast(title, description, "success");
      return true;
    } catch (error) {
      onToast("Mise à jour impossible", error instanceof Error ? error.message : "La modification n’a pas pu être enregistrée.", "error");
      return false;
    } finally {
      setSavingContract(false);
    }
  };

  const applyAvenant = async () => {
    if (!avenantEnd) return;
    const updated: Contract = {
      ...contract,
      endDate: avenantEnd,
      noticeDeadline: subtractDays(avenantEnd, contract.noticeDays),
      avenants: contract.avenants + 1,
      history: [{ id: uid(), date: new Date().toISOString().slice(0, 10), label: `Avenant n°${contract.avenants + 1} — ${avenantNote || "mise à jour des dates"}`, author: currentUserName }, ...contract.history],
    };
    const ok = await commitContractUpdate(updated, "Avenant enregistré", "Les dates de fin et de préavis ont été recalculées. L’historique est conservé.");
    if (ok) {
      setAvenantOpen(false);
      setAvenantNote("");
    }
  };

  const changeStatus = async (nextStatus: ContractStatus) => {
    if (nextStatus === contract.status) return;
    const today = new Date().toISOString().slice(0, 10);
    const updated: Contract = {
      ...contract,
      status: nextStatus,
      signedAt: nextStatus === "Actif" && !contract.signedAt ? today : contract.signedAt,
      history: [{ id: uid(), date: today, label: `Statut modifié : ${contract.status} → ${nextStatus}`, author: currentUserName }, ...contract.history],
    };
    await commitContractUpdate(updated, "Statut mis à jour", `${contract.reference} est désormais au statut « ${nextStatus} ».`);
  };

  const toggleObligation = async (id: string) => {
    if (!canEdit) {
      onToast("Action réservée", "Votre rôle ne permet pas de modifier les obligations de ce contrat.", "error");
      return;
    }
    const updated = { ...contract, obligations: contract.obligations.map((o) => o.id === id ? { ...o, done: !o.done } : o) };
    await commitContractUpdate(updated, "Obligation mise à jour", "Le suivi d’exécution a été actualisé.");
  };

  const addObligation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!obligationLabel.trim() || !obligationDate) {
      onToast("Champs requis", "Renseignez l’intitulé et la date d’échéance de l’obligation.", "error");
      return;
    }
    const updated: Contract = {
      ...contract,
      obligations: [...contract.obligations, { id: uid(), label: obligationLabel.trim(), dueDate: obligationDate, done: false }],
      history: [{ id: uid(), date: new Date().toISOString().slice(0, 10), label: `Obligation ajoutée — ${obligationLabel.trim()}`, author: currentUserName }, ...contract.history],
    };
    const ok = await commitContractUpdate(updated, "Obligation ajoutée", `${obligationLabel.trim()} · échéance le ${fmtDate(obligationDate)}.`);
    if (ok) {
      setObligationOpen(false);
      setObligationLabel("");
    }
  };

  return (
    <>
      <Drawer
        open={Boolean(contract)}
        onClose={onClose}
        width="xl"
        title={
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><FileSignature size={19} /></span>
            <div className="min-w-0"><p className="truncate font-display text-[15px] font-bold text-slate-900 dark:text-white">{contract.title}</p><div className="mt-1 flex flex-wrap items-center gap-2"><span className="font-mono text-[10px] text-slate-400">{contract.reference}</span><ContractStatusBadge status={contract.status} /></div></div>
          </div>
        }
        subtitle={
          <div className="flex gap-1 overflow-x-auto px-5 sm:px-6">
            {([{ id: "summary", label: "Synthèse", icon: FileText, badge: 0 }, { id: "alerts", label: "Échéances & alertes", icon: BellRing, badge: contractAlerts.filter((a) => !a.treated).length }, { id: "documents", label: "Documents", icon: FileCheck2, badge: relatedDocs.length }, { id: "execution", label: "Exécution & historique", icon: History, badge: 0 }] as const).map((item) => (
              <button key={item.id} type="button" onClick={() => setTab(item.id)} className={cn("relative flex shrink-0 items-center gap-1.5 px-3 py-3 text-[11px] font-semibold transition-colors", tab === item.id ? "text-brand-700 dark:text-brand-300" : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200")}>
                <item.icon size={13} />{item.label}{Boolean(item.badge) && <span className="rounded-full bg-slate-100 px-1.5 text-[9px] text-slate-500 dark:bg-slate-800">{item.badge}</span>}{tab === item.id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-400" />}
              </button>
            ))}
          </div>
        }
      >
        {tab === "summary" && (
          <div className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" disabled={!canEdit || savingContract} onClick={() => { setAvenantEnd(contract.endDate); setAvenantOpen(true); }}><Pencil size={14} /> Créer un avenant</Button>
              <Button variant="secondary" onClick={() => onCreateAlert(contract)}><BellRing size={14} /> Ajouter une alerte</Button>
              <Button variant="secondary" disabled={!canEdit || savingContract} onClick={async () => {
                const renewedStart = addDays(contract.endDate, 1);
                const renewedEnd = addMonths(renewedStart, contract.durationMonths);
                const updated = {
                  ...contract,
                  status: "Actif" as const,
                  startsAt: renewedStart,
                  endDate: renewedEnd,
                  noticeDeadline: subtractDays(renewedEnd, contract.noticeDays),
                  history: [{ id: uid(), date: new Date().toISOString().slice(0, 10), label: `Contrat renouvelé — nouvelle période jusqu’au ${fmtDate(renewedEnd)}`, author: currentUserName }, ...contract.history],
                };
                await commitContractUpdate(updated, "Contrat renouvelé", `Nouvelle période du ${fmtDate(renewedStart)} au ${fmtDate(renewedEnd)}. Les alertes ont été reprogrammées.`);
              }}><RotateCcw size={14} /> Marquer renouvelé</Button>
              {onSubmitValidation && canEdit && contract.status !== "En validation" && (
                <Button
                  variant="secondary"
                  disabled={savingContract}
                  onClick={async () => {
                    setSavingContract(true);
                    try {
                      await onSubmitValidation(contract);
                    } finally {
                      setSavingContract(false);
                    }
                  }}
                >
                  <GitBranch size={14} /> Soumettre à validation
                </Button>
              )}
              {canEdit && (
                <div className="ml-auto min-w-[190px]">
                  <Select
                    aria-label="Statut du contrat"
                    value={contract.status}
                    disabled={savingContract}
                    onChange={(e) => { void changeStatus(e.target.value as ContractStatus); }}
                    className="!h-9 !text-xs"
                  >
                    {CONTRACT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                  </Select>
                </div>
              )}
            </div>

            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-[#17213a] to-brand-950 p-5 text-white">
              <div className="absolute -right-10 -top-12 h-40 w-40 rounded-full border-[24px] border-white/[0.04]" />
              <div className="relative flex flex-wrap items-start justify-between gap-4">
                <div><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Montant du contrat</p><p className="mt-1.5 font-display text-3xl font-bold tracking-tight">{fmtMoney(contract.amount, contract.currency)}</p><p className="mt-1.5 text-[11px] text-slate-400">{contract.paymentTerms}</p></div>
                <ConfidentialityBadge level={contract.confidentiality} />
              </div>
              <div className="relative mt-6"><div className="flex items-center justify-between text-[10px]"><span className="text-slate-400">Début · {fmtDate(contract.startsAt)}</span><span className={daysToEnd < 30 ? "font-semibold text-amber-300" : "text-slate-300"}>{daysToEnd >= 0 ? `${daysToEnd} jours restants` : `Expiré depuis ${Math.abs(daysToEnd)} jours`}</span><span className="text-slate-400">Fin · {fmtDate(contract.endDate)}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-brand-400 via-brand-400 to-brand-400" style={{ width: `${progress}%` }} /></div></div>
            </section>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-rose-200/70 bg-rose-50/50 p-4 dark:border-rose-500/20 dark:bg-rose-500/[0.05]"><div className="flex items-center gap-2"><CalendarClock size={16} className="text-rose-500" /><p className="text-[10px] font-bold uppercase tracking-wider text-rose-500">Date limite de préavis</p></div><p className="mt-2 text-sm font-bold text-slate-800 dark:text-slate-100">{fmtDateLong(contract.noticeDeadline)}</p><p className="mt-1 text-[11px] font-semibold text-rose-500">{deadlineLabel(contract.noticeDeadline)} · {contract.noticeDays} jours de préavis</p></div>
              <div className="rounded-2xl border border-sky-200/70 bg-sky-50/50 p-4 dark:border-sky-500/20 dark:bg-sky-500/[0.05]"><div className="flex items-center gap-2"><Clock3 size={16} className="text-sky-500" /><p className="text-[10px] font-bold uppercase tracking-wider text-sky-500">Date de fin</p></div><p className="mt-2 text-sm font-bold text-slate-800 dark:text-slate-100">{fmtDateLong(contract.endDate)}</p><p className="mt-1 text-[11px] text-sky-600 dark:text-sky-400">{contract.renewal === "Tacite" ? "Reconduction tacite" : contract.renewal === "Expresse" ? "Reconduction expresse" : "Sans reconduction"}</p></div>
            </div>

            <section><h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Informations contractuelles</h3><dl className="mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2">{[
              ["Catégorie", contract.category], ["Tiers / partie", contract.party], ["Service", contract.department], ["Responsable", contract.manager], ["Date de signature", contract.signedAt ? fmtDate(contract.signedAt) : "Non signé"], ["Date d’effet", fmtDate(contract.startsAt)], ["Durée", `${contract.durationMonths} mois`], ["Reconduction", contract.renewal], ["Préavis", `${contract.noticeDays} jours`], ["Avenants", String(contract.avenants)], ["Pénalités", contract.penalties || "Non renseignées"], ["Garanties", contract.guarantees || "Non renseignées"],
            ].map(([label, value]) => <div key={label} className="border-b border-slate-100 py-3 dark:border-slate-800"><dt className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">{label}</dt><dd className="mt-1 text-xs font-medium leading-relaxed text-slate-700 dark:text-slate-200">{value}</dd></div>)}</dl></section>

            <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-50/70 p-4 dark:bg-emerald-500/[0.06]"><ShieldCheck size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" /><div><p className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">Dossier contractuel probant</p><p className="mt-0.5 text-[10px] text-emerald-700/70 dark:text-emerald-300/60">Contrat, avenants, preuves de signature et journaux liés · {relatedDocs.length} pièces indexées</p></div></div>
          </div>
        )}

        {tab === "alerts" && (
          <div className="space-y-5 p-5 sm:p-6">
            <section className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Alertes programmées</h3><p className="mt-0.5 text-[11px] text-slate-400">Avant la date limite de préavis · {fmtDate(contract.noticeDeadline)}</p></div><Badge tone="indigo">{automaticReminders.length} rappel{automaticReminders.length > 1 ? "s" : ""}</Badge></div>
              <div className="mt-4 space-y-2.5">
                {automaticReminders.map((reminder) => (
                  <div key={reminder.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50"><span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", reminder.passed ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15" : "bg-white text-slate-400 dark:bg-slate-800")}>{reminder.passed ? <CheckCircle2 size={15} /> : <Clock3 size={15} />}</span><div className="min-w-0 flex-1"><p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Rappel à J-{reminder.days}</p><p className="mt-0.5 text-[9.5px] text-slate-400">{fmtDate(reminder.date)} · {reminder.channels}</p></div><Badge tone={reminder.passed ? "green" : "slate"} className="px-2 py-0.5 text-[9px]">{reminder.passed ? "Déclenchée" : "Programmée"}</Badge></div>
                ))}
              </div>
            </section>

            <section><h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Alertes liées</h3><div className="mt-3 space-y-2.5">
              {contractAlerts.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center dark:border-slate-700"><BellRing size={22} className="mx-auto text-slate-300" /><p className="mt-2 text-xs text-slate-400">Aucune alerte active pour ce contrat</p></div> : contractAlerts.map((alert) => <div key={alert.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><div className="flex items-center gap-2"><Badge tone={alert.priority === "Critique" ? "red" : alert.priority === "Haute" ? "amber" : "blue"}>{alert.priority}</Badge><Badge tone="slate">{alert.kind}</Badge>{alert.treated && <Badge tone="green">Traitée</Badge>}<span className="ml-auto text-[10px] text-slate-400">{deadlineLabel(alert.dueDate)}</span></div><p className="mt-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{alert.message}</p>{!alert.treated && <Button size="sm" variant="subtle" className="mt-3" onClick={() => onMarkAlert(alert.id)}><Check size={13} /> Marquer comme traitée</Button>}</div>)}
            </div></section>

            <section className="rounded-2xl border border-amber-200/70 bg-amber-50/50 p-4 dark:border-amber-500/20 dark:bg-amber-500/[0.05]"><div className="flex gap-3"><AlertTriangle size={18} className="shrink-0 text-amber-600 dark:text-amber-400" /><div><p className="text-xs font-semibold text-amber-900 dark:text-amber-200">Escalade si non traitée sous 5 jours</p><p className="mt-1 text-[10.5px] leading-relaxed text-amber-800/70 dark:text-amber-200/60">Le responsable {contract.manager} puis le responsable de {contract.department} sont notifiés automatiquement.</p></div></div></section>
          </div>
        )}

        {tab === "documents" && (
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Dossier contractuel</h3><p className="mt-0.5 text-[11px] text-slate-400">Contrat signé, avenants, annexes et preuves</p></div><Button size="sm" variant="secondary" onClick={() => onAddDocument(contract)}><Plus size={14} /> Ajouter une pièce</Button></div>
            {relatedDocs.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center dark:border-slate-700"><FileCheck2 size={26} className="mx-auto text-slate-300" /><p className="mt-3 text-xs font-semibold text-slate-600 dark:text-slate-300">Aucune pièce liée</p><p className="mt-1 text-[10.5px] text-slate-400">Versez le contrat signé ou créez un avenant.</p></div> : <div className="space-y-2.5">{relatedDocs.map((doc) => <button key={doc.id} type="button" onClick={() => onOpenDocument(doc)} className="group flex w-full items-center gap-3 rounded-2xl border border-slate-200 p-4 text-left transition-all hover:border-brand-200 hover:shadow-md dark:border-slate-700 dark:hover:border-brand-500/30"><DocumentIcon type={doc.type} /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">{doc.title}</span><span className="mt-1 flex items-center gap-2"><span className="font-mono text-[9px] text-slate-400">{doc.reference}</span><FileTypeBadge format={doc.format} /><span className="text-[9.5px] text-slate-400">v{doc.version} · {fmtBytes(doc.size)}</span></span></span><ConfidentialityBadge level={doc.confidentiality} compact /><ExternalLink size={15} className="text-slate-300 group-hover:text-brand-700" /></button>)}</div>}
            <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><h4 className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"><FileSignature size={15} className="text-brand-700" /> Signature</h4><div className="mt-3 flex items-center gap-3"><span className={cn("flex h-9 w-9 items-center justify-center rounded-full", contract.signedAt ? "bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15" : "bg-amber-50 text-amber-500 dark:bg-amber-500/15")}>{contract.signedAt ? <CheckCircle2 size={18} /> : <Clock3 size={18} />}</span><div><p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{contract.signedAt ? "Contrat signé par les parties" : contract.status === "En attente de signature" ? "Signature électronique en cours" : "En attente de signature"}</p><p className="mt-0.5 text-[10px] text-slate-400">{contract.signedAt ? `Signé le ${fmtDate(contract.signedAt)} · Preuve de signature archivée` : "Le circuit de signature n’est pas finalisé"}</p></div></div></div>
          </div>
        )}

        {tab === "execution" && (
          <div className="space-y-5 p-5 sm:p-6">
            <section>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Obligations & livrables</h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">Suivi de l’exécution du contrat</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={contract.obligations.every((o) => o.done) && contract.obligations.length > 0 ? "green" : "amber"}>{contract.obligations.filter((o) => o.done).length}/{contract.obligations.length} réalisés</Badge>
                  {canEdit && (
                    <Button size="sm" variant="secondary" onClick={() => setObligationOpen((open) => !open)}>
                      <Plus size={13} /> Ajouter
                    </Button>
                  )}
                </div>
              </div>

              {obligationOpen && canEdit && (
                <form onSubmit={addObligation} className="mt-3 space-y-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-4 dark:border-brand-500/25 dark:bg-brand-400/[0.06]">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
                    <Field label="Obligation / livrable" required>
                      <Input value={obligationLabel} onChange={(e) => setObligationLabel(e.target.value)} placeholder="Ex. : Attestation fiscale trimestrielle" />
                    </Field>
                    <Field label="Échéance" required>
                      <Input type="date" value={obligationDate} onChange={(e) => setObligationDate(e.target.value)} />
                    </Field>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="secondary" type="button" onClick={() => setObligationOpen(false)} disabled={savingContract}>Annuler</Button>
                    <Button size="sm" variant="primary" type="submit" disabled={savingContract}>
                      {savingContract ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Ajouter l’obligation
                    </Button>
                  </div>
                </form>
              )}

              <div className="mt-3 space-y-2">{contract.obligations.length === 0 ? <div className="rounded-xl border border-dashed border-slate-200 py-7 text-center text-xs text-slate-400 dark:border-slate-700">Aucune obligation renseignée</div> : contract.obligations.map((obligation) => <Checkbox key={obligation.id} checked={obligation.done} onChange={() => { void toggleObligation(obligation.id); }} label={obligation.label} description={`Échéance : ${fmtDate(obligation.dueDate)} · ${deadlineLabel(obligation.dueDate)}`} />)}</div>
            </section>

            <section className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700"><h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Historique du contrat</h3><div className="relative mt-5 space-y-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-slate-200 dark:before:bg-slate-700">
              {contract.history.map((event) => <div key={event.id} className="relative flex gap-4 pl-0"><span className="relative z-10 mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-white bg-brand-400 dark:border-[#101827]" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{event.label}</p><span className="text-[9.5px] text-slate-400">{fmtDate(event.date)}</span></div><p className="mt-0.5 text-[10px] text-slate-400">{event.author}</p></div></div>)}
            </div></section>

            <section className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50"><Info size={17} className="mt-0.5 shrink-0 text-brand-700" /><div><p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Historique des dates après avenant</p><p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">Chaque avenant recalcule automatiquement la date de fin et la date limite de préavis. Les anciennes valeurs restent consultables dans le journal d’audit.</p></div></section>
          </div>
        )}
      </Drawer>

      <Modal open={avenantOpen} onClose={() => setAvenantOpen(false)} title="Créer un avenant" description={`Les nouvelles dates seront calculées à partir d’un préavis de ${contract.noticeDays} jours.`} size="md" footer={<><Button variant="secondary" onClick={() => setAvenantOpen(false)} disabled={savingContract}>Annuler</Button><Button variant="primary" onClick={() => { void applyAvenant(); }} disabled={savingContract}>{savingContract ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Enregistrer l’avenant</Button></>}>
        <div className="space-y-4 p-5 sm:p-6">
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Dates actuelles</p><div className="mt-2 flex items-center justify-between gap-3 text-xs"><span className="text-slate-500">Fin : {fmtDate(contract.endDate)}</span><ArrowRight size={13} className="text-slate-300" /><span className="font-semibold text-brand-700 dark:text-brand-300">Nouvelle fin à définir</span></div></div>
          <Field label="Nouvelle date de fin" required><Input type="date" value={avenantEnd} min={contract.endDate} onChange={(e) => setAvenantEnd(e.target.value)} /></Field>
          <Field label="Objet de l’avenant"><Input value={avenantNote} onChange={(e) => setAvenantNote(e.target.value)} placeholder="Ex. : prorogation de 12 mois" /></Field>
          {avenantEnd && <div className="flex items-start gap-2.5 rounded-xl border border-brand-100 bg-brand-50/60 p-3.5 dark:border-brand-500/20 dark:bg-brand-400/[0.06]"><CalendarClock size={16} className="mt-0.5 shrink-0 text-brand-700" /><div><p className="text-[11px] font-semibold text-brand-900 dark:text-brand-200">Nouvelle date limite de préavis</p><p className="mt-0.5 text-xs font-bold text-brand-800 dark:text-brand-300">{fmtDateLong(subtractDays(avenantEnd, contract.noticeDays))}</p><p className="mt-0.5 text-[10px] text-brand-700/70 dark:text-brand-300/60">Les alertes {reminderDelays.map((days) => `J-${days}`).join(" / ")} seront reprogrammées.</p></div></div>}
        </div>
      </Modal>
    </>
  );
}
