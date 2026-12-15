import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import {
  Archive,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileArchive,
  FileSearch,
  Grid2X2,
  HardDrive,
  History,
  LayoutList,
  LockKeyhole,
  MoreHorizontal,
  RotateCcw,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  ConfidentialityBadge,
  DocumentIcon,
  EmptyState,
  FileTypeBadge,
  PageHeader,
  Select,
  documentToCSV,
  downloadBlob,
  paginationWindow,
} from "@/components/ui";
import { signedDownloadUrl } from "@/lib/backend";
import {
  DEPARTMENTS,
  DOCUMENT_TYPES,
  INITIAL_DOCUMENTS,
  cn,
  fmtBytes,
  fmtDate,
  fmtNumber,
  type ArchiveDocument,
  type Confidentiality,
  type Department,
  type DocumentType,
  type Lifecycle,
} from "@/lib/archidoc";

interface DocumentsViewProps {
  documents: ArchiveDocument[];
  trash: ArchiveDocument[];
  canManageTrash: boolean;
  canEdit?: boolean;
  canToggleLegalHold?: boolean;
  demoData: boolean;
  initialDepartment?: Department | "all";
  onOpenDocument: (doc: ArchiveDocument) => void;
  onDownloadDocument: (doc: ArchiveDocument) => void;
  onNewDocument: () => void;
  onShareDocument: (doc: ArchiveDocument) => void;
  onMoveToTrash: (doc: ArchiveDocument) => Promise<void> | void;
  onRestoreDocument: (doc: ArchiveDocument) => void;
  onPurgeDocument: (doc: ArchiveDocument) => void;
  onToggleLegalHold: (doc: ArchiveDocument) => void;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

const PAGE_SIZE = 8;

export default function DocumentsView({
  documents,
  trash,
  canManageTrash,
  canEdit = true,
  canToggleLegalHold = true,
  demoData,
  initialDepartment,
  onOpenDocument,
  onDownloadDocument,
  onNewDocument,
  onShareDocument,
  onMoveToTrash,
  onRestoreDocument,
  onPurgeDocument,
  onToggleLegalHold,
  onToast,
}: DocumentsViewProps) {
  const [trashOpen, setTrashOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState<Department | "all">(initialDepartment ?? "all");
  const [type, setType] = useState<DocumentType | "all">("all");
  const [confidentiality, setConfidentiality] = useState<Confidentiality | "all">("all");
  const [lifecycle, setLifecycle] = useState<Lifecycle | "all">("all");
  const [sort, setSort] = useState<"recent" | "oldest" | "title" | "size">("recent");
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(Boolean(initialDepartment && initialDepartment !== "all"));

  useEffect(() => {
    if (initialDepartment !== undefined) {
      setDepartment(initialDepartment);
      if (initialDepartment !== "all") setFiltersOpen(true);
      setPage(1);
    }
  }, [initialDepartment]);
  const [savedAvailable, setSavedAvailable] = useState(() => {
    try { return Boolean(localStorage.getItem("archidoc-saved-search")); } catch { return false; }
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    const list = documents.filter((doc) => {
      if (department !== "all" && doc.department !== department) return false;
      if (type !== "all" && doc.type !== type) return false;
      if (confidentiality !== "all" && doc.confidentiality !== confidentiality) return false;
      if (lifecycle !== "all" && doc.lifecycle !== lifecycle) return false;
      if (q && ![doc.reference, doc.title, doc.party, doc.author, doc.type, doc.department, ...doc.tags].join(" ").toLocaleLowerCase("fr").includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title, "fr");
      if (sort === "size") return b.size - a.size;
      const delta = new Date(b.date).getTime() - new Date(a.date).getTime();
      return sort === "recent" ? delta : -delta;
    });
  }, [documents, query, department, type, confidentiality, lifecycle, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const activeFilterCount = [department, type, confidentiality, lifecycle].filter((v) => v !== "all").length + (query ? 1 : 0);
  const allSelected = pageItems.length > 0 && pageItems.every((d) => selected.includes(d.id));
  const intermediateCount = documents.filter((doc) => doc.lifecycle === "Archive intermédiaire").length;
  const initialIntermediateCount = INITIAL_DOCUMENTS.filter((doc) => doc.lifecycle === "Archive intermédiaire").length;
  const totalVolume = documents.reduce((sum, doc) => sum + doc.size, 0);
  const volumeLabel = totalVolume >= 1024 ** 4
    ? `${(totalVolume / 1024 ** 4).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} To`
    : totalVolume >= 1024 ** 3
      ? `${(totalVolume / 1024 ** 3).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Go`
      : fmtBytes(totalVolume);

  useEffect(() => {
    setSelected((previous) => previous.filter((id) => documents.some((doc) => doc.id === id)));
  }, [documents]);

  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    // Le défilement d'un panneau interne (tableau, visionneuse) ne doit pas
    // refermer le menu juste après son ouverture. Seul le scroll de la page
    // ou un redimensionnement invalide sa position.
    window.addEventListener("scroll", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [menuId]);

  const resetFilters = () => {
    setQuery("");
    setDepartment("all");
    setType("all");
    setConfidentiality("all");
    setLifecycle("all");
    setPage(1);
  };

  const toggleSelected = (id: string) => {
    setSelected((prev) => prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]);
  };

  const exportList = (list = filtered) => {
    downloadBlob(`\ufeff${documentToCSV(list)}`, `archidoc-export-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8");
    onToast("Export terminé", `${list.length} document${list.length > 1 ? "s" : ""} exporté${list.length > 1 ? "s" : ""} avec leurs métadonnées.`, "success");
  };

  const saveSearch = () => {
    try {
      localStorage.setItem("archidoc-saved-search", JSON.stringify({ query, department, type, confidentiality, lifecycle }));
      setSavedAvailable(true);
      onToast("Recherche enregistrée", "Vous pouvez la recharger avec le bouton « Recherche favorite ».", "success");
    } catch {
      onToast("Enregistrement impossible", "Le stockage local n’est pas disponible.", "error");
    }
  };

  const loadSavedSearch = () => {
    try {
      const saved = JSON.parse(localStorage.getItem("archidoc-saved-search") ?? "null") as {
        query?: string;
        department?: Department | "all";
        type?: DocumentType | "all";
        confidentiality?: Confidentiality | "all";
        lifecycle?: Lifecycle | "all";
      } | null;
      if (!saved) return;
      setQuery(saved.query ?? "");
      setDepartment(saved.department ?? "all");
      setType(saved.type ?? "all");
      setConfidentiality(saved.confidentiality ?? "all");
      setLifecycle(saved.lifecycle ?? "all");
      setPage(1);
      onToast("Recherche favorite appliquée", "Les filtres enregistrés ont été restaurés.", "success");
    } catch {
      onToast("Recherche illisible", "La recherche enregistrée est invalide.", "error");
    }
  };

  const downloadSelectionZip = async () => {
    const selection = documents.filter((doc) => selected.includes(doc.id));
    if (selection.length === 0 || exporting) return;
    setExporting(true);
    try {
      const zip = new JSZip();
      const folder = zip.folder("archidoc-export");
      const extensions: Record<ArchiveDocument["format"], string> = {
        "PDF/A": "pdf", PDF: "pdf", DOCX: "docx", XLSX: "xlsx", PNG: "png", JPG: "jpg", WEBP: "webp", EML: "eml", DWG: "dwg",
      };
      let binaries = 0;
      let unavailable = 0;
      for (const doc of selection) {
        const manifest = [
          "ARCHIDOC — FICHE D’ARCHIVE",
          `Référence : ${doc.reference}`,
          `Titre : ${doc.title}`,
          `Type : ${doc.type}`,
          `Service : ${doc.department}`,
          `Date : ${fmtDate(doc.date)}`,
          `Auteur : ${doc.author}`,
          `Tiers : ${doc.party}`,
          `Confidentialité : ${doc.confidentiality}`,
          `Conservation : ${doc.retention}`,
          `Version : ${doc.version}`,
          `Empreinte SHA-256 : ${doc.hash}`,
        ].join("\n");
        if (doc.storagePath) {
          try {
            const url = await signedDownloadUrl(doc.storagePath);
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const blob = await response.blob();
            folder?.file(`${doc.reference}.${extensions[doc.format]}`, blob);
            folder?.file(`${doc.reference}-fiche.txt`, manifest);
            binaries += 1;
            continue;
          } catch {
            unavailable += 1;
          }
        }
        folder?.file(`${doc.reference}-fiche.txt`, `${manifest}\n\nCopie de consultation : le binaire original n’est pas joint à cet export.`);
      }
      folder?.file("index-documents.csv", `\ufeff${documentToCSV(selection)}`);
      folder?.file("lisez-moi.txt", "ArchiDoc — export documentaire\n\nLes fichiers originaux sont joints lorsqu’ils sont disponibles dans le stockage sécurisé.\nLes fiches .txt reprennent les métadonnées et l’empreinte SHA-256 de chaque document.\n");
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(blob, `archidoc-documents-${new Date().toISOString().slice(0, 10)}.zip`, "application/zip");
      if (unavailable > 0) {
        onToast("Archive ZIP téléchargée", `${binaries} fichier${binaries > 1 ? "s" : ""} original${binaries > 1 ? "aux" : ""} joint${binaries > 1 ? "s" : ""} ; ${unavailable} document${unavailable > 1 ? "s" : ""} exporté${unavailable > 1 ? "s" : ""} en fiche texte.`, "warning");
      } else {
        onToast("Archive ZIP téléchargée", `${selection.length} document${selection.length > 1 ? "s" : ""}, ${binaries} original${binaries > 1 ? "aux" : ""} et l’index des métadonnées ont été inclus.`, "success");
      }
    } catch {
      onToast("Export impossible", "L’archive n’a pas pu être générée.", "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Gestion documentaire"
        title="Documents & archives"
        description="Recherchez dans le contenu OCR et les métadonnées, consultez les versions et suivez chaque document tout au long de son cycle de vie."
        actions={
          <>
            {canManageTrash && (
              <Button variant={trashOpen ? "subtle" : "secondary"} onClick={() => setTrashOpen((value) => !value)} aria-pressed={trashOpen}>
                <Trash2 size={16} /> Corbeille {trash.length > 0 && <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">{trash.length}</span>}
              </Button>
            )}
            <Button variant="secondary" onClick={() => exportList()}><Download size={16} /> Exporter</Button>
            {canEdit && <Button variant="primary" onClick={() => onNewDocument()}><UploadCloud size={16} /> Verser un document</Button>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Fonds documentaire", value: fmtNumber(demoData ? 12_847 + documents.length - INITIAL_DOCUMENTS.length : documents.length), detail: "100 % indexés", icon: Archive, color: "indigo" },
          { label: "Documents affichés", value: fmtNumber(filtered.length), detail: activeFilterCount === 0 ? "Aucun filtre actif" : `${activeFilterCount} filtre${activeFilterCount > 1 ? "s" : ""} actif${activeFilterCount > 1 ? "s" : ""}`, icon: FileSearch, color: "sky" },
          { label: "Archives intermédiaires", value: fmtNumber(demoData ? 3_428 + intermediateCount - initialIntermediateCount : intermediateCount), detail: "Verrouillées", icon: LockKeyhole, color: "violet" },
          { label: "Volume conservé", value: demoData ? "2,4 To" : volumeLabel, detail: demoData ? "Copie hors site à jour" : "Volume des fichiers versés", icon: HardDrive, color: "emerald" },
        ].map((stat) => (
          <div key={stat.label} className="card flex items-center gap-3 p-4">
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", stat.color === "indigo" && "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300", stat.color === "sky" && "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300", stat.color === "violet" && "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300", stat.color === "emerald" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300")}>
              <stat.icon size={19} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">{stat.value}</p>
              <p className="truncate text-[10.5px] font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
              <p className="mt-0.5 truncate text-[9.5px] text-slate-400">{stat.detail}</p>
            </div>
          </div>
        ))}
      </div>

      {trashOpen && canManageTrash && (
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:px-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><Trash2 size={19} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Corbeille</h2>
              <p className="mt-0.5 text-[11px] text-slate-400">Les documents sont restaurables pendant 30 jours. Les gels juridiques restent protégés.</p>
            </div>
            <Badge tone="slate">{trash.length} élément{trash.length > 1 ? "s" : ""}</Badge>
          </div>
          {trash.length === 0 ? (
            <EmptyState icon={Trash2} title="La corbeille est vide" description="Les documents supprimés apparaîtront ici avant leur purge définitive." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {trash.map((doc) => (
                <div key={doc.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-5">
                  <DocumentIcon type={doc.type} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{doc.title}</p>
                    <p className="mt-0.5 font-mono text-[9.5px] text-slate-400">{doc.reference} · {fmtDate(doc.date)} · {fmtBytes(doc.size)}</p>
                  </div>
                  {doc.legalHold && <Badge tone="red"><LockKeyhole size={10} /> Gel juridique</Badge>}
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => onRestoreDocument(doc)}><RotateCcw size={13} /> Restaurer</Button>
                    <Button size="sm" variant="danger" disabled={doc.legalHold} title={doc.legalHold ? "Le gel juridique bloque la purge" : undefined} onClick={() => { if (window.confirm(`Supprimer définitivement ${doc.reference} ? Cette action est irréversible.`)) onPurgeDocument(doc); }}><Trash2 size={13} /> Purger</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className={cn("card overflow-hidden", trashOpen && canManageTrash && "hidden")}>
        <div className="border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                placeholder="Rechercher par titre, référence, tiers, mot-clé OCR…"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-10 text-[13px] outline-none transition-all placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-900/50 dark:text-white dark:focus:bg-slate-900"
                aria-label="Rechercher dans les documents"
              />
              {query && <button type="button" onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label="Effacer la recherche"><X size={15} /></button>}
            </div>
            <div className="flex gap-2">
              <Button variant={filtersOpen || activeFilterCount > 0 ? "subtle" : "secondary"} onClick={() => setFiltersOpen((v) => !v)} className="flex-1 lg:flex-none">
                <SlidersHorizontal size={15} /> Filtres {activeFilterCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-400 px-1 text-[10px] text-black">{activeFilterCount}</span>}
              </Button>
              <Button variant="secondary" onClick={saveSearch} title="Enregistrer cette recherche"><Bookmark size={15} /><span className="hidden sm:inline">Enregistrer</span></Button>
              {savedAvailable && <Button variant="ghost" onClick={loadSavedSearch} title="Charger la recherche favorite"><Bookmark size={15} className="text-brand-700 dark:text-brand-300" /><span className="hidden xl:inline">Favorite</span></Button>}
              <div className="hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5 sm:flex dark:border-slate-700 dark:bg-slate-800">
                <button type="button" onClick={() => setLayout("list")} className={cn("flex h-9 w-9 items-center justify-center rounded-lg", layout === "list" ? "bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300" : "text-slate-400")} aria-label="Vue liste" aria-pressed={layout === "list"}><LayoutList size={16} /></button>
                <button type="button" onClick={() => setLayout("grid")} className={cn("flex h-9 w-9 items-center justify-center rounded-lg", layout === "grid" ? "bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300" : "text-slate-400")} aria-label="Vue grille" aria-pressed={layout === "grid"}><Grid2X2 size={16} /></button>
              </div>
            </div>
          </div>

          {filtersOpen && (
            <div className="mt-4 grid animate-fade-up grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 xl:grid-cols-5 dark:border-slate-800">
              <Select value={department} onChange={(e) => { setDepartment(e.target.value as Department | "all"); setPage(1); }} aria-label="Filtrer par service">
                <option value="all">Tous les services</option>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
              <Select value={type} onChange={(e) => { setType(e.target.value as DocumentType | "all"); setPage(1); }} aria-label="Filtrer par type">
                <option value="all">Tous les types</option>
                {DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
              <Select value={confidentiality} onChange={(e) => { setConfidentiality(e.target.value as Confidentiality | "all"); setPage(1); }} aria-label="Filtrer par confidentialité">
                <option value="all">Toute confidentialité</option>
                {["Public", "Interne", "Confidentiel", "Secret"].map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
              <Select value={lifecycle} onChange={(e) => { setLifecycle(e.target.value as Lifecycle | "all"); setPage(1); }} aria-label="Filtrer par cycle de vie">
                <option value="all">Tout le cycle de vie</option>
                {["Actif", "Archive intermédiaire", "Conservation définitive", "À détruire"].map((l) => <option key={l} value={l}>{l}</option>)}
              </Select>
              <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Trier les documents">
                <option value="recent">Plus récents</option>
                <option value="oldest">Plus anciens</option>
                <option value="title">Titre A → Z</option>
                <option value="size">Taille décroissante</option>
              </Select>
            </div>
          )}
        </div>

        {selected.length > 0 && (
          <div className="flex animate-fade-up flex-wrap items-center gap-3 border-b border-brand-100 bg-brand-50/70 px-5 py-3 dark:border-brand-500/15 dark:bg-brand-400/[0.07]">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-400 text-[11px] font-bold text-black">{selected.length}</span>
            <span className="text-xs font-semibold text-brand-900 dark:text-brand-200">document{selected.length > 1 ? "s" : ""} sélectionné{selected.length > 1 ? "s" : ""}</span>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={downloadSelectionZip} disabled={exporting}><FileArchive size={14} /> {exporting ? "Préparation du ZIP…" : "Télécharger en ZIP"}</Button>
              <Button size="sm" variant="secondary" onClick={() => exportList(documents.filter((doc) => selected.includes(doc.id)))}><Download size={14} /> Exporter CSV</Button>
              <Button size="sm" variant="secondary" onClick={() => {
                if (selected.length !== 1) {
                  onToast("Partage multiple", "Sélectionnez un seul document pour ouvrir ses options de partage.", "info");
                  return;
                }
                const doc = documents.find((item) => item.id === selected[0]);
                if (doc) onShareDocument(doc);
              }}><Share2 size={14} /> Partager</Button>
              {canEdit && (
              <Button
                size="sm"
                variant="secondary"
                className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                onClick={async () => {
                  const selection = documents.filter((doc) => selected.includes(doc.id));
                  const held = selection.filter((doc) => doc.legalHold);
                  const movable = selection.filter((doc) => !doc.legalHold);
                  if (movable.length === 0) {
                    onToast("Action bloquée", "Tous les documents sélectionnés sont protégés par un gel juridique.", "warning");
                    return;
                  }
                  for (const doc of movable) {
                    await onMoveToTrash(doc);
                  }
                  setSelected([]);
                  if (held.length > 0) {
                    onToast("Gel juridique respecté", `${held.length} document${held.length > 1 ? "s" : ""} sous gel ${held.length > 1 ? "ont" : "a"} été conservé${held.length > 1 ? "s" : ""}.`, "info");
                  }
                }}
              >
                <Trash2 size={14} /> Corbeille
              </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setSelected([])}><X size={14} /> Annuler</Button>
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            icon={FileSearch}
            title="Aucun document ne correspond"
            description="Modifiez vos critères ou versez un nouveau document dans le fonds documentaire."
            action={<Button variant="secondary" size="sm" onClick={resetFilters}><RotateCcw size={14} /> Réinitialiser les filtres</Button>}
          />
        ) : layout === "list" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/30">
                  <th className="w-12 px-5 py-3">
                    <button type="button" role="checkbox" aria-checked={allSelected} onClick={() => setSelected(allSelected ? [] : pageItems.map((d) => d.id))} className={cn("flex h-[17px] w-[17px] items-center justify-center rounded-md border", allSelected ? "border-brand-600 bg-brand-400 text-black" : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800")} aria-label="Tout sélectionner">
                      {allSelected && <Check size={11} strokeWidth={3} />}
                    </button>
                  </th>
                  <th className="px-2 py-3">Document</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Service</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Confidentialité</th>
                  <th className="px-3 py-3">Cycle de vie</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pageItems.map((doc) => {
                  const isSelected = selected.includes(doc.id);
                  return (
                    <tr key={doc.id} className={cn("group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/30", isSelected && "bg-brand-50/40 dark:bg-brand-400/[0.04]")}>
                      <td className="px-5 py-3.5">
                        <button type="button" role="checkbox" aria-checked={isSelected} onClick={() => toggleSelected(doc.id)} className={cn("flex h-[17px] w-[17px] items-center justify-center rounded-md border", isSelected ? "border-brand-600 bg-brand-400 text-black" : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800")} aria-label={`Sélectionner ${doc.title}`}>
                          {isSelected && <Check size={11} strokeWidth={3} />}
                        </button>
                      </td>
                      <td className="max-w-[360px] px-2 py-3.5">
                        <button type="button" onClick={() => onOpenDocument(doc)} className="flex w-full items-center gap-3 text-left">
                          <DocumentIcon type={doc.type} size="sm" />
                          <span className="min-w-0">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-xs font-semibold text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">{doc.title}</span>
                              {doc.legalHold && <LockKeyhole size={11} className="shrink-0 text-rose-500" aria-label="Sous gel juridique" />}
                              {doc.ocr && <Sparkles size={11} className="shrink-0 text-brand-600 dark:text-brand-300" aria-label="Texte OCR disponible" />}
                            </span>
                            <span className="mt-1 flex items-center gap-2">
                              <span className="font-mono text-[9.5px] text-slate-400">{doc.reference}</span>
                              <FileTypeBadge format={doc.format} />
                              <span className="text-[9.5px] text-slate-400">v{doc.version} · {fmtBytes(doc.size)}</span>
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="px-3 py-3.5 text-[11px] text-slate-500 dark:text-slate-400">{doc.type}</td>
                      <td className="max-w-[150px] px-3 py-3.5"><span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{doc.department}</span></td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-[11px] text-slate-500 dark:text-slate-400">{fmtDate(doc.date)}</td>
                      <td className="px-3 py-3.5"><ConfidentialityBadge level={doc.confidentiality} compact /></td>
                      <td className="px-3 py-3.5">
                        <Badge tone={doc.lifecycle === "Actif" ? "green" : doc.lifecycle === "Archive intermédiaire" ? "blue" : doc.lifecycle === "Conservation définitive" ? "violet" : "red"} className="px-2 py-0.5 text-[9px]">{doc.lifecycle}</Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="relative flex items-center justify-end gap-1">
                          <button type="button" onClick={() => onOpenDocument(doc)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-400/10 dark:hover:text-brand-300" aria-label="Consulter"><Eye size={15} /></button>
                          <button type="button" onClick={() => onDownloadDocument(doc)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-400/10 dark:hover:text-brand-300" aria-label="Télécharger"><Download size={15} /></button>
                          <button type="button" onClick={() => setMenuId(menuId === doc.id ? null : doc.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label="Plus d’actions"><MoreHorizontal size={16} /></button>
                          {menuId === doc.id && (
                            <>
                              <button type="button" className="fixed inset-0 z-10 cursor-default" onClick={() => setMenuId(null)} aria-label="Fermer le menu" tabIndex={-1} />
                            <div className="absolute right-0 top-9 z-20 w-52 animate-dropdown-in rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#172033]">
                              <button type="button" onClick={() => { setMenuId(null); onShareDocument(doc); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"><Share2 size={14} /> Partager de façon sécurisée</button>
                              <button type="button" onClick={() => { setMenuId(null); onOpenDocument(doc); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"><History size={14} /> Historique des versions</button>
                              <button
                                type="button"
                                disabled={!canToggleLegalHold}
                                title={!canToggleLegalHold ? "Réservé aux rôles habilités (Admin, Archiviste, Juriste, Responsable)" : undefined}
                                onClick={() => { setMenuId(null); onToggleLegalHold(doc); }}
                                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                <LockKeyhole size={14} /> {doc.legalHold ? "Lever le gel juridique" : "Appliquer un gel juridique"}
                              </button>
                              {canEdit && (
                                <>
                                  <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                                  <button type="button" disabled={doc.legalHold} onClick={() => { setMenuId(null); onMoveToTrash(doc); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-400 dark:hover:bg-rose-500/10"><Trash2 size={14} /> {doc.legalHold ? "Corbeille bloquée (gel)" : "Mettre à la corbeille"}</button>
                                </>
                              )}
                            </div>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pageItems.map((doc) => {
              const isSelected = selected.includes(doc.id);
              return (
                <article
                  key={doc.id}
                  className={cn(
                    "group rounded-2xl border bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-500/5 dark:bg-slate-800/30 dark:hover:border-brand-500/30",
                    isSelected ? "border-brand-400 ring-2 ring-brand-400/25 dark:border-brand-400/60" : "border-slate-200 dark:border-slate-700/70",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelected(doc.id)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 accent-brand-500"
                        aria-label={`Sélectionner ${doc.title}`}
                      />
                      <DocumentIcon type={doc.type} size="lg" />
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <ConfidentialityBadge level={doc.confidentiality} compact />
                      {doc.legalHold && (
                        <Badge tone="red" className="px-1.5 py-0.5 text-[9px]">
                          <LockKeyhole size={9} /> Gel
                        </Badge>
                      )}
                    </div>
                  </div>
                  <button type="button" onClick={() => onOpenDocument(doc)} className="mt-4 block w-full text-left">
                    <h3 className="line-clamp-2 min-h-10 text-[13px] font-semibold leading-relaxed text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">{doc.title}</h3>
                    <p className="mt-1 font-mono text-[9.5px] text-slate-400">{doc.reference}</p>
                  </button>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                    <span>{doc.type}</span><span>·</span><span>{fmtBytes(doc.size)}</span>
                    <Badge tone={doc.lifecycle === "Actif" ? "green" : doc.lifecycle === "Archive intermédiaire" ? "blue" : doc.lifecycle === "Conservation définitive" ? "violet" : "red"} className="ml-auto px-1.5 py-0.5 text-[9px]">{doc.lifecycle}</Badge>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-700/60">
                    <span className="text-[10px] text-slate-400">{fmtDate(doc.date)}</span>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => onOpenDocument(doc)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-400/10" aria-label="Consulter"><Eye size={14} /></button>
                      <button type="button" onClick={() => onDownloadDocument(doc)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-400/10" aria-label="Télécharger"><Download size={14} /></button>
                      <button type="button" onClick={() => onShareDocument(doc)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-400/10" aria-label="Partager"><Share2 size={14} /></button>
                      {canEdit && (
                        <button
                          type="button"
                          disabled={doc.legalHold}
                          title={doc.legalHold ? "Corbeille bloquée (gel juridique)" : "Mettre à la corbeille"}
                          onClick={() => onMoveToTrash(doc)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-rose-500/10"
                          aria-label={`Mettre ${doc.title} à la corbeille`}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {filtered.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row dark:border-slate-800">
            <p className="text-[11px] text-slate-400">
              Affichage de <span className="font-semibold text-slate-600 dark:text-slate-300">{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)}</span> sur <span className="font-semibold text-slate-600 dark:text-slate-300">{filtered.length}</span> documents
            </p>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Page précédente"><ChevronLeft size={15} /></button>
              {paginationWindow(currentPage, totalPages).map((p, index) => p === "gap" ? (
                <span key={`gap-${index}`} className="px-1 text-xs text-slate-400">…</span>
              ) : (
                <button key={p} type="button" onClick={() => setPage(p)} className={cn("h-8 min-w-8 rounded-lg px-2 text-xs font-semibold", p === currentPage ? "bg-brand-400 text-black shadow-md shadow-brand-600/20" : "border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800")} aria-current={p === currentPage ? "page" : undefined}>{p}</button>
              ))}
              <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Page suivante"><ChevronRight size={15} /></button>
            </div>
          </div>
        )}
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-brand-100 bg-brand-50/50 p-4 dark:border-brand-500/15 dark:bg-brand-400/[0.05]">
        <Sparkles size={17} className="mt-0.5 shrink-0 text-brand-700 dark:text-brand-300" />
        <div>
          <p className="text-xs font-semibold text-brand-900 dark:text-brand-200">Indexation OCR français & anglais activée</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-brand-800/70 dark:text-brand-300/60">Les nouveaux documents sont analysés automatiquement. Les suggestions de classement et d’extraction doivent toujours être validées par un gestionnaire.</p>
        </div>
      </div>
    </div>
  );
}
