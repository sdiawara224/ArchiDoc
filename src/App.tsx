import { useEffect, useMemo, useState } from "react";
import { Files, Euro, BadgeCheck, HardDrive } from "lucide-react";

import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import FiltersBar, { type SegmentOption } from "@/components/FiltersBar";
import KpiCard from "@/components/KpiCard";
import LineChartCard, { type LinePoint } from "@/components/LineChartCard";
import BarChartCard, { type BarDatum } from "@/components/BarChartCard";
import DonutChartCard, { type DonutDatum } from "@/components/DonutChartCard";
import DepartementsCard, { type DeptDatum } from "@/components/DepartementsCard";
import DataTable from "@/components/DataTable";

import {
  CATEGORIES,
  STATUSES,
  DATA_START,
  generateRecords,
  rangeStart,
  fmtAxis,
  fmtBytes,
  fmtCurrencyCompact,
  fmtNumber,
  type ArchiveRecord,
  type RangePreset,
  type Status,
} from "@/lib/data";

const STATUS_COLORS: Record<Status, string> = {
  Actif: "#10b981",
  "En révision": "#f59e0b",
  Archivé: "#6366f1",
  Expiré: "#f43f5e",
};

const SPARK_BUCKETS = 12;

function bucketize(records: ArchiveRecord[], start: Date, end: Date, n: number, metric: (r: ArchiveRecord) => number): number[] {
  const span = end.getTime() - start.getTime();
  const buckets = new Array(n).fill(0) as number[];
  if (span <= 0) return buckets;
  for (const r of records) {
    const t = r.date.getTime();
    const i = Math.floor(((t - start.getTime()) / span) * n);
    if (i >= 0 && i < n) buckets[i] += metric(r);
  }
  return buckets;
}

function trendOf(current: number, previous: number | null): number | null {
  if (previous === null || previous === 0) return null;
  return (current - previous) / previous;
}

