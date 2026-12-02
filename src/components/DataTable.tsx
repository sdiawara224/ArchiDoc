import { useEffect, useMemo, useState } from "react";
import {
  Search,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Inbox,
  FileText,
} from "lucide-react";
import type { ArchiveRecord, Status } from "@/lib/data";
import { STATUSES, fmtDate, fmtBytes, fmtCurrency, fmtNumber, stripAccents } from "@/lib/data";
import { cn } from "@/utils/cn";

type SortKey = "ref" | "title" | "category" | "status" | "sizeBytes" | "date" | "value";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 9;

const STATUS_STYLE: Record<Status, { dot: string; pill: string }> = {
  Actif: {
    dot: "bg-emerald-500",
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/25",
  },
  "En révision": {
    dot: "bg-amber-500",
    pill: "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/25",
  },
  Archivé: {
    dot: "bg-indigo-500",
    pill: "bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/12 dark:text-indigo-300 dark:border-indigo-500/25",
  },
  Expiré: {
    dot: "bg-rose-500",
    pill: "bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/12 dark:text-rose-300 dark:border-rose-500/25",
  },
};

const CATEGORY_DOT: Record<string, string> = {
  Contrats: "bg-indigo-500",
  Factures: "bg-sky-500",
  Rapports: "bg-emerald-500",
  Courriers: "bg-amber-500",
  Avenants: "bg-violet-500",
  Autres: "bg-slate-400",
};

const COLUMNS: { key: SortKey; label: string; align?: "right" }[] = [
  { key: "ref", label: "Référence" },
  { key: "title", label: "Titre" },
  { key: "category", label: "Catégorie" },
  { key: "status", label: "Statut" },
  { key: "date", label: "Date" },
  { key: "sizeBytes", label: "Taille", align: "right" },
  { key: "value", label: "Valeur", align: "right" },
];

interface DataTableProps {
  records: ArchiveRecord[];
}

