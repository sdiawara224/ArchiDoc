import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { ArrowRight, Clock3, FileSignature, Search, Sparkles, X } from "lucide-react";
import { Modal, Badge, DocumentIcon, ContractStatusBadge } from "@/components/ui";
import {
  fmtDate,
  fmtMoney,
  type ArchiveDocument,
  type Contract,
} from "@/lib/archidoc";

interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
  documents: ArchiveDocument[];
  contracts: Contract[];
  onOpenDocument: (doc: ArchiveDocument) => void;
  onOpenContract: (contract: Contract) => void;
}

const suggestions = [
  { label: "Contrats arrivant à échéance", query: "contrat" },
  { label: "Factures du mois", query: "facture" },
  { label: "Documents confidentiels", query: "confidentiel" },
  { label: "Avenants signés", query: "avenant" },
];

export default function SearchPalette({ open, onClose, documents, contracts, onOpenDocument, onOpenContract }: SearchPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const normalized = query.trim().toLocaleLowerCase("fr");

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const docResults = useMemo(() => {
    if (!normalized) return documents.slice(0, 4);
    return documents.filter((d) =>
      [d.reference, d.title, d.party, d.author, d.type, d.department, d.confidentiality, d.lifecycle, ...d.tags]
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(normalized)
    ).slice(0, 6);
  }, [documents, normalized]);

  const contractResults = useMemo(() => {
    if (!normalized) return contracts.slice(0, 3);
    return contracts.filter((c) =>
      [c.reference, c.title, c.party, c.manager, c.category, c.department, c.status]
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(normalized)
    ).slice(0, 5);
  }, [contracts, normalized]);

  const empty = normalized && docResults.length === 0 && contractResults.length === 0;
  const flatResults = useMemo(
    () => [
      ...docResults.map((doc) => ({ kind: "document" as const, id: doc.id, doc })),
      ...contractResults.map((contract) => ({ kind: "contract" as const, id: contract.id, contract })),
    ],
    [docResults, contractResults]
  );

  useEffect(() => {
    setActiveIndex((index) => Math.min(index, Math.max(0, flatResults.length - 1)));
  }, [flatResults.length]);

  const openResult = (index: number) => {
    const result = flatResults[index];
    if (!result) return;
    onClose();
    if (result.kind === "document") onOpenDocument(result.doc);
    else onOpenContract(result.contract);
  };

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => flatResults.length === 0 ? 0 : Math.min(flatResults.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      openResult(activeIndex);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" className="!max-w-2xl">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700/60">
        <Search size={20} className="shrink-0 text-indigo-500" />
        <input
          autoFocus
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
          onKeyDown={onSearchKeyDown}
          placeholder="Rechercher dans le contenu OCR, les métadonnées, les tiers…"
          className="h-9 min-w-0 flex-1 bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
          aria-label="Recherche globale"
        />
        {query && (
          <button type="button" onClick={() => setQuery("")} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Effacer">
            <X size={16} />
          </button>
        )}
        <kbd className="hidden rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-400 sm:block dark:border-slate-700 dark:bg-slate-900">Échap</kbd>
      </div>

      <div className="max-h-[65vh] overflow-y-auto p-3">
        {!normalized && (
          <div className="mb-3 flex flex-wrap gap-2 px-2 pt-1">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.label}
                type="button"
                onClick={() => { setQuery(suggestion.query); setActiveIndex(0); }}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-indigo-500/30 dark:hover:text-indigo-300"
              >
                <Sparkles size={11} /> {suggestion.label}
              </button>
            ))}
          </div>
        )}

        {empty && (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"><Search size={24} /></span>
            <p className="mt-4 text-sm font-semibold text-slate-800 dark:text-slate-100">Aucun résultat pour « {query} »</p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">Vérifiez l’orthographe ou essayez une référence, un tiers ou un mot-clé du contenu OCR.</p>
          </div>
        )}

        {docResults.length > 0 && (
          <section>
            <div className="flex items-center justify-between px-3 pb-1.5 pt-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-400">Documents</p>
              <span className="text-[10px] text-slate-400">{docResults.length} résultat{docResults.length > 1 ? "s" : ""}</span>
            </div>
            <div className="space-y-0.5">
              {docResults.map((doc, index) => (
                <button
                  key={doc.id}
                  type="button"
                  aria-selected={activeIndex === index}
                  onClick={() => {
                    onClose();
                    onOpenDocument(doc);
                  }}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-indigo-50/80 dark:hover:bg-indigo-500/[0.08] ${activeIndex === index ? "bg-indigo-50/80 dark:bg-indigo-500/[0.08]" : ""}`}
                >
                  <DocumentIcon type={doc.type} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-slate-800 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-300">{doc.title}</span>
                    <span className="mt-0.5 flex items-center gap-2 truncate text-[10.5px] text-slate-400">
                      <span className="font-mono">{doc.reference}</span>
                      <span>·</span>
                      <span className="truncate">{doc.party}</span>
                    </span>
                  </span>
                  <Badge tone="slate" className="hidden px-2 py-0.5 text-[9px] sm:inline-flex">{doc.department}</Badge>
                  <ArrowRight size={14} className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-500" />
                </button>
              ))}
            </div>
          </section>
        )}

        {contractResults.length > 0 && (
          <section className="mt-2">
            <div className="flex items-center justify-between px-3 pb-1.5 pt-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-400">Contrats</p>
              <span className="text-[10px] text-slate-400">{contractResults.length} résultat{contractResults.length > 1 ? "s" : ""}</span>
            </div>
            <div className="space-y-0.5">
              {contractResults.map((contract, index) => (
                <button
                  key={contract.id}
                  type="button"
                  aria-selected={activeIndex === docResults.length + index}
                  onClick={() => {
                    onClose();
                    onOpenContract(contract);
                  }}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-violet-50/80 dark:hover:bg-violet-500/[0.08] ${activeIndex === docResults.length + index ? "bg-violet-50/80 dark:bg-violet-500/[0.08]" : ""}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
                    <FileSignature size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-slate-800 group-hover:text-violet-700 dark:text-slate-100 dark:group-hover:text-violet-300">{contract.title}</span>
                    <span className="mt-0.5 flex items-center gap-2 truncate text-[10.5px] text-slate-400">
                      <span className="font-mono">{contract.reference}</span>
                      <span>·</span>
                      <span>{fmtMoney(contract.amount, contract.currency, true)}</span>
                    </span>
                  </span>
                  <span className="hidden sm:block"><ContractStatusBadge status={contract.status} /></span>
                  <ArrowRight size={14} className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-violet-500" />
                </button>
              ))}
            </div>
          </section>
        )}

        {!normalized && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[10.5px] text-slate-400 dark:bg-slate-800/60">
            <Clock3 size={13} />
            <span>Les recherches portent aussi sur le texte extrait par OCR des documents numérisés.</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-[10px] text-slate-400 dark:border-slate-700/60 dark:bg-slate-900/30">
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1"><kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 dark:border-slate-700 dark:bg-slate-800">↑↓</kbd> Naviguer</span>
          <span className="flex items-center gap-1"><kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 dark:border-slate-700 dark:bg-slate-800">↵</kbd> Ouvrir</span>
        </span>
        <span className="hidden items-center gap-1 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Index OCR à jour · {fmtDate(new Date())}</span>
      </div>
    </Modal>
  );
}
