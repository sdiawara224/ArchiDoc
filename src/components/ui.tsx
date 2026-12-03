import {
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  File,
  FileSpreadsheet,
  FileText,
  FileType2,
  Image,
  Info,
  Mail,
  Map,
  ScrollText,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/archidoc";
import type {
  ArchiveDocument,
  Confidentiality,
  ContractStatus,
  DocumentType,
} from "@/lib/archidoc";
import {
  confidentialityTone,
  contractStatusTone,
  documentTypeIcon,
} from "@/lib/archidoc";

export type ToastKind = "success" | "error" | "info" | "warning";
export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  kind: ToastKind;
}

export function Button({
  children,
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "subtle";
  size?: "sm" | "md" | "lg" | "icon";
}) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
        size === "sm" && "h-8 px-3 text-xs",
        size === "md" && "h-10 px-4 text-[13px]",
        size === "lg" && "h-11 px-5 text-sm",
        size === "icon" && "h-9 w-9",
        variant === "primary" &&
          "bg-gradient-to-r from-brand-400 to-brand-500 text-black shadow-lg shadow-brand-600/20 hover:brightness-110 hover:shadow-brand-600/30",
        variant === "secondary" &&
          "border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800",
        variant === "ghost" &&
          "text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100",
        variant === "subtle" &&
          "bg-brand-50 text-brand-800 hover:bg-brand-100 dark:bg-brand-400/10 dark:text-brand-300 dark:hover:bg-brand-400/20",
        variant === "danger" &&
          "bg-rose-600 text-white shadow-lg shadow-rose-600/20 hover:bg-rose-700",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

const badgeTones = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300",
  amber: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300",
  red: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300",
  blue: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-300",
  violet: "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-500/20 dark:bg-brand-400/10 dark:text-brand-300",
  slate: "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600/40 dark:bg-slate-400/10 dark:text-slate-300",
  indigo: "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-500/20 dark:bg-brand-400/10 dark:text-brand-300",
};

export function Badge({
  children,
  tone = "slate",
  className,
  dot = false,
}: {
  children: ReactNode;
  tone?: keyof typeof badgeTones;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none",
        badgeTones[tone],
        className
      )}
    >
      {dot && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />}
      <span className="truncate">{children}</span>
    </span>
  );
}

export function ContractStatusBadge({ status }: { status: ContractStatus }) {
  return <Badge tone={contractStatusTone(status)} dot>{status}</Badge>;
}

export function ConfidentialityBadge({ level, compact = false }: { level: Confidentiality; compact?: boolean }) {
  return <Badge tone={confidentialityTone(level)} className={compact ? "px-2 py-0.5 text-[10px]" : undefined}>{level}</Badge>;
}

const docIconMap = {
  contract: ScrollText,
  invoice: FileSpreadsheet,
  mail: Mail,
  report: FileText,
  plan: Map,
  procedure: FileType2,
  file: File,
};

const docIconColors = {
  contract: "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300",
  invoice: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  mail: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
  report: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  plan: "bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300",
  procedure: "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300",
  file: "bg-slate-100 text-slate-500 dark:bg-slate-400/10 dark:text-slate-300",
};

export function DocumentIcon({ type, size = "md" }: { type: DocumentType; size?: "sm" | "md" | "lg" }) {
  const kind = documentTypeIcon(type);
  const Icon = docIconMap[kind];
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl",
        size === "sm" && "h-8 w-8 rounded-lg",
        size === "md" && "h-10 w-10",
        size === "lg" && "h-12 w-12",
        docIconColors[kind]
      )}
    >
      <Icon size={size === "sm" ? 15 : size === "lg" ? 22 : 18} strokeWidth={2} />
    </span>
  );
}

