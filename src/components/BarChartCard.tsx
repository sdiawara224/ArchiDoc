import { useId } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList } from "recharts";
import { BarChart3, Inbox } from "lucide-react";
import ChartTooltip from "./ChartTooltip";
import { cn } from "@/utils/cn";

export interface BarDatum {
  name: string;
  count: number;
}

interface BarChartCardProps {
  data: BarDatum[];
  dark: boolean;
  className?: string;
}

export default function BarChartCard({ data, dark, className }: BarChartCardProps) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const tick = dark ? "#7d8aa5" : "#64748b";
  const grid = dark ? "rgba(148, 163, 184, 0.13)" : "rgba(148, 163, 184, 0.22)";
  const empty = data.length === 0 || data.every((d) => d.count === 0);
  const total = data.reduce((s, d) => s + d.count, 0);

  return (
    <section className={cn("card flex h-full flex-col p-5 sm:p-6", className)} aria-label="Volume par catégorie">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
            <BarChart3 size={19} strokeWidth={2.2} />
          </span>
          <div>
            <h3 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Volume par catégorie
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">Document déposés — selon le filtre</p>
          </div>
        </div>
        <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-600 dark:bg-violet-500/12 dark:text-violet-300">
          {new Intl.NumberFormat("fr-FR").format(total)} documents
        </span>
      </div>

      <div className="mt-5 min-h-[280px] flex-1">
        {empty ? (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
            <Inbox size={28} strokeWidth={1.6} />
            <p className="text-sm">Aucune catégorie sur la période</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data} layout="vertical" margin={{ top: 4, right: 34, left: 4, bottom: 4 }} barCategoryGap={13}>
              <defs>
                <linearGradient id={`barGrad-${gid}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={dark ? "#818cf8" : "#6366f1"} />
                  <stop offset="100%" stopColor={dark ? "#c084fc" : "#a855f7"} />
                </linearGradient>
              </defs>
              <CartesianGrid horizontal={false} stroke={grid} strokeDasharray="3 6" />
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="name"
                width={104}
                axisLine={false}
                tickLine={false}
                tick={{ fill: tick, fontSize: 12, fontWeight: 500 }}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: dark ? "rgba(129, 140, 248, 0.08)" : "rgba(99, 102, 241, 0.06)" }} />
              <Bar
                dataKey="count"
                name="Documents"
                fill={`url(#barGrad-${gid})`}
                radius={[5, 10, 10, 5]}
                maxBarSize={24}
                animationDuration={900}
              >
                <LabelList
                  dataKey="count"
                  position="right"
                  offset={8}
                  style={{ fill: tick, fontSize: 11.5, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
