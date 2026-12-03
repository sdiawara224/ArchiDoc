import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { uid } from "./crypto";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type View =
  | "dashboard"
  | "documents"
  | "contracts"
  | "calendar"
  | "alerts"
  | "workflows"
  | "classification"
  | "reports"
  | "audit"
  | "users"
  | "settings";

export type Confidentiality = "Public" | "Interne" | "Confidentiel" | "Secret";
export type Department =
  | "Direction générale"
  | "Finances & comptabilité"
  | "Ressources humaines"
  | "Juridique"
  | "Achats"
  | "Commercial"
  | "Technique & projets"
  | "Administration";

export const DEPARTMENTS: Department[] = [
  "Direction générale",
  "Finances & comptabilité",
  "Ressources humaines",
  "Juridique",
  "Achats",
  "Commercial",
  "Technique & projets",
  "Administration",
];

export type DocumentType =
  | "Contrat"
  | "Avenant"
  | "Facture"
  | "Courrier"
  | "Rapport"
  | "Pièce comptable"
  | "Dossier du personnel"
  | "Plan"
  | "Procédure";

export const DOCUMENT_TYPES: DocumentType[] = [
  "Contrat",
  "Avenant",
  "Facture",
  "Courrier",
  "Rapport",
  "Pièce comptable",
  "Dossier du personnel",
  "Plan",
  "Procédure",
];

export type Lifecycle = "Actif" | "Archive intermédiaire" | "Conservation définitive" | "À détruire";

export interface DocumentVersion {
  id: string;
  version: number;
  date: string;
  author: string;
  size: number;
  hash: string;
  note: string;
  storagePath?: string;
}

export interface ArchiveDocument {
  id: string;
  reference: string;
  title: string;
  type: DocumentType;
  department: Department;
  date: string;
  author: string;
  party: string;
  confidentiality: Confidentiality;
  retention: string;
  lifecycle: Lifecycle;
  size: number;
  format: "PDF/A" | "PDF" | "DOCX" | "XLSX" | "PNG" | "JPG" | "WEBP" | "EML" | "DWG";
  version: number;
  hash: string;
  tags: string[];
  paperLocation?: string;
  contractId?: string;
  ocr?: boolean;
  storagePath?: string;
  legalHold?: boolean;
  versions?: DocumentVersion[];
}

export type ContractStatus =
  | "Brouillon"
  | "En validation"
  | "En attente de signature"
  | "Actif"
  | "À renouveler"
  | "Expiré"
  | "Résilié"
  | "Archivé";

export const CONTRACT_STATUSES: ContractStatus[] = [
  "Brouillon",
  "En validation",
  "En attente de signature",
  "Actif",
  "À renouveler",
  "Expiré",
  "Résilié",
  "Archivé",
];

export type ContractCategory =
  | "Client"
  | "Fournisseur"
  | "Travail"
  | "Bail"
  | "Assurance"
  | "Maintenance"
  | "Partenariat";

export const CONTRACT_CATEGORIES: ContractCategory[] = [
  "Client",
  "Fournisseur",
  "Travail",
  "Bail",
  "Assurance",
  "Maintenance",
  "Partenariat",
];

export type Renewal = "Tacite" | "Expresse" | "Sans reconduction";

export interface Contract {
  id: string;
  reference: string;
  title: string;
  category: ContractCategory;
  party: string;
  department: Department;
  manager: string;
  amount: number;
  currency: "GNF" | "EUR" | "USD";
  paymentTerms: string;
  signedAt: string;
  startsAt: string;
  durationMonths: number;
  endDate: string;
  renewal: Renewal;
  noticeDays: number;
  noticeDeadline: string;
  status: ContractStatus;
  confidentiality: Confidentiality;
  penalties?: string;
  guarantees?: string;
  obligations: { id: string; label: string; dueDate: string; done: boolean }[];
  avenants: number;
  history: { id: string; date: string; label: string; author: string }[];
}

export interface AlertItem {
  id: string;
  contractId: string;
  kind: "Préavis" | "Échéance" | "Validation" | "Obligation";
  dueDate: string;
  message: string;
  priority: "Critique" | "Haute" | "Normale";
  treated: boolean;
  channels: ("Application" | "E-mail" | "SMS")[];
}

export interface AuditEntry {
  id: string;
  date: string;
  user: string;
  role: string;
  action: "Consultation" | "Téléchargement" | "Modification" | "Création" | "Suppression" | "Validation" | "Impression" | "Partage" | "Connexion";
  target: string;
  targetRef: string;
  ip: string;
  result: "Succès" | "Refusé";
}

export interface DocumentShare {
  id: string;
  documentId: string;
  token: string;
  expiresAt: string;
  passwordRequired: boolean;
  allowDownload: boolean;
  revoked: boolean;
  createdAt: string;
  signedUrl?: string;
}

export interface WorkflowRequest {
  id: string;
  reference: string;
  title: string;
  requester: string;
  initials: string;
  color: string;
  department: Department;
  documentId?: string;
  contractId?: string;
  amount: number;
  currentStep: number;
  step: string;
  priority: "Critique" | "Haute" | "Normale";
  due: string;
  status: "En attente" | "Validée" | "Modifications demandées";
  comments: number;
  lastComment?: string;
  decidedAt?: string;
}

export interface WorkflowRule {
  id?: string;
  range: string;
  validators: string;
  steps: string;
  delay: string;
}

