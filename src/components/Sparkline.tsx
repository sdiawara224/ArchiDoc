import { useId } from "react";
import { cn } from "@/utils/cn";

interface SparklineProps {
  data: number[];
  positive?: boolean | null; // null = teinte neutre (jamais de tendance)
  className?: string;
}

/** Mini graphique en courbes (sparkline) avec dégradé plein. */
export default function Sparkline({ data, positive = true, className }: SparklineProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const w = 120;
  const h = 40;
  const pad = 3;

  if (data.length < 2) {
    return <div className={cn("h-10 w-full", className)} />;
  }

  const max = Math.max(...data);
  const min = Math.min(...data);
  const flat = max === min;
  const range = max - min || 1;
  const stepX = (w - pad * 2) / (data.length - 1);

  const points = data.map((v, i) => {
    const x = pad + i * stepX;
    const y = flat ? h / 2 : pad + (1 - (v - min) / range) * (h - pad * 2);
    return [x, y] as const;
  });

  const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${(pad + (data.length - 1) * stepX).toFixed(1)},${h} L${pad},${h} Z`;
  const stroke = positive === null ? "var(--chart-brand)" : positive ? "#10b981" : "#f43f5e";

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("h-10 w-full", className)} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${id})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={points[points.length - 1][0]} cy={points[points.length - 1][1]} r="2.6" fill={stroke} stroke="#fff" strokeWidth="1.4" />
    </svg>
  );
}
