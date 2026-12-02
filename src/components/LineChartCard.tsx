import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Activity, Inbox } from "lucide-react";
import ChartTooltip from "./ChartTooltip";
import { cn } from "@/utils/cn";

export interface LinePoint {
  label: string;
  ajoutes: number;
  archives: number;
}

interface LineChartCardProps {
  data: LinePoint[];
  dark: boolean;
  className?: string;
}

export default function LineChartCard({ data, dark, className }: LineChartCardProps) {
  const tick = dark ? "#7d8aa5" : "#94a3b8";
  const grid = dark ? "rgba(148, 163, 184, 0.13)" : "rgba(148, 163, 184, 0.24)";
  const totalAjoutes = data.reduce((s, d) => s + d.ajoutes, 0);
  const totalArchives = data.reduce((s, d) => s + d.archives, 0);
  const seriesMain = dark ? "#8b8cf8" : "#6366f1";
  const seriesSec = dark ? "#34d399" : "#0d9488";
  const empty = data.length === 0 || totalAjoutes === 0;

  return (
    <section className={cn("card flex h-full flex-col p-5 sm:p-6", className)} aria-label="Volumes d'activité">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
            <Activity size={19} strokeWidth={2.2} />
          </span>
          <div>
            <h3 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Volumes d'activité
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">Ajouts et archivage sur la période</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-600 dark:bg-indigo-500/12 dark:text-indigo-300">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            {new Intl.NumberFormat("fr-FR").format(totalAjoutes)} ajouts
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-600 dark:bg-teal-500/12 dark:text-teal-300">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
            {new Intl.NumberFormat("fr-FR").format(totalArchives)} archivés
          </span>
        </div>
      </div>

      <div className="mt-4 min-h-[240px] flex-1">
        {empty ? (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
            <Inbox size={28} strokeWidth={1.6} />
            <p className="text-sm">Aucune donnée sur la période</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={252}>
            <LineChart data={data} margin={{ top: 12, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 6" vertical={false} stroke={grid} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: tick, fontSize: 11 }}
                dy={8}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: tick, fontSize: 11 }} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: dark ? "#3b4a6b" : "#cbd5e1", strokeWidth: 1.5, strokeDasharray: "4 4" }} />
              <Line
                type="monotone"
                dataKey="ajoutes"
                name="Ajouts"
                stroke={seriesMain}
                strokeWidth={2.6}
                dot={false}
                activeDot={{ r: 5, stroke: dark ? "#131c2e" : "#fff", strokeWidth: 2 }}
                animationDuration={900}
              />
              <Line
                type="monotone"
                dataKey="archives"
                name="Archivés"
                stroke={seriesSec}
                strokeWidth={2.2}
                strokeDasharray="6 4"
                dot={false}
                activeDot={{ r: 4.5, stroke: dark ? "#131c2e" : "#fff", strokeWidth: 2 }}
                animationDuration={900}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
