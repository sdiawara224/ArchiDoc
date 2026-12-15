import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Mail,
  MessageSquare,
  Search,
  Settings2,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { Badge, Button, EmptyState, PageHeader, Select } from "@/components/ui";
import {
  cn,
  daysUntil,
  deadlineLabel,
  fmtDayMonth,
  fmtMoney,
  type AlertItem,
  type Contract,
  type View,
} from "@/lib/archidoc";
import { loadAlertRules } from "@/lib/alert-rules";

function readEscalationDelayDays(): number {
  try {
    const saved = JSON.parse(localStorage.getItem("archidoc-settings") ?? "null") as { escalationDelay?: string } | null;
    const n = Number.parseInt(saved?.escalationDelay ?? "5", 10);
    return Number.isFinite(n) && n > 0 ? n : 5;
  } catch {
    return 5;
  }
}

interface AlertsViewProps {
  alerts: AlertItem[];
  contracts: Contract[];
  onMarkAlert: (id: string) => void;
  onMarkAllAlerts: () => void;
  onOpenContract: (contract: Contract) => void;
  onNavigate: (view: View) => void;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

export default function AlertsView({ alerts, contracts, onMarkAlert, onMarkAllAlerts, onOpenContract, onNavigate, onToast }: AlertsViewProps) {
  const [tab, setTab] = useState<"pending" | "treated" | "all">("pending");
  const [priority, setPriority] = useState<"all" | AlertItem["priority"]>("all");
  const [query, setQuery] = useState("");
  const alertRules = loadAlertRules();
  const escalationDelay = readEscalationDelayDays();

  const pending = alerts.filter((a) => !a.treated);
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    return alerts.filter((alert) => {
      if (tab === "pending" && alert.treated) return false;
      if (tab === "treated" && !alert.treated) return false;
      if (priority !== "all" && alert.priority !== priority) return false;
      const contract = contracts.find((c) => c.id === alert.contractId);
      if (q && ![alert.message, alert.kind, contract?.title, contract?.reference, contract?.party].join(" ").toLocaleLowerCase("fr").includes(q)) return false;
      return true;
    }).sort((a, b) => Number(a.treated) - Number(b.treated) || new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  }, [alerts, contracts, tab, priority, query]);

