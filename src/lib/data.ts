// ---------------------------------------------------------------------------
// Données d'échantillon générées de façon déterministe (semblables à une vraie
// base d'archivage électronique : 12 mois d'activité, saisonnalité, tendances).
// ---------------------------------------------------------------------------

export type Category = "Contrats" | "Factures" | "Rapports" | "Courriers" | "Avenants" | "Autres";
export type Status = "Actif" | "En révision" | "Archivé" | "Expiré";

export interface ArchiveRecord {
  id: number;
  ref: string;
  title: string;
  category: Category;
  status: Status;
  sizeBytes: number;
  date: Date;
  value: number; // € — renseigné uniquement pour les contrats
  owner: string;
}

export const CATEGORIES: Category[] = ["Contrats", "Factures", "Rapports", "Courriers", "Avenants", "Autres"];
export const STATUSES: Status[] = ["Actif", "En révision", "Archivé", "Expiré"];
export const SEGMENTS: Category[] = [...CATEGORIES];

const CATEGORY_WEIGHTS: Record<Category, number> = {
  Contrats: 0.34,
  Factures: 0.24,
  Rapports: 0.15,
  Courriers: 0.1,
  Avenants: 0.08,
  Autres: 0.09,
};

const PREFIX: Record<Category, string> = {
  Contrats: "CTR",
  Factures: "FAC",
  Rapports: "RPT",
  Courriers: "COR",
  Avenants: "AVN",
  Autres: "AUT",
};

// Statuts spécifiques à la catégorie (poids)
const STATUS_WEIGHTS: Record<Category, [Status, number][]> = {
  Contrats: [["Actif", 0.52], ["Expiré", 0.19], ["En révision", 0.12], ["Archivé", 0.17]],
  Factures: [["Archivé", 0.48], ["Actif", 0.34], ["Expiré", 0.1], ["En révision", 0.08]],
  Rapports: [["Archivé", 0.55], ["Actif", 0.28], ["En révision", 0.09], ["Expiré", 0.08]],
  Courriers: [["Archivé", 0.62], ["Actif", 0.22], ["En révision", 0.06], ["Expiré", 0.1]],
  Avenants: [["Actif", 0.6], ["En révision", 0.24], ["Archivé", 0.12], ["Expiré", 0.04]],
  Autres: [["Archivé", 0.5], ["Actif", 0.3], ["En révision", 0.1], ["Expiré", 0.1]],
};

const COMPANIES = [
  "Société Durand", "Groupe Lefèvre", "Cabinet Moreau", "SAS Girard", "Maison Perrot",
  "Groupe Bernard", "SAS Lambert", "Groupe Fontaine", "Société Mercier", "Cabinet Faure",
  "Groupe Roche", "SAS Blanchard", "Maison Lemoine", "Groupe Perrin", "Société Aubert",
  "Cabinet Girard", "SAS Chevrel", "Groupe Deschamps", "Société Fabre", "Groupe Colin",
];

const TOPICS = [
  "conformité RGPD", "révision réglementaire", "audit interne", "procédure d'archivage",
  "traçabilité des flux", "archivage à valeur probante", "classification documentaire",
  "rétention des données", "dématérialisation", "hébergement sécurisé",
];

const OWNERS = ["Juridique", "Comptabilité", "Ressources humaines", "Direction", "Informatique", "Commercial"];

// RNG déterministe (mulberry32) — mêmes données à chaque chargement
export function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick<T>(rng: () => number, entries: [T, number][]): T {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [v, w] of entries) {
    r -= w;
    if (r <= 0) return v;
  }
  return entries[entries.length - 1][0];
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function buildTitle(rng: () => number, category: Category): string {
  const company = pick(rng, COMPANIES);
  const topic = pick(rng, TOPICS);
  const year = new Date().getFullYear();
  const n = 1 + Math.floor(rng() * 9);
  switch (category) {
    case "Contrats":
      return pick(rng, [
        `Contrat de prestation — ${company}`,
        `Contrat cadre — ${company}`,
        `Contrat de licence — ${pick(rng, ["ERP", "SaaS", "Cloud", "CRM", "Logiciel"])} ${company}`,
        `Prestation de services — ${company}`,
        `Contrat de maintenance — ${company}`,
        `Convention de partenariat — ${company}`,
      ]);
    case "Factures":
      return rng() > 0.85 ? `Avoir #AVO-${year}-${String(n).padStart(4, "0")}` : `Facture #FAC-${year}-${String(n).padStart(4, "0")}`;
    case "Rapports":
      return pick(rng, [
        `Rapport trimestriel T${n} ${year}`,
        `Rapport d'audit T${n} ${year}`,
        `Rapport de conformité — ${company}`,
        `Rapport d'activité — ${topic}`,
      ]);
    case "Courriers":
      return pick(rng, [
        `Lettre recommandée — ${company}`,
        `Courriel de relance — ${company}`,
        `Avis de réception — ${company}`,
        `Notification de révision — ${company}`,
      ]);
    case "Avenants":
      return pick(rng, [
        `Avenant n°${n} — ${company}`,
        `Détermination n°${n}/${year} — ${topic}`,
        `Amendement n°${n} — ${company}`,
      ]);
    case "Autres":
      return pick(rng, [
        `Note interne — ${topic}`,
        `Procédure — ${topic}`,
        `Référentiel — ${topic}`,
      ]);
  }
}

