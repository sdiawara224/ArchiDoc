import { TrendingUp, TrendingDown, Minus, type LucideIcon } from "lucide-react";
import { useCountUp } from "@/hooks/useCountUp";
import Sparkline from "./Sparkline";
import { cn } from "@/utils/cn";

export type Accent = "indigo" | "emerald" | "amber" | "sky";

const ACCENTS: Record<Accent, { tile: string; ring: string }> = {
  indigo: {
    tile: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
    ring: "from-indigo-500 to-violet-500",
  },
  emerald: {
    tile: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
    ring: "from-emerald-500 to-teal-500",
  },
  amber: {
    tile: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
    ring: "from-amber-500 to-orange-500",
  },
  sky: {
    tile: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
    ring: "from-sky-500 to-cyan-500",
  },
};

interface KpiCardProps {
  label: string;
  value: number;
  format: (n: number) => string;
  trend: number | null; // fraction, ex: 0.124 = +12,4 %
  spark: number[];
  icon: LucideIcon;
  accent: Accent;
  delay?: number;
}

export default function KpiCard({ label, value, format, trend, spark, icon: Icon, accent, delay = 0 }: KpiCardProps) {
  const animated = useCountUp(value);
  const a = ACCENTS[accent];
  const trendPositive = trend === null ? true : trend >= 0;

  return (
    <div
      className="card card-hover animate-fade-up relative overflow-hidden p-5"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", a.ring)} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors", a.tile)}>
          <Icon size={21} strokeWidth={2.1} />
        </div>
        {trend !== null && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none tabular-nums transition-colors",
              trendPositive
                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/12 dark:text-emerald-300"
                : "bg-rose-50 text-rose-600 dark:bg-rose-500/12 dark:text-rose-300"
            )}
            title="vs. période précédente"
          >
            {trendPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {trendPositive ? "+" : ""}
            {(trend * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %
          </span>
        )}
        {trend === null && (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold leading-none text-slate-500 dark:bg-slate-400/10 dark:text-slate-400"
            title="Aucune donnée de comparaison"
          >
            <Minus size={13} /> —
          </span>
        )}
      </div>

      <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.09em] text-slate-400 dark:text-slate-500">{label}</p>
      <p className="mt-1 font-display text-[1.7rem] font-bold leading-none tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
        {format(animated)}
      </p>

      <div className="mt-3 -mb-1">
        <Sparkline data={spark} positive={trend === null ? null : trend >= 0} />
      </div>
    </div>
  );
}