  const priorityTone = (p: AlertItem["priority"]) => p === "Critique" ? "red" : p === "Haute" ? "amber" : "blue";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Centre de notifications"
        title="Alertes & échéances"
        description="Traitez les préavis et les obligations avant leur date limite. Chaque action est journalisée et les alertes non traitées sont escaladées."
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate("calendar")}><Settings2 size={16} /> Règles d’alerte</Button>
            {pending.length > 0 && <Button variant="primary" onClick={onMarkAllAlerts}><CheckCheck size={16} /> Tout marquer comme traité</Button>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "À traiter", value: pending.length, icon: BellRing, color: "indigo", detail: "Toutes priorités" },
          { label: "Critiques", value: pending.filter((a) => a.priority === "Critique").length, icon: ShieldAlert, color: "rose", detail: "Action immédiate" },
          { label: "Priorité haute", value: pending.filter((a) => a.priority === "Haute").length, icon: AlertTriangle, color: "amber", detail: "Sous 30 jours" },
          { label: "Traitées", value: alerts.filter((a) => a.treated).length, icon: CheckCircle2, color: "emerald", detail: "Dans le journal chargé" },
        ].map((stat) => (
          <div key={stat.label} className="card flex items-center gap-3 p-4">
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", stat.color === "indigo" && "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300", stat.color === "rose" && "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300", stat.color === "amber" && "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", stat.color === "emerald" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300")}>
              <stat.icon size={19} />
            </span>
            <div>
              <p className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">{stat.value}</p>
              <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
              <p className="mt-0.5 text-[9.5px] text-slate-400">{stat.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
        <section className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:p-5">
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {([{ id: "pending", label: "À traiter", count: pending.length }, { id: "treated", label: "Traitées", count: alerts.length - pending.length }, { id: "all", label: "Toutes", count: alerts.length }] as const).map((item) => (
                <button key={item.id} type="button" onClick={() => setTab(item.id)} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition-colors", tab === item.id ? "bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200")}>
                  {item.label}<span className="text-[9px] opacity-70">{item.count}</span>
                </button>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher une alerte…" className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-900/50 dark:text-white" />
            </div>
            <Select value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)} className="!h-9 !w-auto min-w-36 !text-xs" aria-label="Priorité">
              <option value="all">Toutes priorités</option>
              <option value="Critique">Critique</option>
              <option value="Haute">Haute</option>
              <option value="Normale">Normale</option>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={CheckCircle2} title={tab === "pending" ? "Aucune alerte à traiter" : "Aucune alerte"} description="Toutes les échéances sont sous contrôle. Les nouvelles alertes apparaîtront ici." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((alert) => {
                const contract = contracts.find((c) => c.id === alert.contractId);
                if (!contract) return null;
                const overdue = daysUntil(alert.dueDate) < 0;
                return (
                  <article key={alert.id} className={cn("relative p-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30 sm:p-5", !alert.treated && "bg-white dark:bg-transparent")}>
                    {!alert.treated && <span className={cn("absolute inset-y-0 left-0 w-0.5", alert.priority === "Critique" ? "bg-rose-500" : alert.priority === "Haute" ? "bg-amber-500" : "bg-sky-500")} />}
                    <div className="flex gap-3.5">
                      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", alert.priority === "Critique" ? "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300" : alert.priority === "Haute" ? "bg-amber-50 text-amber-500 dark:bg-amber-500/15 dark:text-amber-300" : "bg-sky-50 text-sky-500 dark:bg-sky-500/15 dark:text-sky-300")}>
                        {alert.priority === "Critique" ? <ShieldAlert size={19} /> : alert.priority === "Haute" ? <AlertTriangle size={19} /> : <BellRing size={19} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={priorityTone(alert.priority)} className="px-2 py-0.5 text-[9px]">{alert.priority}</Badge>
                          <Badge tone="slate" className="px-2 py-0.5 text-[9px]">{alert.kind}</Badge>
                          {alert.treated && <Badge tone="green" className="px-2 py-0.5 text-[9px]"><CheckCircle2 size={10} /> Traitée</Badge>}
                          <span className={cn("ml-auto flex items-center gap-1 text-[10px] font-semibold", overdue && !alert.treated ? "text-rose-500" : "text-slate-400")}>
                            <Clock3 size={11} /> {fmtDayMonth(alert.dueDate)} · {deadlineLabel(alert.dueDate)}
                          </span>
                        </div>
                        <button type="button" onClick={() => onOpenContract(contract)} className="mt-2.5 block text-left text-[13px] font-semibold text-slate-800 hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300">
                          {contract.title}
                        </button>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">{alert.message}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                          <span className="font-mono">{contract.reference}</span>
                          <span>·</span><span>{contract.party}</span>
                          <span>·</span><span className="font-semibold text-slate-600 dark:text-slate-300">{fmtMoney(contract.amount, contract.currency, true)}</span>
                        </div>
                        <div className="mt-3.5 flex flex-wrap items-center gap-2">
                          <Button size="sm" variant="secondary" onClick={() => onOpenContract(contract)}>Voir le contrat <ChevronRight size={13} /></Button>
                          {!alert.treated && <Button size="sm" variant="subtle" onClick={() => { onMarkAlert(alert.id); onToast("Alerte traitée", "L’action a été consignée dans le journal d’audit.", "success"); }}><CheckCheck size={13} /> Marquer comme traitée</Button>}
                          <div className="ml-auto flex items-center gap-1.5">
                            {alert.channels.map((channel) => (
                              <span key={channel} title={channel} className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800">
                                {channel === "Application" ? <BellRing size={12} /> : channel === "E-mail" ? <Mail size={12} /> : <Smartphone size={12} />}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <div className="space-y-5">
          <section className="card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"><Clock3 size={19} /></span>
              <div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Escalade automatique</h2><p className="text-[10.5px] text-slate-400">Délai de traitement : {escalationDelay} jours</p></div>
            </div>
            <div className="relative mt-5 space-y-4 pl-5 before:absolute before:bottom-3 before:left-[7px] before:top-2 before:w-px before:bg-slate-200 dark:before:bg-slate-700">
              {[
                { day: "J0", title: "Alerte déclenchée", text: "Responsable du contrat", active: true },
                { day: `J+${escalationDelay}`, title: "Première escalade", text: "Responsable de service", active: true },
                { day: `J+${escalationDelay * 2}`, title: "Escalade direction", text: "Direction générale", active: false },
              ].map((step) => (
                <div key={step.day} className="relative">
                  <span className={cn("absolute -left-5 top-1 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-[#131c2e]", step.active ? "bg-brand-400" : "bg-slate-300 dark:bg-slate-600")} />
                  <p className="text-[10px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">{step.day}</p>
                  <p className="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200">{step.title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{step.text}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Canaux configurés</h3>
            <div className="mt-4 space-y-3">
              {[
                { icon: BellRing, label: "Application", detail: alertRules.channels.app ? "Temps réel" : "Désactivé", active: alertRules.channels.app },
                { icon: Mail, label: "E-mail", detail: alertRules.channels.email ? "Envoi activé" : "Désactivé", active: alertRules.channels.email },
                { icon: MessageSquare, label: "SMS / WhatsApp", detail: alertRules.channels.sms ? "Envoi activé" : "Option non activée", active: alertRules.channels.sms },
              ].map((channel) => (
                <div key={channel.label} className="flex items-center gap-3">
                  <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", channel.active ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-slate-100 text-slate-400 dark:bg-slate-800")}><channel.icon size={15} /></span>
                  <div className="min-w-0 flex-1"><p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{channel.label}</p><p className="truncate text-[9.5px] text-slate-400">{channel.detail}</p></div>
                  <span className={cn("h-2 w-2 rounded-full", channel.active ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600")} />
                </div>
              ))}
            </div>
            <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={() => onNavigate("calendar")}><Settings2 size={14} /> Configurer les alertes</Button>
          </section>

          <div className="rounded-2xl border border-brand-100 bg-brand-50/50 p-4 dark:border-brand-500/15 dark:bg-brand-400/[0.05]">
            <div className="flex gap-2.5">
              <CalendarDays size={17} className="shrink-0 text-brand-700 dark:text-brand-300" />
              <div><p className="text-xs font-semibold text-brand-900 dark:text-brand-200">Synchronisez votre agenda</p><p className="mt-1 text-[10.5px] leading-relaxed text-brand-800/70 dark:text-brand-300/60">Exportez toutes les échéances au format iCalendar et abonnez vos agendas Outlook ou Google.</p><button type="button" onClick={() => onNavigate("calendar")} className="mt-2 text-[11px] font-bold text-brand-700 hover:text-brand-800 dark:text-brand-300">Ouvrir le calendrier →</button></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
