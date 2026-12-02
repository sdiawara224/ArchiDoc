import { Building2, Inbox } from "lucide-react";
import { fmtNumber } from "@/lib/data";
import { cn } from "@/utils/cn";

export interface DeptDatum {
  name: string;
  count: number;
}

interface DepartementsCardProps {
  data: DeptDatum[];
  className?: string;
}

const PALETTE = [
  "from-indigo-500 to-violet-500",
  "from-sky-500 to-cyan-500",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-fuchsia-500 to-pink-500",
  "from-slate-400 to-slate-500",
];

export default function DepartementsCard({ data, className }: DepartementsCardProps) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((s, d) => s + d.count, 0);

  return (
    <section className={cn("card flex h-full flex-col p-5 sm:p-6", className)} aria-label="Volume par département">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
          <Building2 size={19} strokeWidth={2.2} />
        </span>
        <div>
          <h3 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Départements
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500">Volumes par département — période active</p>
        </div>
      </div>

      {total === 0 ? (
        <div className="flex min-h-[240px] flex-1 flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
          <Inbox size={28} strokeWidth={1.6} />
          <p className="text-sm">Aucune donnée</p>
        </div>
      ) : (
        <ul className="mt-5 flex-1 space-y-4">
          {data.map((d, i) => (
            <li key={d.name}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="truncate text-[12.5px] font-medium text-slate-600 dark:text-slate-300">{d.name}</span>
                <span className="shrink-0 text-[12px] font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                  {fmtNumber(d.count)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-400/10">
                <div
                  className={cn(
                    "h-full rounded-full bg-gradient-to-r transition-[width] duration-700 ease-out",
                    PALETTE[i % PALETTE.length]
                  )}
                  style={{ width: `${Math.max(3, (d.count / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-700/40">
        <p className="text-[11.5px] text-slate-400 dark:text-slate-500">
          {fmtNumber(total)} documents parmi <span className="font-semibold text-slate-600 dark:text-slate-300">{data.length} départements</span>
        </p>
      </div>
    </section>
  );
}