export default function DataTable({ records }: DataTableProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status | "Tous">("Tous");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);

  const statusCounts = useMemo(() => {
    const m = new Map<Status, number>();
    for (const r of records) m.set(r.status, (m.get(r.status) ?? 0) + 1);
    return m;
  }, [records]);

  const filtered = useMemo(() => {
    const q = stripAccents(query.trim());
    return records.filter((r) => {
      if (status !== "Tous" && r.status !== status) return false;
      if (!q) return true;
      return (
        stripAccents(r.ref).includes(q) ||
        stripAccents(r.title).includes(q) ||
        stripAccents(r.category).includes(q) ||
        stripAccents(r.owner).includes(q)
      );
    });
  }, [records, query, status]);

  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    const arr = [...filtered];
    arr.sort((a, b) => {
      switch (sortKey) {
        case "date":
          return (a.date.getTime() - b.date.getTime()) * dir;
        case "sizeBytes":
        case "value":
          return (a[sortKey] - b[sortKey]) * dir;
        default:
          return a[sortKey].localeCompare(b[sortKey], "fr") * dir;
      }
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [query, status, records]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const pageRows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = sorted.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, sorted.length);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "date" ? "desc" : "asc");
    }
  };

  const pages = useMemo(() => {
    const win = 5;
    let start = Math.max(1, page - Math.floor(win / 2));
    let end = Math.min(pageCount, start + win - 1);
    start = Math.max(1, end - win + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, pageCount]);

  return (
    <section className="card overflow-hidden" aria-label="Registre des documents">
      {/* En-tête de la table */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6 dark:border-slate-700/40">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-400/10 dark:text-slate-300">
          <FileText size={18} strokeWidth={2.2} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Registre des documents
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500">{fmtNumber(sorted.length)} documents affichés</p>
        </div>

        <div className="relative ml-auto w-full sm:w-auto">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une référence, un titre…"
            aria-label="Rechercher un document"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-[13px] text-slate-700 placeholder:text-slate-400 transition-colors focus:border-indigo-300 focus:bg-white sm:w-[260px] dark:border-slate-700/60 dark:bg-slate-800/60 dark:text-slate-200 dark:focus:border-indigo-500/50 dark:focus:bg-slate-800"
          />
        </div>
      </div>

      {/* Filtre par statut */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3 sm:px-6 dark:border-slate-700/40">
        <button
          type="button"
          onClick={() => setStatus("Tous")}
          className={cn(
            "rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition-all",
            status === "Tous"
              ? "border-indigo-500/60 bg-indigo-50 text-indigo-700 shadow-sm dark:border-indigo-400/40 dark:bg-indigo-500/15 dark:text-indigo-300"
              : "border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:border-slate-700/60 dark:text-slate-400 dark:hover:border-slate-600"
          )}
        >
          Tous · {fmtNumber(records.length)}
        </button>
        {STATUSES.map((s) => {
          const n = statusCounts.get(s) ?? 0;
          if (n === 0) return null;
          const active = status === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(active ? "Tous" : s)}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition-all",
                active
                  ? "border-indigo-500/60 bg-indigo-50 text-indigo-700 shadow-sm dark:border-indigo-400/40 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:border-slate-700/60 dark:text-slate-400 dark:hover:border-slate-600"
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_STYLE[s].dot)} aria-hidden="true" />
              {s} · {fmtNumber(n)}
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-700/40">
              {COLUMNS.map((col) => {
                const active = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
                    className={cn("px-5 py-3 text-[10.5px] font-semibold uppercase tracking-[0.1em] dark:text-slate-500 sm:px-6", col.align === "right" && "text-right")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 uppercase tracking-[0.1em] transition-colors hover:text-indigo-600 dark:hover:text-indigo-300",
                        active ? "text-indigo-600 dark:text-indigo-300" : "text-slate-400 dark:text-slate-500",
                        col.align === "right" && "flex-row-reverse"
                      )}
                    >
                      {col.label}
                      {active ? (
                        sortDir === "asc" ? <ArrowUp size={12} strokeWidth={2.5} /> : <ArrowDown size={12} strokeWidth={2.5} />
                      ) : (
                        <ArrowUpDown size={12} className="opacity-40" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r) => (
              <tr
                key={r.id}
                className="group border-b border-slate-100/80 transition-colors last:border-0 hover:bg-indigo-50/40 dark:border-slate-700/30 dark:hover:bg-slate-600/8"
              >
                <td className="px-5 py-3.5 sm:px-6">
                  <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-semibold tracking-tight text-slate-600 dark:bg-slate-400/10 dark:text-slate-300">
                    {r.ref}
                  </span>
                </td>
                <td className="max-w-[280px] px-5 py-3.5 sm:px-6">
                  <p className="truncate text-[13px] font-medium text-slate-800 group-hover:text-indigo-700 dark:text-slate-200 dark:group-hover:text-indigo-300">
                    {r.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{r.owner}</p>
                </td>
                <td className="px-5 py-3.5 sm:px-6">
                  <span className="inline-flex items-center gap-2 text-[12px] font-medium text-slate-600 dark:text-slate-300">
                    <span className={cn("h-2 w-2 rounded-full", CATEGORY_DOT[r.category])} aria-hidden="true" />
                    {r.category}
                  </span>
                </td>
                <td className="px-5 py-3.5 sm:px-6">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                      STATUS_STYLE[r.status].pill
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_STYLE[r.status].dot)} aria-hidden="true" />
                    {r.status}
                  </span>
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-[12.5px] tabular-nums text-slate-500 dark:text-slate-400 sm:px-6">
                  {fmtDate(r.date)}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-right text-[12.5px] tabular-nums text-slate-600 dark:text-slate-300 sm:px-6">
                  {fmtBytes(r.sizeBytes)}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-right text-[12.5px] font-semibold tabular-nums text-slate-800 dark:text-slate-100 sm:px-6">
                  {r.value > 0 ? fmtCurrency(r.value) : <span className="font-normal text-slate-300 dark:text-slate-600">—</span>}
                </td>
              </tr>
            ))}
            {pageRows.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length} className="px-6 py-16 text-center">
                  <Inbox size={32} strokeWidth={1.5} className="mx-auto text-slate-300 dark:text-slate-600" />
                  <p className="mt-3 font-display text-sm font-semibold text-slate-600 dark:text-slate-300">Aucun document trouvé</p>
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                    Modifiez la recherche ou les filtres pour afficher des résultats.
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-700/40 sm:px-6">
        <p className="text-[12px] tabular-nums text-slate-400 dark:text-slate-500">
          {from}–{to} sur <span className="font-semibold text-slate-600 dark:text-slate-300">{fmtNumber(sorted.length)}</span> documents
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
            aria-label="Page précédente"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-transparent dark:border-slate-700/60 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <ChevronLeft size={16} />
          </button>
          {pages.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={cn(
                "h-8 min-w-8 rounded-lg px-2 text-[12.5px] font-semibold tabular-nums transition-colors",
                p === page
                  ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25"
                  : "border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700/60 dark:text-slate-400 dark:hover:bg-slate-800"
              )}
            >
              {p}
            </button>
          ))}
          <button
            type="button"
            disabled={page === pageCount}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Page suivante"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-transparent dark:border-slate-700/60 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
