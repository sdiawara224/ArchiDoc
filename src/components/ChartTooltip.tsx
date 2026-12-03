/** Infobulle réactive partagée par tous les graphiques (thème clair/sombre). */
interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number | string;
    color?: string;
    fill?: string;
    payload?: Record<string, unknown>;
  }>;
  label?: string | number;
  format?: (v: number) => string;
}

export default function ChartTooltip({ active, payload, label, format }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const fmt = (v: unknown): string => {
    const n = typeof v === "string" ? Number(v.replace(/\s/g, "").replace(",", ".")) : (v as number);
    return isFinite(n) ? (format ? format(n) : n.toLocaleString("fr-FR")) : String(v ?? "");
  };

  return (
    <div className="min-w-[150px] rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2.5 shadow-xl shadow-slate-900/10 backdrop-blur-md dark:border-slate-700/70 dark:bg-[#1b2438]/95 dark:shadow-black/40">
      {label !== undefined && label !== "" && (
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-slate-500">
          {label}
        </p>
      )}
      <div className="space-y-1.5">
        {payload.map((entry, i) => {
          const dot = entry.color || entry.fill || "var(--chart-brand)";
          const name = entry.name || (entry.payload?.name as string) || "";
          return (
            <div key={i} className="flex items-center justify-between gap-6 text-[12px]">
              <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} />
                {name}
              </span>
              <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-100">{fmt(entry.value)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