export interface ClassificationPlanEntry {
  code: string;
  label: string;
  retention: string;
  children: string[];
}

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: string;
  department: Department | null;
  status: "Actif" | "Désactivé" | "Invité";
  lastSeen: string;
  twoFactor: boolean;
  initials: string;
  color: string;
}

export const ROLE_LABELS: Record<string, string> = {
  admin: "Administrateur système",
  archiviste: "Archiviste",
  juriste: "Juriste / gestionnaire",
  responsable: "Responsable de service",
  collaborateur: "Collaborateur",
  direction: "Direction générale",
  auditeur: "Auditeur / invité",
};

export const CURRENT_USER = {
  name: "Salifou Diawara",
  firstName: "Salifou",
  email: "s.diawara@entreprise.gn",
  role: "Administrateur système",
  initials: "SD",
};

export const TODAY = (() => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
})();

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dateOffset(days: number): string {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function parseDate(value: string): Date {
  return new Date(`${value.slice(0, 10)}T12:00:00`);
}

export function daysUntil(value: string): number {
  const target = parseDate(value).getTime();
  const today = new Date(TODAY);
  today.setHours(12, 0, 0, 0);
  return Math.ceil((target - today.getTime()) / 86_400_000);
}

export function addDays(value: string, days: number): string {
  const d = parseDate(value);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function subtractDays(value: string, days: number): string {
  return addDays(value, -days);
}

export function addMonths(value: string, months: number): string {
  const d = parseDate(value);
  const originalDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12).getDate();
  d.setDate(Math.min(originalDay, lastDay));
  d.setDate(d.getDate() - 1);
  return toISODate(d);
}

const nf = new Intl.NumberFormat("fr-FR");
const df = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const dfLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const dfDayMonth = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

export const fmtNumber = (n: number) => nf.format(Math.round(n));
export const fmtDate = (value: string | Date) => df.format(typeof value === "string" ? parseDate(value) : value);
export const fmtDateLong = (value: string | Date) => dfLong.format(typeof value === "string" ? parseDate(value) : value);
export const fmtDayMonth = (value: string | Date) => dfDayMonth.format(typeof value === "string" ? parseDate(value) : value);

export function fmtMoney(amount: number, currency: "GNF" | "EUR" | "USD" = "GNF", compact = false): string {
  if (compact && amount >= 1_000_000) {
    const value = amount / 1_000_000;
    return `${value.toLocaleString("fr-FR", { maximumFractionDigits: value >= 100 ? 0 : 1 })} M ${currency}`;
  }
  return `${nf.format(amount)} ${currency}`;
}

export function fmtBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

export function deadlineLabel(value: string): string {
  const days = daysUntil(value);
  if (days === 0) return "Aujourd’hui";
  if (days === 1) return "Demain";
  if (days === -1) return "Hier";
  if (days > 1) return `J-${days}`;
  return `${Math.abs(days)} j de retard`;
}

export function deadlineTone(value: string): "danger" | "warning" | "normal" | "muted" {
  const days = daysUntil(value);
  if (days < 0) return "danger";
  if (days <= 7) return "danger";
  if (days <= 30) return "warning";
  if (days <= 90) return "normal";
  return "muted";
}

export interface ContractMilestone {
  date: string;
  kind: "Préavis" | "Fin de contrat";
  days: number;
}

/** Prochaine date clé d'un contrat : premier jalon futur, sinon le plus récent. */
export function nextContractMilestone(contract: Pick<Contract, "noticeDeadline" | "endDate">): ContractMilestone {
  const milestones: ContractMilestone[] = [
    { date: contract.noticeDeadline, kind: "Préavis", days: daysUntil(contract.noticeDeadline) },
    { date: contract.endDate, kind: "Fin de contrat", days: daysUntil(contract.endDate) },
  ];
  const upcoming = milestones
    .filter((milestone) => milestone.days >= 0)
    .sort((a, b) => a.days - b.days);
  if (upcoming.length > 0) return upcoming[0];
  return milestones.sort((a, b) => b.days - a.days)[0];
}

export const AUTO_ALERT_PREFIX = "Rappel automatique";

export function isAutomaticAlert(alert: Pick<AlertItem, "message">): boolean {
  return alert.message.startsWith(AUTO_ALERT_PREFIX);
}

/**
 * Génère les rappels locaux d'un contrat aux jalons configurés
 * (J-90, J-60, J-30 et J-7 par défaut) de la date limite de préavis.
 * Les jalons déjà passés ne sont pas recréés ; si tous sont passés, une alerte
 * sur la prochaine date clé est proposée.
 */
export function buildAutomaticAlerts(
  contract: Contract,
  options: { delays?: number[]; channels?: AlertItem["channels"] } = {}
): AlertItem[] {
  const delays = options.delays?.length ? options.delays : [90, 60, 30, 7];
  const channels = options.channels ?? ["Application", "E-mail"];
  const reminders = delays
    .map((days) => ({ days, date: subtractDays(contract.noticeDeadline, days) }))
    .filter((reminder) => daysUntil(reminder.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const milestones = reminders.length > 0
    ? reminders.map((reminder) => ({
        date: reminder.date,
        kind: "Préavis" as const,
        message: `${AUTO_ALERT_PREFIX} J-${reminder.days} — date limite de préavis de ${contract.title}.`,
      }))
    : (() => {
        const next = nextContractMilestone(contract);
        return [{
          date: next.date,
          kind: next.kind === "Préavis" ? "Préavis" as const : "Échéance" as const,
          message: `${AUTO_ALERT_PREFIX} — ${next.kind === "Préavis" ? "date limite de préavis" : "fin de contrat"} de ${contract.title}.`,
        }];
      })();

  return milestones.map((milestone) => {
    const remaining = daysUntil(milestone.date);
    return {
      id: uid(),
      contractId: contract.id,
      kind: milestone.kind,
      dueDate: milestone.date,
      message: milestone.message,
      priority: remaining <= 7 ? "Critique" : remaining <= 30 ? "Haute" : "Normale",
      treated: false,
      channels: [...channels],
    };
  });
}

const year = TODAY.getFullYear();

export const INITIAL_CONTRACTS: Contract[] = [
  {
    id: "ctr-001",
    reference: `JUR-CTR-${year}-0042`,
    title: "Contrat cadre de maintenance informatique",
    category: "Maintenance",
    party: "Sahara Maintenance Guinée",
    department: "Technique & projets",
    manager: "Mamadou Diallo",
    amount: 480_000_000,
    currency: "GNF",
    paymentTerms: "Mensuel, à 30 jours",
    signedAt: dateOffset(-280),
    startsAt: dateOffset(-270),
    durationMonths: 12,
    endDate: dateOffset(45),
    renewal: "Tacite",
    noticeDays: 60,
    noticeDeadline: dateOffset(-15),
    status: "À renouveler",
    confidentiality: "Confidentiel",
    penalties: "1/1000 du montant mensuel par jour de retard",
    guarantees: "Garantie de bon fonctionnement : 30 jours",
    obligations: [
      { id: "ob-1", label: "Rapport d’intervention mensuel", dueDate: dateOffset(4), done: false },
      { id: "ob-2", label: "Comité de service T4", dueDate: dateOffset(-2), done: true },
    ],
    avenants: 1,
    history: [
      { id: "h-1", date: dateOffset(-15), label: "Alerte de préavis J-60 déclenchée", author: "Système" },
      { id: "h-2", date: dateOffset(-83), label: "Avenant n°1 signé et versé", author: "Mariama Condé" },
      { id: "h-3", date: dateOffset(-280), label: "Contrat signé par les deux parties", author: "Salifou Diawara" },
    ],
  },
  {
    id: "ctr-002",
    reference: `JUR-CTR-${year}-0038`,
    title: "Bail des locaux administratifs — Kaloum",
    category: "Bail",
    party: "Conakry Immobilier",
    department: "Administration",
    manager: "Fatoumata Bah",
    amount: 1_200_000_000,
    currency: "GNF",
    paymentTerms: "Trimestriel d’avance",
    signedAt: dateOffset(-700),
    startsAt: dateOffset(-690),
    durationMonths: 36,
    endDate: dateOffset(89),
    renewal: "Expresse",
    noticeDays: 90,
    noticeDeadline: dateOffset(-1),
    status: "À renouveler",
    confidentiality: "Confidentiel",
    penalties: "Indemnité de résiliation : 3 mois de loyer",
    guarantees: "Dépôt de garantie : 6 mois",
    obligations: [
      { id: "ob-3", label: "Négocier le renouvellement du bail", dueDate: dateOffset(6), done: false },
      { id: "ob-4", label: "Paiement du loyer T1", dueDate: dateOffset(28), done: false },
    ],
    avenants: 2,
    history: [
      { id: "h-4", date: dateOffset(-1), label: "Date limite de préavis atteinte", author: "Système" },
      { id: "h-5", date: dateOffset(-410), label: "Avenant n°2 — révision du loyer", author: "Fatoumata Bah" },
    ],
  },
  {
    id: "ctr-003",
    reference: `JUR-CTR-${year}-0051`,
    title: "Prestation de conseil juridique",
    category: "Fournisseur",
    party: "Cabinet Sylla & Associés",
    department: "Juridique",
    manager: "Mariama Condé",
    amount: 180_000_000,
    currency: "GNF",
    paymentTerms: "Forfait, 40 % à la commande",
    signedAt: dateOffset(-140),
    startsAt: dateOffset(-135),
    durationMonths: 12,
    endDate: dateOffset(120),
    renewal: "Sans reconduction",
    noticeDays: 30,
    noticeDeadline: dateOffset(90),
    status: "Actif",
    confidentiality: "Secret",
    obligations: [
      { id: "ob-5", label: "Livrable — cartographie des risques", dueDate: dateOffset(12), done: false },
    ],
    avenants: 0,
    history: [
      { id: "h-6", date: dateOffset(-135), label: "Contrat activé", author: "Mariama Condé" },
    ],
  },
  {
    id: "ctr-004",
    reference: `JUR-CTR-${year}-0027`,
    title: "Police d’assurance multirisque",
    category: "Assurance",
    party: "NSIA Assurances Guinée",
    department: "Finances & comptabilité",
    manager: "Ibrahima Sow",
    amount: 320_000_000,
    currency: "GNF",
    paymentTerms: "Annuel d’avance",
    signedAt: dateOffset(-340),
    startsAt: dateOffset(-334),
    durationMonths: 12,
    endDate: dateOffset(29),
    renewal: "Tacite",
    noticeDays: 60,
    noticeDeadline: dateOffset(-31),
    status: "À renouveler",
    confidentiality: "Confidentiel",
    penalties: "Suspension des garanties après mise en demeure",
    guarantees: "Locaux, matériels, pertes d’exploitation",
    obligations: [
      { id: "ob-6", label: "Transmettre l’inventaire actualisé", dueDate: dateOffset(3), done: false },
    ],
    avenants: 0,
    history: [
      { id: "h-7", date: dateOffset(-31), label: "Alerte de préavis non traitée — escalade", author: "Système" },
    ],
  },
  {
    id: "ctr-005",
    reference: `JUR-CTR-${year}-0063`,
    title: "Connectivité fibre optique du siège",
    category: "Fournisseur",
    party: "Orange Guinée",
    department: "Technique & projets",
    manager: "Mamadou Diallo",
    amount: 72_000_000,
    currency: "GNF",
    paymentTerms: "Mensuel, à 15 jours",
    signedAt: dateOffset(-90),
    startsAt: dateOffset(-85),
    durationMonths: 24,
    endDate: dateOffset(214),
    renewal: "Tacite",
    noticeDays: 90,
    noticeDeadline: dateOffset(124),
    status: "Actif",
    confidentiality: "Interne",
    obligations: [
      { id: "ob-7", label: "Test de continuité de liaison", dueDate: dateOffset(20), done: false },
    ],
    avenants: 0,
    history: [
      { id: "h-8", date: dateOffset(-85), label: "Contrat activé", author: "Mamadou Diallo" },
    ],
  },
  {
    id: "ctr-006",
    reference: `JUR-CTR-${year}-0019`,
    title: "Contrat de travail — Aissatou Barry",
    category: "Travail",
    party: "Aissatou Barry",
    department: "Ressources humaines",
    manager: "Kadiatou Touré",
    amount: 156_000_000,
    currency: "GNF",
    paymentTerms: "Mensuel",
    signedAt: dateOffset(-350),
    startsAt: dateOffset(-345),
    durationMonths: 12,
    endDate: dateOffset(13),
    renewal: "Expresse",
    noticeDays: 15,
    noticeDeadline: dateOffset(-2),
    status: "À renouveler",
    confidentiality: "Secret",
    obligations: [
      { id: "ob-8", label: "Entretien de fin de période d’essai", dueDate: dateOffset(2), done: false },
    ],
    avenants: 0,
    history: [
      { id: "h-9", date: dateOffset(-2), label: "Alerte de préavis J-15", author: "Système" },
    ],
  },
  {
    id: "ctr-007",
    reference: `JUR-CTR-${year}-0057`,
    title: "Partenariat de formation professionnelle",
    category: "Partenariat",
    party: "Institut Supérieur de Guinée",
    department: "Ressources humaines",
    manager: "Kadiatou Touré",
    amount: 95_000_000,
    currency: "GNF",
    paymentTerms: "Deux versements semestriels",
    signedAt: dateOffset(-75),
    startsAt: dateOffset(-70),
    durationMonths: 10,
    endDate: dateOffset(150),
    renewal: "Sans reconduction",
    noticeDays: 60,
    noticeDeadline: dateOffset(90),
    status: "Actif",
    confidentiality: "Interne",
    obligations: [
      { id: "ob-9", label: "Conventionner la session de janvier", dueDate: dateOffset(30), done: false },
    ],
    avenants: 0,
    history: [
      { id: "h-10", date: dateOffset(-70), label: "Partenariat activé", author: "Kadiatou Touré" },
    ],
  },
  {
    id: "ctr-008",
    reference: `JUR-CTR-${year}-0046`,
    title: "Nettoyage et entretien des locaux",
    category: "Fournisseur",
    party: "Guinée Services Propreté",
    department: "Administration",
    manager: "Fatoumata Bah",
    amount: 210_000_000,
    currency: "GNF",
    paymentTerms: "Mensuel, à 30 jours",
    signedAt: dateOffset(-320),
    startsAt: dateOffset(-315),
    durationMonths: 12,
    endDate: dateOffset(60),
    renewal: "Tacite",
    noticeDays: 30,
    noticeDeadline: dateOffset(30),
    status: "Actif",
    confidentiality: "Interne",
    obligations: [
      { id: "ob-10", label: "Contrôle qualité trimestriel", dueDate: dateOffset(8), done: false },
    ],
    avenants: 1,
    history: [
      { id: "h-11", date: dateOffset(-315), label: "Contrat activé", author: "Fatoumata Bah" },
    ],
  },
  {
    id: "ctr-009",
    reference: `JUR-CTR-${year - 1}-0118`,
    title: "Location de véhicules de service",
    category: "Fournisseur",
    party: "Atlantic Fleet Solutions",
    department: "Administration",
    manager: "Fatoumata Bah",
    amount: 360_000_000,
    currency: "GNF",
    paymentTerms: "Mensuel d’avance",
    signedAt: dateOffset(-370),
    startsAt: dateOffset(-365),
    durationMonths: 12,
    endDate: dateOffset(18),
    renewal: "Tacite",
    noticeDays: 30,
    noticeDeadline: dateOffset(-12),
    status: "À renouveler",
    confidentiality: "Interne",
    penalties: "Immobilisation facturée au tarif journalier",
    obligations: [
      { id: "ob-11", label: "Décision de renouvellement du parc", dueDate: dateOffset(1), done: false },
    ],
    avenants: 0,
    history: [
      { id: "h-12", date: dateOffset(-12), label: "Préavis dépassé — escalade au responsable", author: "Système" },
    ],
  },
  {
    id: "ctr-010",
    reference: `JUR-CTR-${year}-0071`,
    title: "Mission d’audit et de contrôle interne",
    category: "Fournisseur",
    party: "Cabinet Fouta Audit",
    department: "Direction générale",
    manager: "Salifou Diawara",
    amount: 145_000_000,
    currency: "GNF",
    paymentTerms: "40 % / 60 % sur livrables",
    signedAt: "",
    startsAt: dateOffset(20),
    durationMonths: 6,
    endDate: dateOffset(200),
    renewal: "Sans reconduction",
    noticeDays: 30,
    noticeDeadline: dateOffset(170),
    status: "En validation",
    confidentiality: "Confidentiel",
    obligations: [],
    avenants: 0,
    history: [
      { id: "h-13", date: dateOffset(-1), label: "Circuit de validation soumis à la direction", author: "Mariama Condé" },
    ],
  },
  {
    id: "ctr-011",
    reference: `JUR-CTR-${year}-0074`,
    title: "Contrat de sous-traitance — projet Nimba",
    category: "Client",
    party: "Nimba Ressources SA",
    department: "Commercial",
    manager: "Alpha Condé",
    amount: 2_400_000_000,
    currency: "GNF",
    paymentTerms: "Jalons mensuels, 45 jours",
    signedAt: "",
    startsAt: dateOffset(35),
    durationMonths: 18,
    endDate: dateOffset(570),
    renewal: "Expresse",
    noticeDays: 90,
    noticeDeadline: dateOffset(480),
    status: "En attente de signature",
    confidentiality: "Secret",
    penalties: "Pénalités plafonnées à 10 % du marché",
    guarantees: "Retenue de garantie : 5 %",
    obligations: [],
    avenants: 0,
    history: [
      { id: "h-14", date: dateOffset(0), label: "Version finale envoyée en signature", author: "Alpha Condé" },
    ],
  },
];

export const INITIAL_DOCUMENTS: ArchiveDocument[] = [
  {
    id: "doc-001",
    reference: `JUR-CTR-${year}-0042`,
    title: "Contrat cadre de maintenance informatique — signé.pdf",
    type: "Contrat",
    department: "Juridique",
    date: dateOffset(-280),
    author: "Mariama Condé",
    party: "Sahara Maintenance Guinée",
    confidentiality: "Confidentiel",
    retention: "10 ans après la fin du contrat",
    lifecycle: "Actif",
    size: 2_480_000,
    format: "PDF/A",
    version: 3,
    hash: "8f4c2a9d71e0b36c5f82a94d0e6b17c39d42f6a81c05e7b93d82f14a6c90b25e7",
    tags: ["maintenance", "informatique", "signé"],
    paperLocation: "Boîte J-2026-14 · Rayon B · Salle 02",
    contractId: "ctr-001",
    ocr: true,
  },
  {
    id: "doc-002",
    reference: `JUR-AVN-${year}-0017`,
    title: "Avenant n°1 — extension du périmètre de maintenance",
    type: "Avenant",
    department: "Juridique",
    date: dateOffset(-83),
    author: "Mariama Condé",
    party: "Sahara Maintenance Guinée",
    confidentiality: "Confidentiel",
    retention: "10 ans après la fin du contrat",
    lifecycle: "Actif",
    size: 940_000,
    format: "PDF/A",
    version: 1,
    hash: "41a8c0d3e92b77615f09c4e8b3a1256f7d8902ca6e5f3b19a074c2d8e6f913ab5",
    tags: ["avenant", "maintenance"],
    contractId: "ctr-001",
    ocr: true,
  },
  {
    id: "doc-003",
    reference: `FIN-FAC-${year}-01842`,
    title: "Facture F-2026-1187 — fourniture de licences",
    type: "Facture",
    department: "Finances & comptabilité",
    date: dateOffset(-2),
    author: "Import automatique",
    party: "Fouta Digital SARL",
    confidentiality: "Interne",
    retention: "10 ans",
    lifecycle: "Actif",
    size: 420_000,
    format: "PDF/A",
    version: 1,
    hash: "bd71e4c6a930f852d741a90c6f32d8e450c91a7b2d4e638f90a1b5c7d3e826f40",
    tags: ["facture", "licences", "OCR"],
    ocr: true,
  },
  {
    id: "doc-004",
    reference: `RH-PER-${year}-0096`,
    title: "Dossier du personnel — Aissatou Barry",
    type: "Dossier du personnel",
    department: "Ressources humaines",
    date: dateOffset(-345),
    author: "Kadiatou Touré",
    party: "Aissatou Barry",
    confidentiality: "Secret",
    retention: "Durée à valider par le juriste",
    lifecycle: "Actif",
    size: 8_240_000,
    format: "PDF/A",
    version: 4,
    hash: "d91a0c7e4b35f8269a1c4d7e0b85f236a9c14d70e8b35a29f64c0d71e9b82a536",
    tags: ["personnel", "contrat de travail", "confidentiel"],
    paperLocation: "Boîte RH-08 · Armoire forte · Salle 01",
    contractId: "ctr-006",
    ocr: true,
  },
  {
    id: "doc-005",
    reference: `FIN-RAP-${year}-0031`,
    title: "Rapport d’audit interne — exercice 2025",
    type: "Rapport",
    department: "Finances & comptabilité",
    date: dateOffset(-18),
    author: "Cabinet Fouta Audit",
    party: "Cabinet Fouta Audit",
    confidentiality: "Confidentiel",
    retention: "10 ans",
    lifecycle: "Archive intermédiaire",
    size: 5_700_000,
    format: "PDF/A",
    version: 2,
    hash: "7a20e91c5d84b63f0a71c9d42e85b037f6a92c81d4e07b53a96f1c82d40b7e953",
    tags: ["audit", "exercice 2025", "rapport"],
    ocr: true,
  },
  {
    id: "doc-006",
    reference: `ADM-COU-${year}-0227`,
    title: "Courrier — mise en demeure fournisseur",
    type: "Courrier",
    department: "Administration",
    date: dateOffset(-5),
    author: "Fatoumata Bah",
    party: "Atlantic Fleet Solutions",
    confidentiality: "Confidentiel",
    retention: "10 ans",
    lifecycle: "Actif",
    size: 780_000,
    format: "PDF",
    version: 1,
    hash: "05c8a4e127b93d60f84a2c71e95b0d38a6f247c91e0b5d83a74f96c20e81b3d75",
    tags: ["courrier", "recommandé", "litige"],
    paperLocation: "Boîte A-2026-03 · Rayon C · Salle 02",
    ocr: true,
  },
  {
    id: "doc-007",
    reference: `TEC-PLA-${year}-0048`,
    title: "Plan d’aménagement — étage direction",
    type: "Plan",
    department: "Technique & projets",
    date: dateOffset(-42),
    author: "Bureau Études Conakry",
    party: "Bureau Études Conakry",
    confidentiality: "Interne",
    retention: "Conservation définitive",
    lifecycle: "Conservation définitive",
    size: 12_600_000,
    format: "DWG",
    version: 5,
    hash: "e37b91a05c82d46f19a07c35e84b29d60f17a3c85e2b094d76a1c38f50d92e74b",
    tags: ["plan", "siège", "aménagement"],
    ocr: false,
  },
  {
    id: "doc-008",
    reference: `JUR-PRO-${year}-0012`,
    title: "Procédure de gestion des durées de conservation",
    type: "Procédure",
    department: "Juridique",
    date: dateOffset(-11),
    author: "Salifou Diawara",
    party: "Interne",
    confidentiality: "Public",
    retention: "Conservation définitive",
    lifecycle: "Actif",
    size: 1_150_000,
    format: "PDF/A",
    version: 2,
    hash: "9f1c6e0a72b84d35c91a0e67d52b84f30a9c7e16d4b8253a0f71c96e28d40b5a3",
    tags: ["procédure", "archivage", "durées"],
    ocr: true,
  },
  {
    id: "doc-009",
    reference: `ACH-CTR-${year}-0023`,
    title: "Contrat d’approvisionnement — consommables",
    type: "Contrat",
    department: "Achats",
    date: dateOffset(-120),
    author: "Alpha Condé",
    party: "Kankan Fournitures",
    confidentiality: "Interne",
    retention: "10 ans après la fin du contrat",
    lifecycle: "Archive intermédiaire",
    size: 3_200_000,
    format: "PDF/A",
    version: 1,
    hash: "16d4a8f07c3e95b26a0d47c1e83b95f20a7c4d96e1b8350a92f76c4d18b03e957",
    tags: ["achats", "approvisionnement"],
    paperLocation: "Boîte ACH-06 · Rayon A · Salle 02",
    ocr: true,
  },
  {
    id: "doc-010",
    reference: `COM-CTR-${year}-0034`,
    title: "Proposition commerciale — accompagnement SI",
    type: "Contrat",
    department: "Commercial",
    date: dateOffset(-7),
    author: "Alpha Condé",
    party: "Nimba Ressources SA",
    confidentiality: "Confidentiel",
    retention: "5 ans après la fin du contrat",
    lifecycle: "Actif",
    size: 1_890_000,
    format: "PDF",
    version: 2,
    hash: "c40e8a17d93b65f2a71c0e84d96b35f27a0c91e64d7b8253a0f96c1d47e82b503",
    tags: ["commercial", "proposition", "projet Nimba"],
    contractId: "ctr-011",
    ocr: true,
  },
  {
    id: "doc-011",
    reference: `FIN-PCE-${year}-0411`,
    title: "Pièces justificatives — novembre 2026",
    type: "Pièce comptable",
    department: "Finances & comptabilité",
    date: dateOffset(-1),
    author: "Import automatique",
    party: "Divers",
    confidentiality: "Interne",
    retention: "10 ans",
    lifecycle: "Actif",
    size: 18_400_000,
    format: "PDF/A",
    version: 1,
    hash: "5b82f1c0a74d93e68b15c0a94d72e836f10a9c7d5e2b8463a0f91c7d52e84b063",
    tags: ["comptabilité", "justificatifs", "lot"],
    ocr: true,
  },
  {
    id: "doc-012",
    reference: `DIR-RAP-${year}-0008`,
    title: "Tableau de bord consolidé — direction générale",
    type: "Rapport",
    department: "Direction générale",
    date: dateOffset(-3),
    author: "Salifou Diawara",
    party: "Interne",
    confidentiality: "Confidentiel",
    retention: "5 ans",
    lifecycle: "Actif",
    size: 2_100_000,
    format: "XLSX",
    version: 1,
    hash: "a90c4e17b82d65f30a1c94e7d52b8360f71a9c4e8d0b5273a6f91c84d70e2b953",
    tags: ["direction", "reporting", "KPI"],
    ocr: false,
  },
];

export const INITIAL_ALERTS: AlertItem[] = [
  {
    id: "alt-001",
    contractId: "ctr-002",
    kind: "Préavis",
    dueDate: dateOffset(-1),
    message: "Le préavis du bail des locaux de Kaloum est arrivé à échéance hier.",
    priority: "Critique",
    treated: false,
    channels: ["Application", "E-mail"],
  },
  {
    id: "alt-002",
    contractId: "ctr-001",
    kind: "Préavis",
    dueDate: dateOffset(-15),
    message: "Le préavis de maintenance informatique n’a pas été traité.",
    priority: "Critique",
    treated: false,
    channels: ["Application", "E-mail", "SMS"],
  },
  {
    id: "alt-003",
    contractId: "ctr-009",
    kind: "Échéance",
    dueDate: dateOffset(18),
    message: "La location de véhicules expire dans 18 jours — décision attendue.",
    priority: "Haute",
    treated: false,
    channels: ["Application", "E-mail"],
  },
  {
    id: "alt-004",
    contractId: "ctr-004",
    kind: "Préavis",
    dueDate: dateOffset(-31),
    message: "Préavis de l’assurance multirisque dépassé. Escalade au directeur financier.",
    priority: "Critique",
    treated: false,
    channels: ["Application", "E-mail"],
  },
  {
    id: "alt-005",
    contractId: "ctr-006",
    kind: "Échéance",
    dueDate: dateOffset(13),
    message: "Le contrat de travail d’Aissatou Barry arrive à échéance.",
    priority: "Haute",
    treated: false,
    channels: ["Application", "E-mail"],
  },
  {
    id: "alt-006",
    contractId: "ctr-008",
    kind: "Préavis",
    dueDate: dateOffset(30),
    message: "Préavis du contrat de nettoyage dans 30 jours.",
    priority: "Normale",
    treated: false,
    channels: ["Application"],
  },
  {
    id: "alt-007",
    contractId: "ctr-003",
    kind: "Obligation",
    dueDate: dateOffset(12),
    message: "Livrable attendu : cartographie des risques juridiques.",
    priority: "Normale",
    treated: true,
    channels: ["Application"],
  },
];

export const INITIAL_AUDIT: AuditEntry[] = [
  { id: "log-001", date: new Date(TODAY.getTime() - 8 * 60_000).toISOString(), user: "Mariama Condé", role: "Juriste", action: "Consultation", target: "Contrat cadre de maintenance informatique", targetRef: `JUR-CTR-${year}-0042`, ip: "197.149.22.18", result: "Succès" },
  { id: "log-002", date: new Date(TODAY.getTime() - 24 * 60_000).toISOString(), user: "Ibrahima Sow", role: "Responsable de service", action: "Téléchargement", target: "Rapport d’audit interne — exercice 2025", targetRef: `FIN-RAP-${year}-0031`, ip: "197.149.22.24", result: "Succès" },
  { id: "log-003", date: new Date(TODAY.getTime() - 52 * 60_000).toISOString(), user: "Invité Externe", role: "Auditeur", action: "Consultation", target: "Dossier du personnel — Aissatou Barry", targetRef: `RH-PER-${year}-0096`, ip: "41.223.118.7", result: "Refusé" },
  { id: "log-004", date: new Date(TODAY.getTime() - 2 * 3_600_000).toISOString(), user: "Kadiatou Touré", role: "Responsable RH", action: "Modification", target: "Dossier du personnel — Aissatou Barry", targetRef: `RH-PER-${year}-0096`, ip: "197.149.22.31", result: "Succès" },
  { id: "log-005", date: new Date(TODAY.getTime() - 4 * 3_600_000).toISOString(), user: "Alpha Condé", role: "Collaborateur", action: "Création", target: "Proposition commerciale — accompagnement SI", targetRef: `COM-CTR-${year}-0034`, ip: "197.149.22.40", result: "Succès" },
  { id: "log-006", date: new Date(TODAY.getTime() - 26 * 3_600_000).toISOString(), user: "Salifou Diawara", role: "Administrateur", action: "Validation", target: "Procédure de gestion des durées de conservation", targetRef: `JUR-PRO-${year}-0012`, ip: "197.149.22.10", result: "Succès" },
  { id: "log-007", date: new Date(TODAY.getTime() - 30 * 3_600_000).toISOString(), user: "Fatoumata Bah", role: "Responsable de service", action: "Impression", target: "Courrier — mise en demeure fournisseur", targetRef: `ADM-COU-${year}-0227`, ip: "197.149.22.18", result: "Succès" },
  { id: "log-008", date: new Date(TODAY.getTime() - 49 * 3_600_000).toISOString(), user: "Mariama Condé", role: "Juriste", action: "Partage", target: "Contrat de sous-traitance — projet Nimba", targetRef: `JUR-CTR-${year}-0074`, ip: "197.149.22.18", result: "Succès" },
];

export const INITIAL_USERS: AppUser[] = [
  { id: "usr-001", name: "Salifou Diawara", email: "s.diawara@entreprise.gn", role: "Administrateur système", department: "Direction générale", status: "Actif", lastSeen: "À l’instant", twoFactor: true, initials: "SD", color: "from-brand-400 to-brand-500" },
  { id: "usr-002", name: "Mariama Condé", email: "m.conde@entreprise.gn", role: "Juriste / gestionnaire", department: "Juridique", status: "Actif", lastSeen: "Il y a 8 min", twoFactor: true, initials: "MC", color: "from-rose-500 to-pink-600" },
  { id: "usr-003", name: "Ibrahima Sow", email: "i.sow@entreprise.gn", role: "Responsable de service", department: "Finances & comptabilité", status: "Actif", lastSeen: "Il y a 24 min", twoFactor: true, initials: "IS", color: "from-emerald-500 to-teal-600" },
  { id: "usr-004", name: "Kadiatou Touré", email: "k.toure@entreprise.gn", role: "Responsable de service", department: "Ressources humaines", status: "Actif", lastSeen: "Il y a 2 h", twoFactor: true, initials: "KT", color: "from-amber-500 to-orange-600" },
  { id: "usr-005", name: "Fatoumata Bah", email: "f.bah@entreprise.gn", role: "Archiviste", department: "Administration", status: "Actif", lastSeen: "Il y a 3 h", twoFactor: true, initials: "FB", color: "from-sky-500 to-cyan-600" },
  { id: "usr-006", name: "Alpha Condé", email: "a.conde@entreprise.gn", role: "Collaborateur", department: "Commercial", status: "Actif", lastSeen: "Hier", twoFactor: false, initials: "AC", color: "from-fuchsia-500 to-purple-600" },
  { id: "usr-007", name: "Mamadou Diallo", email: "m.diallo@entreprise.gn", role: "Collaborateur", department: "Technique & projets", status: "Actif", lastSeen: "Il y a 2 j", twoFactor: true, initials: "MD", color: "from-blue-500 to-indigo-600" },
  { id: "usr-008", name: "Invité Externe", email: "audit@cabinet-externe.gn", role: "Auditeur / invité", department: "Direction générale", status: "Invité", lastSeen: "Il y a 5 j", twoFactor: true, initials: "IE", color: "from-slate-500 to-slate-700" },
];

export const MONTHLY_ACTIVITY = [
  { month: "Jan", ajoutes: 680, archives: 420 },
  { month: "Fév", ajoutes: 740, archives: 490 },
  { month: "Mars", ajoutes: 810, archives: 560 },
  { month: "Avr", ajoutes: 770, archives: 610 },
  { month: "Mai", ajoutes: 920, archives: 670 },
  { month: "Juin", ajoutes: 880, archives: 710 },
  { month: "Juil", ajoutes: 1040, archives: 760 },
  { month: "Août", ajoutes: 970, archives: 830 },
  { month: "Sept", ajoutes: 1120, archives: 890 },
  { month: "Oct", ajoutes: 1210, archives: 960 },
  { month: "Nov", ajoutes: 1340, archives: 1080 },
  { month: "Déc", ajoutes: 420, archives: 310 },
];

export const CLASSIFICATION_PLAN = [
  { code: "DIR", label: "Direction générale", children: ["Gouvernance", "Stratégie", "Procès-verbaux", "Rapports consolidés"] },
  { code: "FIN", label: "Finances & comptabilité", children: ["Factures", "Pièces justificatives", "Rapports d’audit", "Documents fiscaux"] },
  { code: "RH", label: "Ressources humaines", children: ["Dossiers du personnel", "Contrats de travail", "Formation", "Documents sociaux"] },
  { code: "JUR", label: "Juridique", children: ["Contrats", "Avenants", "Contentieux", "Textes & procédures"] },
  { code: "ACH", label: "Achats", children: ["Fournisseurs", "Appels d’offres", "Bons de commande", "Réceptions"] },
  { code: "COM", label: "Commercial", children: ["Clients", "Propositions", "Conventions", "Partenariats"] },
  { code: "TEC", label: "Technique & projets", children: ["Plans", "Projets", "Maintenance", "Recettes"] },
  { code: "ADM", label: "Administration", children: ["Courriers", "Baux", "Assurances", "Moyens généraux"] },
];

export const ROLE_PERMISSIONS = [
  { permission: "Voir les documents", admin: false, archiviste: true, juriste: true, responsable: true, collaborateur: true, direction: true, auditeur: true },
  { permission: "Ajouter / verser", admin: false, archiviste: true, juriste: true, responsable: true, collaborateur: true, direction: false, auditeur: false },
  { permission: "Modifier les métadonnées", admin: false, archiviste: true, juriste: true, responsable: true, collaborateur: false, direction: false, auditeur: false },
  { permission: "Télécharger", admin: false, archiviste: true, juriste: true, responsable: true, collaborateur: true, direction: true, auditeur: false },
  { permission: "Partager", admin: false, archiviste: true, juriste: true, responsable: true, collaborateur: false, direction: true, auditeur: false },
  { permission: "Valider / détruire", admin: false, archiviste: true, juriste: false, responsable: true, collaborateur: false, direction: false, auditeur: false },
  { permission: "Administrer les comptes", admin: true, archiviste: false, juriste: false, responsable: false, collaborateur: false, direction: false, auditeur: false },
];

export function contractStatusTone(status: ContractStatus): "green" | "amber" | "red" | "blue" | "violet" | "slate" {
  switch (status) {
    case "Actif": return "green";
    case "À renouveler": return "amber";
    case "Expiré":
    case "Résilié": return "red";
    case "En validation": return "blue";
    case "En attente de signature": return "violet";
    default: return "slate";
  }
}

export function confidentialityTone(level: Confidentiality): "green" | "blue" | "amber" | "red" {
  switch (level) {
    case "Public": return "green";
    case "Interne": return "blue";
    case "Confidentiel": return "amber";
    case "Secret": return "red";
  }
}

export function documentTypeIcon(type: DocumentType): "contract" | "invoice" | "mail" | "report" | "plan" | "procedure" | "file" {
  if (type === "Contrat" || type === "Avenant" || type === "Dossier du personnel") return "contract";
  if (type === "Facture" || type === "Pièce comptable") return "invoice";
  if (type === "Courrier") return "mail";
  if (type === "Rapport") return "report";
  if (type === "Plan") return "plan";
  if (type === "Procédure") return "procedure";
  return "file";
}