export function Avatar({
  initials,
  color = "from-brand-400 to-brand-500",
  size = "md",
  className,
}: {
  initials: string;
  color?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const brand = color.includes("brand");
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold shadow-sm",
        brand ? "text-black" : "text-white",
        size === "sm" && "h-7 w-7 text-[10px]",
        size === "md" && "h-9 w-9 text-xs",
        size === "lg" && "h-11 w-11 text-sm",
        color,
        className
      )}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "lg",
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl" | "full";
  className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        className="absolute inset-0 animate-fade-in bg-slate-950/55 backdrop-blur-[3px]"
        onClick={onClose}
        aria-label="Fermer la fenêtre"
      />
      <div
        className={cn(
          "relative flex max-h-[92vh] w-full animate-modal-in flex-col overflow-hidden rounded-2xl border border-white/60 bg-white shadow-2xl shadow-slate-950/25 dark:border-slate-700/70 dark:bg-[#121b2d]",
          size === "sm" && "max-w-md",
          size === "md" && "max-w-xl",
          size === "lg" && "max-w-3xl",
          size === "xl" && "max-w-5xl",
          size === "full" && "max-w-[min(1200px,96vw)]",
          className
        )}
      >
        {(title || description) && (
          <div className="flex items-start gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-700/50 sm:px-6">
            <div className="min-w-0">
              {title && <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">{title}</h2>}
              {description && <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Fermer"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-700/50 dark:bg-slate-900/30 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export function Drawer({
  open,
  onClose,
  children,
  title,
  subtitle,
  width = "lg",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  width?: "md" | "lg" | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Détails">
      <button type="button" className="absolute inset-0 animate-fade-in bg-slate-950/45 backdrop-blur-[2px]" onClick={onClose} aria-label="Fermer le panneau" />
      <aside
        className={cn(
          "absolute inset-y-0 right-0 flex w-full animate-drawer-in flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-700/70 dark:bg-[#101827]",
          width === "md" && "sm:max-w-lg",
          width === "lg" && "sm:max-w-2xl",
          width === "xl" && "sm:max-w-4xl"
        )}
      >
        <div className="flex items-start gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-700/50 sm:px-6">
          <div className="min-w-0 flex-1">{title}</div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </div>
        {subtitle && <div className="border-b border-slate-100 dark:border-slate-700/50">{subtitle}</div>}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>,
    document.body
  );
}

export function Field({
  label,
  children,
  hint,
  required,
  className,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
        {label}
        {required && <span className="ml-1 text-rose-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-[11px] leading-relaxed text-slate-400">{hint}</span>}
    </label>
  );
}

const controlClass =
  "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-brand-500";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlClass, className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select className={cn(controlClass, "appearance-none pr-9", className)} {...props}>
        {children}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
    </span>
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(controlClass, "h-auto min-h-24 py-2.5 leading-relaxed", className)} {...props} />;
}

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl p-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-colors",
          checked
            ? "border-brand-600 bg-brand-400 text-black"
            : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800"
        )}
      >
        {checked && <Check size={12} strokeWidth={3} />}
      </span>
      <span>
        <span className="block text-[13px] font-medium text-slate-700 dark:text-slate-200">{label}</span>
        {description && <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">{description}</span>}
      </span>
    </button>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <p className="text-[13px] font-medium text-slate-700 dark:text-slate-200">{label}</p>
        {description && <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors",
          checked ? "bg-brand-400" : "bg-slate-300 dark:bg-slate-700"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-[22px]" : "translate-x-0.5"
          )}
        />
      </button>
    </div>
  );
}

export function EmptyState({
  icon: Icon = FileText,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
        <Icon size={25} strokeWidth={1.7} />
      </span>
      <h3 className="mt-4 font-display text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionHeading({
  title,
  description,
  icon: Icon,
  action,
  className,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      {Icon && (
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300">
          <Icon size={19} strokeWidth={2.1} />
        </span>
      )}
      <div className="min-w-0">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{description}</p>}
      </div>
      {action && <div className="ml-auto">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="min-w-0 sm:flex-1">
        {eyebrow && <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-brand-700 dark:text-brand-300">{eyebrow}</p>}
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-[1.7rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Toasts({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: string) => void }) {
  return createPortal(
    <div className="pointer-events-none fixed bottom-4 right-4 z-[200] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5" aria-live="polite">
      {toasts.map((toast) => {
        const Icon = toast.kind === "success" ? CheckCircle2 : toast.kind === "error" ? AlertCircle : toast.kind === "warning" ? AlertTriangle : Info;
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex animate-toast-in items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-2xl shadow-slate-900/15 backdrop-blur-xl dark:border-slate-700 dark:bg-[#172033]/95"
          >
            <span
              className={cn(
                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                toast.kind === "success" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
                toast.kind === "error" && "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
                toast.kind === "warning" && "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
                toast.kind === "info" && "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"
              )}
            >
              <Icon size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{toast.title}</p>
              {toast.description && <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{toast.description}</p>}
            </div>
            <button type="button" onClick={() => onDismiss(toast.id)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200" aria-label="Fermer la notification">
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
}

export function paginationWindow(current: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const result: (number | "gap")[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push("gap");
    result.push(page);
  });
  return result;
}

export function downloadBlob(content: BlobPart | Blob, filename: string, mime = "text/plain;charset=utf-8") {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function documentToCSV(documents: ArchiveDocument[]): string {
  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["Référence", "Titre", "Type", "Service", "Date", "Auteur", "Tiers", "Confidentialité", "Conservation", "Cycle de vie", "Version", "Empreinte SHA-256"];
  const rows = documents.map((d) => [d.reference, d.title, d.type, d.department, d.date, d.author, d.party, d.confidentiality, d.retention, d.lifecycle, d.version, d.hash]);
  return [header, ...rows].map((row) => row.map(escape).join(";")).join("\n");
}

export function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "À l’instant";
  if (minutes < 60) return `Il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Hier";
  return `Il y a ${days} j`;
}

export function FileTypeBadge({ format }: { format: string }) {
  const isPdf = format.includes("PDF");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-bold tracking-wide",
        isPdf
          ? "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300"
          : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
      )}
    >
      {isPdf ? <FileType2 size={10} /> : <Image size={10} />}
      {format}
    </span>
  );
}