export default function App() {
  const records = useMemo(() => generateRecords(730), []);
  const end = useMemo(() => new Date(), []);

  const [dark, setDark] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem("archivage-theme");
      if (stored) return stored === "dark";
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    } catch {
      return false;
    }
  });
  const [range, setRange] = useState<RangePreset>("90d");
  const [segment, setSegment] = useState<string>("all");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("archivage-theme", dark ? "dark" : "light");
    } catch {
      /* stockage indisponible */
    }
  }, [dark]);

  const start = useMemo(() => rangeStart(range), [range]);

  const baseFiltered = useMemo(
    () => records.filter((r) => r.date >= start && r.date <= end),
    [records, start, end]
  );

  const filtered = useMemo(
    () => (segment === "all" ? baseFiltered : baseFiltered.filter((r) => r.category === segment)),
    [baseFiltered, segment]
  );

  const prev = useMemo(() => {
    const span = end.getTime() - start.getTime();
    const prevStart = new Date(start.getTime() - span);
    if (prevStart.getTime() < DATA_START.getTime()) return null;
    const pool = records.filter((r) => r.date >= prevStart && r.date < start);
    return segment === "all" ? pool : pool.filter((r) => r.category === segment);
  }, [records, start, end, segment]);

  // --- KPIs ---
  const kpi = useMemo(() => {
    const sum = (list: ArchiveRecord[], fn: (r: ArchiveRecord) => number) => list.reduce((s, r) => s + fn(r), 0);
    const metrics = [
      { key: "total", label: "Total documents", fn: () => 1, spark: () => 1, fmt: fmtNumber },
      { key: "valeur", label: "Valeur des contrats", fn: (r: ArchiveRecord) => r.value, spark: (r: ArchiveRecord) => r.value, fmt: fmtCurrencyCompact },
      { key: "actifs", label: "Documents actifs", fn: (r: ArchiveRecord) => (r.status === "Actif" ? 1 : 0), spark: (r: ArchiveRecord) => (r.status === "Actif" ? 1 : 0), fmt: fmtNumber },
      { key: "taille", label: "Taille totale", fn: (r: ArchiveRecord) => r.sizeBytes, spark: (r: ArchiveRecord) => r.sizeBytes, fmt: fmtBytes },
    ] as const;

    return metrics.map((m) => {
      const current = sum(filtered, m.fn);
      const previous = prev ? sum(prev, m.fn) : null;
      return {
        ...m,
        current,
        trend: trendOf(current, previous),
        spark: bucketize(filtered, start, end, SPARK_BUCKETS, (r) => m.spark(r)),
      };
    });
  }, [filtered, prev, start, end]);

  // --- Graphiques ---
  const lineData = useMemo<LinePoint[]>(() => {
    const span = end.getTime() - start.getTime();
    const days = span / 86_400_000;
    const n = days <= 40 ? 10 : days <= 100 ? 12 : 14;
    const ajoutes = bucketize(filtered, start, end, n, () => 1);
    const archives = bucketize(filtered.filter((r) => r.status === "Archivé"), start, end, n, () => 1);
    return ajoutes.map((a, i) => ({
      label: fmtAxis(new Date(start.getTime() + (span * (i + 0.5)) / n)),
      ajoutes: a,
      archives: archives[i],
    }));
  }, [filtered, start, end]);

  const barData = useMemo<BarDatum[]>(() => {
    const counts = new Map<string, number>();
    for (const c of CATEGORIES) counts.set(c, 0);
    for (const r of filtered) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
    return CATEGORIES.map((c) => ({ name: c, count: counts.get(c) ?? 0 })).filter((d) => d.count > 0);
  }, [filtered]);

  const donutData = useMemo<DonutDatum[]>(() => {
    return STATUSES.map((s) => ({
      name: s,
      value: filtered.filter((r) => r.status === s).length,
      color: STATUS_COLORS[s],
    })).filter((d) => d.value > 0);
  }, [filtered]);

  const deptData = useMemo<DeptDatum[]>(() => {
    const counts = new Map<string, number>();
    for (const r of filtered) counts.set(r.owner, (counts.get(r.owner) ?? 0) + 1);
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  const segments = useMemo<SegmentOption[]>(() => {
    const counts = new Map<string, number>();
    for (const r of baseFiltered) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
    return [
      { value: "all", label: "Toutes catégories", count: baseFiltered.length },
      ...CATEGORIES.map((c) => ({ value: c as string, label: c, count: counts.get(c) ?? 0 })),
    ];
  }, [baseFiltered]);

  const isFiltered = range !== "90d" || segment !== "all";

  const icons = [Files, Euro, BadgeCheck, HardDrive] as const;
  const accents = ["indigo", "emerald", "amber", "sky"] as const;

  return (
    <div className="page-bg min-h-screen font-sans text-slate-800 dark:text-slate-200">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="lg:pl-[272px]">
        <Header dark={dark} onToggleTheme={() => setDark((v) => !v)} onOpenMenu={() => setSidebarOpen(true)} />

        <main className="mx-auto w-full max-w-[1440px] px-4 pb-14 pt-6 sm:px-6 lg:px-8">
          <FiltersBar
            range={range}
            onRange={setRange}
            segment={segment}
            onSegment={setSegment}
            segments={segments}
            onReset={() => {
              setRange("90d");
              setSegment("all");
            }}
            isFiltered={isFiltered}
          />

          {/* Cartes KPI */}
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {kpi.map((k, i) => {
              const Icon = icons[i];
              return (
                <KpiCard
                  key={k.key}
                  label={k.label}
                  value={k.current}
                  format={k.fmt}
                  trend={k.trend}
                  spark={k.spark}
                  icon={Icon}
                  accent={accents[i]}
                  delay={i * 70}
                />
              );
            })}
          </div>

          {/* Chaîne temporelle + statut */}
          <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
            <LineChartCard data={lineData} dark={dark} className="xl:col-span-2" />
            <DonutChartCard data={donutData} />
          </div>

          {/* Barres + départements */}
          <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
            <BarChartCard data={barData} dark={dark} className="xl:col-span-2" />
            <DepartementsCard data={deptData} />
          </div>

          {/* Tableau */}
          <div className="mt-5">
            <DataTable records={filtered} />
          </div>

          <footer className="mt-8 text-center text-[11.5px] text-slate-400 dark:text-slate-600">
            Archivage — Tableau de bord de gestion des contrats · Données d'exemple générées localement
          </footer>
        </main>
      </div>
    </div>
  );
}
