import { useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Sector } from "recharts";
import { PieChart as PieChartIcon, Inbox } from "lucide-react";
import ChartTooltip from "./ChartTooltip";
import { cn } from "@/utils/cn";

export interface DonutDatum {
  name: string;
  value: number;
  color: string;
}

interface DonutChartCardProps {
  data: DonutDatum[];
  className?: string;
}

export default function DonutChartCard({ data, className }: DonutChartCardProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const empty = total === 0;
  const active = activeIndex !== null ? data[activeIndex] : null;

  const renderShape = (props: Record<string, any>) => {
    const idx = typeof props.index === "number" ? props.index : 0;
    const isActive = activeIndex === idx;
    const color = data[idx]?.color ?? "var(--chart-brand)";
    const outer =
      typeof props.outerRadius === "number" ? (isActive ? props.outerRadius + 7 : props.outerRadius) : props.outerRadius;
    const dim = activeIndex !== null && !isActive;
    return (
      <Sector
        cx={props.cx}
        cy={props.cy}
        innerRadius={props.innerRadius}
        outerRadius={outer}
        startAngle={props.startAngle}
        endAngle={props.endAngle}
        cornerRadius={6}
        fill={color}
        fillOpacity={dim ? 0.28 : 1}
        style={{
          filter: isActive ? "drop-shadow(0 8px 16px rgba(0,0,0,0.3))" : undefined,
          transition: "outer-radius 0.25s ease, fill-opacity 0.25s ease",
          outline: "none",
        }}
      />
    );
  };

  return (
    <section className={cn("card flex h-full flex-col p-5 sm:p-6", className)} aria-label="Répartition par statut">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <PieChartIcon size={19} strokeWidth={2.2} />
          </span>
          <div>
            <h3 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Statut des documents
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">Répartition sur la période</p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:bg-emerald-500/12 dark:text-emerald-300">
          {data.length} statuts
        </span>
      </div>

      {empty ? (
        <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
          <Inbox size={28} strokeWidth={1.6} />
          <p className="text-sm">Aucune donnée</p>
        </div>
      ) : (
        <>
          <div className="relative mx-auto mt-1 h-[208px] w-full max-w-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip content={<ChartTooltip />} />
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="66%"
                  outerRadius="94%"
                  paddingAngle={3}
                  strokeWidth={0}
                  isAnimationActive
                  animationDuration={900}
                  shape={renderShape}
                  onMouseEnter={(_, i) => setActiveIndex(i)}
                  onMouseLeave={() => setActiveIndex(null)}
                >
                  {data.map((d) => (
                    <Cell key={d.name} fill={d.color} style={{ outline: "none" }} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              {active ? (
                <>
                  <span className="font-display text-[1.7rem] font-bold tabular-nums leading-none tracking-tight text-slate-900 dark:text-slate-50">
                    {new Intl.NumberFormat("fr-FR").format(active.value)}
                  </span>
                  <span className="mt-1.5 max-w-[120px] text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-400 dark:text-slate-500">
                    {active.name}
                  </span>
                  <span className="mt-0.5 text-[11px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                    {((active.value / total) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %
                  </span>
                </>
              ) : (
                <>
                  <span className="font-display text-[1.7rem] font-bold tabular-nums leading-none tracking-tight text-slate-900 dark:text-slate-50">
                    {new Intl.NumberFormat("fr-FR").format(total)}
                  </span>
                  <span className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-400 dark:text-slate-500">
                    documents
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-1.5">
            {data.map((d, i) => (
              <button
                key={d.name}
                type="button"
                onMouseEnter={() => setActiveIndex(i)}
                onMouseLeave={() => setActiveIndex(null)}
                onFocus={() => setActiveIndex(i)}
                onBlur={() => setActiveIndex(null)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 py-2 text-left transition-all duration-200",
                  "hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700/70 dark:hover:bg-slate-400/5",
                  activeIndex === i && "border-slate-200 bg-slate-50 dark:border-slate-700/70 dark:bg-slate-400/5"
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-[4px]" style={{ background: d.color }} />
                  <span className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">{d.name}</span>
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                  {total > 0 ? Math.round((d.value / total) * 100) : 0} %
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