export function generateRecords(daysBack = 365, seed = 20250612): ArchiveRecord[] {
  const rng = mulberry32(seed);
  const records: ArchiveRecord[] = [];
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const start = new Date(today);
  start.setDate(start.getDate() - daysBack);
  start.setHours(0, 0, 0, 0);

  const yearSeq = new Map<number, number>();
  let id = 1;

  for (let d = 0; d <= daysBack; d++) {
    const day = new Date(start);
    day.setDate(start.getDate() + d);
    const dow = day.getDay();
    const weekendFactor = dow === 0 || dow === 6 ? 0.32 : 1;
    const trend = 0.68 + 0.62 * (d / daysBack); // activité en hausse vers aujourd'hui
    const expected = 2.15 * weekendFactor * trend;
    const count = Math.floor(expected) + (rng() < expected - Math.floor(expected) ? 1 : 0);

    for (let i = 0; i < count; i++) {
      const ts = new Date(day);
      ts.setHours(8 + Math.floor(rng() * 11), Math.floor(rng() * 60), Math.floor(rng() * 60), 0);
      const category = weightedPick(rng, Object.entries(CATEGORY_WEIGHTS) as [Category, number][]);
      const status = weightedPick(rng, STATUS_WEIGHTS[category]);
      const year = ts.getFullYear();
      const seq = (yearSeq.get(year) ?? 0) + 1;
      yearSeq.set(year, seq);

      const sizeKB = 28 + Math.pow(rng(), 2.15) * 38500; // 28 Ko … ~38 Mo
      const value =
        category === "Contrats" ? Math.round((2200 + Math.pow(rng(), 1.85) * 176000) / 50) * 50 : 0;

      records.push({
        id: id++,
        ref: `${PREFIX[category]}-${year}-${String(seq).padStart(5, "0")}`,
        title: buildTitle(rng, category),
        category,
        status,
        sizeBytes: Math.round(sizeKB * 1024),
        date: ts,
        value,
        owner: pick(rng, OWNERS),
      });
    }
  }

  return records.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export const DATA_START = (() => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - 365);
  return d;
})();

// ---------------------------------------------------------------------------
// Plages de dates
// ---------------------------------------------------------------------------
export type RangePreset = "30d" | "90d" | "12m" | "all";

export const RANGE_OPTIONS: { key: RangePreset; label: string; days: number | null }[] = [
  { key: "30d", label: "30 j", days: 30 },
  { key: "90d", label: "90 j", days: 90 },
  { key: "12m", label: "12 mois", days: 365 },
  { key: "all", label: "Tout", days: null },
];

export function rangeStart(preset: RangePreset): Date {
  const opt = RANGE_OPTIONS.find((o) => o.key === preset)!;
  const end = new Date();
  if (opt.days === null) return new Date(DATA_START);
  const s = new Date(end);
  s.setDate(s.getDate() - opt.days);
  s.setHours(0, 0, 0, 0);
  return s;
}

// ---------------------------------------------------------------------------
// Formatteurs (fr-FR)
// ---------------------------------------------------------------------------
const nf = new Intl.NumberFormat("fr-FR");
const cf = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const cfCompact = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", notation: "compact", maximumFractionDigits: 1 });
const df = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const dfShort = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const dfAxis = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" });

export const fmtNumber = (n: number) => nf.format(Math.round(n));
export const fmtCurrency = (n: number) => cf.format(n);
export const fmtCurrencyCompact = (n: number) => cfCompact.format(n);
export const fmtDate = (d: Date) => df.format(d);
export const fmtDateShort = (d: Date) => dfShort.format(d);
export const fmtAxis = (d: Date) => dfAxis.format(d);

export function fmtBytes(bytes: number): string {
  const kb = bytes / 1024;
  if (kb < 1024) return `${nf.format(Math.round(kb))} Ko`;
  const mo = kb / 1024;
  if (mo < 1024) return `${mo.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
  const go = mo / 1024;
  return `${go.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} Go`;
}

export function stripAccents(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
