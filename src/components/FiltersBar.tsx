import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { RangePreset } from "@/lib/data";
import { RANGE_OPTIONS } from "@/lib/data";
import { cn } from "@/utils/cn";

export interface SegmentOption {
  value: string;
  label: string;
  count: number;
}

interface FiltersBarProps {
  range: RangePreset;
  onRange: (r: RangePreset) => void;
  segment: string;
  onSegment: (s: string) => void;
  segments: SegmentOption[];
  onReset: () => void;
  isFiltered: boolean;
}

export default function FiltersBar({ range, onRange, segment, onSegment, segments, onReset, isFiltered }: FiltersBarProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const current = segments.find((s) => s.value === segment) ?? segments[0];

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Plage de dates */}
      <div
        role="radiogroup"
        aria-label="Plage de dates"
        className="inline-flex items-center gap-1 rounded-2xl border border-slate-200/80 bg-white p-1 shadow-sm shadow-slate-900/4 dark:border-slate-700/60 dark:bg-[#131c2e] dark:shadow-black/20"
      >
        {RANGE_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            role="radio"
            aria-checked={range === opt.key}
            type="button"
            onClick={() => onRange(opt.key)}
            className={cn(
              "relative rounded-xl px-3.5 py-2 text-[12.5px] font-semibold tabular-nums transition-all duration-200",
              range === opt.key
                ? "bg-gradient-to-r from-brand-400 to-brand-500 text-black shadow-md shadow-brand-600/25"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-slate-200"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Segment */}
      <div className="relative" ref={rootRef}>
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 text-[12.5px] font-semibold text-slate-700 shadow-sm shadow-slate-900/4 transition-colors dark:border-slate-700/60 dark:bg-[#131c2e] dark:text-slate-200",
            open && "border-brand-300 dark:border-brand-500/50"
          )}
        >
          <SlidersHorizontal size={15} className="text-brand-700 dark:text-brand-300" />
          <span className="text-slate-400 dark:text-slate-500">Segment :</span>
          {current?.label}
          <ChevronDown size={15} className={cn("ml-1 text-slate-400 transition-transform duration-300", open && "rotate-180")} />
        </button>

        {open && (
          <div
            role="listbox"
            aria-label="Segment"
            className="animate-fade-in absolute left-0 top-[calc(100%+8px)] z-40 w-[280px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-2xl shadow-slate-900/15 backdrop-blur-xl sm:w-[300px] dark:border-slate-700/60 dark:bg-[#161f33]/95 dark:shadow-black/50"
          >
            <p className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
              Type de documents
            </p>
            <div className="max-h-[260px] overflow-y-auto">
              {segments.map((opt) => (
                <button
                  key={opt.value}
                  role="option"
                  aria-selected={segment === opt.value}
                  type="button"
                  onClick={() => {
                    onSegment(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
                    segment === opt.value
                      ? "bg-brand-50 text-brand-800 dark:bg-brand-400/15 dark:text-brand-300"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700/40"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-4 w-4 items-center justify-center rounded-md border transition-colors",
                        segment === opt.value
                          ? "border-brand-500 bg-brand-400 text-black"
                          : "border-slate-300 dark:border-slate-600"
                      )}
                    >
                      {segment === opt.value && <Check size={11} strokeWidth={3} />}
                    </span>
                    {opt.label}
                  </span>
                  <span className="text-[11.5px] font-semibold tabular-nums text-slate-400 dark:text-slate-500">
                    {new Intl.NumberFormat("fr-FR").format(opt.count)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {isFiltered && (
        <button
          type="button"
          onClick={onReset}
          className="animate-fade-in inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-[12.5px] font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <RotateCcw size={14} />
          Réinitialiser
        </button>
      )}

      <p className="ml-auto hidden text-[11.5px] font-medium text-slate-400 lg:block dark:text-slate-500">
        Filtres appliqués à toutes les vues
      </p>
    </div>
  );
}
