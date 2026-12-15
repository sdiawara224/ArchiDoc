import { useMemo, useState } from "react";
import {
  BellRing,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Mail,
  MessageSquare,
  Plus,
  X,
} from "lucide-react";
import { Badge, Button, ContractStatusBadge, PageHeader, Toggle, downloadBlob } from "@/components/ui";
import {
  TODAY,
  cn,
  deadlineLabel,
  deadlineTone,
  fmtDateLong,
  fmtMoney,
  parseDate,
  toISODate,
  type Contract,
} from "@/lib/archidoc";

interface CalendarViewProps {
  contracts: Contract[];
  onOpenContract: (contract: Contract) => void;
  onNewContract: () => void;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

type CalendarEvent = {
  id: string;
  date: string;
  contract: Contract;
  kind: "Préavis" | "Fin de contrat";
};

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

import { loadAlertRules, type AlertRules } from "@/lib/alert-rules";

export default function CalendarView({ contracts, onOpenContract, onNewContract, onToast }: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => new Date(TODAY.getFullYear(), TODAY.getMonth(), 1, 12));
  const [selectedDate, setSelectedDate] = useState(toISODate(TODAY));
  const [showNotice, setShowNotice] = useState(true);
  const [showEnd, setShowEnd] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rules, setRules] = useState<AlertRules>(loadAlertRules);
  const channels = rules.channels;

  const allEvents = useMemo<CalendarEvent[]>(() => {
    return contracts.flatMap((contract) => [
      { id: `${contract.id}-notice`, date: contract.noticeDeadline, contract, kind: "Préavis" as const },
      { id: `${contract.id}-end`, date: contract.endDate, contract, kind: "Fin de contrat" as const },
    ]).sort((a, b) => parseDate(a.date).getTime() - parseDate(b.date).getTime());
  }, [contracts]);

  const events = allEvents.filter((event) => (event.kind === "Préavis" ? showNotice : showEnd));

  const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(cursor);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - offset, 12);
  const days = Array.from({ length: 42 }, (_, i) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + i);
    return date;
  });

  const monthEvents = events.filter((event) => {
    const d = parseDate(event.date);
    return d.getFullYear() === year && d.getMonth() === month;
  });
  const selectedEvents = events.filter((event) => event.date === selectedDate);
  const upcoming = events.filter((event) => parseDate(event.date) >= new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate(), 12)).slice(0, 6);

  const moveMonth = (delta: number) => setCursor(new Date(year, month + delta, 1, 12));
  const goToday = () => {
    setCursor(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1, 12));
    setSelectedDate(toISODate(TODAY));
  };

  const exportICS = () => {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//ArchiDoc//Echeances//FR",
      "CALSCALE:GREGORIAN",
      ...events.flatMap((event) => [
        "BEGIN:VEVENT",
        `UID:${event.id}@archidoc.gn`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${event.date.replace(/-/g, "")}`,
        `SUMMARY:${event.kind} — ${event.contract.title.replace(/[,;]/g, " ")}`,
        `DESCRIPTION:${event.contract.reference} — ${event.contract.party.replace(/[,;]/g, " ")}`,
        "BEGIN:VALARM",
        "TRIGGER:-P7D",
        "ACTION:DISPLAY",
        `DESCRIPTION:Rappel ${event.kind}`,
        "END:VALARM",
        "END:VEVENT",
      ]),
      "END:VCALENDAR",
    ];
    downloadBlob(lines.join("\r\n"), "archidoc-echeances.ics", "text/calendar;charset=utf-8");
    onToast("Calendrier exporté", `${events.length} échéances exportées au format iCalendar (.ics).`, "success");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Pilotage des échéances"
        title="Calendrier des contrats"
        description="Visualisez les dates limites de préavis et les fins de contrat. Exportez les échéances vers votre agenda professionnel."
        actions={
          <>
            <Button variant="secondary" onClick={exportICS}><Download size={16} /> Exporter .ics</Button>
            <Button variant="primary" onClick={onNewContract}><Plus size={16} /> Nouveau contrat</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:px-5">
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => moveMonth(-1)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Mois précédent"><ChevronLeft size={17} /></button>
              <button type="button" onClick={() => moveMonth(1)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Mois suivant"><ChevronRight size={17} /></button>
            </div>
            <h2 className="font-display text-lg font-bold capitalize tracking-tight text-slate-900 dark:text-white">{monthLabel}</h2>
            <Button size="sm" variant="ghost" onClick={goToday}>Aujourd’hui</Button>
            <div className="ml-auto flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <input type="checkbox" checked={showNotice} onChange={(e) => setShowNotice(e.target.checked)} className="h-3.5 w-3.5 accent-brand-600" />
                <span className="h-2 w-2 rounded-full bg-brand-400" /> Préavis
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <input type="checkbox" checked={showEnd} onChange={(e) => setShowEnd(e.target.checked)} className="h-3.5 w-3.5 accent-sky-600" />
                <span className="h-2 w-2 rounded-full bg-sky-500" /> Fins
              </label>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/30">
            {WEEKDAYS.map((day) => <div key={day} className="py-2.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">{day}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day, index) => {
              const iso = toISODate(day);
              const inMonth = day.getMonth() === month;
              const isToday = iso === toISODate(TODAY);
              const isSelected = iso === selectedDate;
              const dayEvents = events.filter((event) => event.date === iso);
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  className={cn(
                    "group relative min-h-[94px] border-b border-r border-slate-100 p-1.5 text-left align-top transition-colors last:border-r-0 hover:bg-brand-50/40 dark:border-slate-800 dark:hover:bg-brand-400/[0.05] sm:min-h-[112px] sm:p-2",
                    !inMonth && "bg-slate-50/60 text-slate-300 dark:bg-slate-900/30 dark:text-slate-700",
                    isSelected && "bg-brand-50/70 ring-2 ring-inset ring-brand-500 dark:bg-brand-400/[0.08]",
                    index % 7 === 6 && "border-r-0",
                    index >= 35 && "border-b-0"
                  )}
                  aria-label={`${fmtDateLong(day)} — ${dayEvents.length} échéance${dayEvents.length > 1 ? "s" : ""}`}
                >
                  <span className={cn("flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-semibold", isToday ? "bg-brand-400 text-black shadow-md shadow-brand-600/25" : inMonth ? "text-slate-600 dark:text-slate-300" : "text-slate-300 dark:text-slate-700")}>
                    {day.getDate()}
                  </span>
                  <span className="mt-1 block space-y-1">
                    {dayEvents.slice(0, 2).map((event) => (
                      <span
                        key={event.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenContract(event.contract);
                        }}
                        className={cn(
                          "block truncate rounded-md px-1.5 py-1 text-[8.5px] font-semibold leading-tight transition-transform hover:scale-[1.02] sm:text-[9.5px]",
                          event.kind === "Préavis"
                            ? "bg-brand-100 text-brand-800 dark:bg-brand-400/15 dark:text-brand-300"
                            : "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                        )}
                        title={`${event.kind} — ${event.contract.title}`}
                      >
                        <span className="hidden sm:inline">{event.kind === "Préavis" ? "Préavis · " : "Fin · "}</span>
                        {event.contract.party}
                      </span>
                    ))}
                    {dayEvents.length > 2 && <span className="block px-1 text-[9px] font-semibold text-slate-400">+{dayEvents.length - 2} autre{dayEvents.length - 2 > 1 ? "s" : ""}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="space-y-5">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand-700 dark:text-brand-300">Agenda du jour</p>
                <h2 className="mt-1 font-display text-[15px] font-semibold capitalize text-slate-900 dark:text-white">{fmtDateLong(selectedDate)}</h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><CalendarDays size={19} /></span>
            </div>
            <div className="mt-4">
              {selectedEvents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-7 text-center dark:border-slate-700">
                  <CalendarDays size={22} className="mx-auto text-slate-300 dark:text-slate-600" />
                  <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">Aucune échéance ce jour</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">Sélectionnez une date colorée</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {selectedEvents.map((event) => (
                    <button key={event.id} type="button" onClick={() => onOpenContract(event.contract)} className="w-full rounded-xl border border-slate-200 p-3.5 text-left transition-all hover:border-brand-200 hover:shadow-md dark:border-slate-700 dark:hover:border-brand-500/30">
                      <div className="flex items-center gap-2">
                        <Badge tone={event.kind === "Préavis" ? "violet" : "blue"} className="px-2 py-0.5 text-[9px]">{event.kind}</Badge>
                        <span className="ml-auto text-[10px] font-semibold text-slate-400">{deadlineLabel(event.date)}</span>
                      </div>
                      <p className="mt-2.5 text-xs font-semibold leading-relaxed text-slate-800 dark:text-slate-100">{event.contract.title}</p>
                      <p className="mt-1 text-[10.5px] text-slate-400">{event.contract.party} · {event.contract.reference}</p>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-700/60">
                        <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">{fmtMoney(event.contract.amount, event.contract.currency, true)}</span>
                        <ContractStatusBadge status={event.contract.status} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Prochaines échéances</h3>
              <Badge tone="indigo">{monthEvents.length} ce mois</Badge>
            </div>
            <div className="mt-4 space-y-3">
              {upcoming.map((event) => {
                const tone = deadlineTone(event.date);
                return (
                  <button key={event.id} type="button" onClick={() => onOpenContract(event.contract)} className="group flex w-full items-center gap-3 text-left">
                    <span className={cn("flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg", event.kind === "Préavis" ? "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300" : "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300")}>
                      <span className="text-xs font-bold leading-none">{parseDate(event.date).getDate()}</span>
                      <span className="mt-0.5 text-[7px] font-bold uppercase">{new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(parseDate(event.date)).replace(".", "")}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-semibold text-slate-700 group-hover:text-brand-700 dark:text-slate-200 dark:group-hover:text-brand-300">{event.contract.title}</span>
                      <span className="mt-0.5 block text-[9.5px] text-slate-400">{event.kind} · {deadlineLabel(event.date)}</span>
                    </span>
                    <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", tone === "danger" ? "bg-rose-500" : tone === "warning" ? "bg-amber-500" : "bg-emerald-500")} />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      <section className="card overflow-hidden">
        <button type="button" onClick={() => setSettingsOpen((v) => !v)} className="flex w-full items-center gap-3 p-5 text-left">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><BellRing size={19} /></span>
          <span>
            <span className="block font-display text-sm font-semibold text-slate-900 dark:text-white">Paramètres des alertes</span>
            <span className="mt-0.5 block text-[11px] text-slate-400">Délais, canaux de notification et escalade hiérarchique</span>
          </span>
          <ChevronRight size={17} className={cn("ml-auto text-slate-400 transition-transform", settingsOpen && "rotate-90")} />
        </button>
        {settingsOpen && (
          <div className="grid animate-fade-up grid-cols-1 gap-6 border-t border-slate-100 p-5 dark:border-slate-800 md:grid-cols-3">
            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Délais par défaut</p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">Appliqués à la date limite de préavis et à la date de fin.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {rules.delays.map((days) => (
                  <Badge key={days} tone="indigo" className="gap-1.5 px-3 py-1.5">
                    J-{days}
                    {rules.delays.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Supprimer le délai J-${days}`}
                        onClick={() => {
                          setRules((prev) => ({ ...prev, delays: prev.delays.filter((d) => d !== days) }));
                          onToast("Délai retiré", `Le rappel J-${days} a été retiré (pensez à enregistrer).`, "info");
                        }}
                        className="rounded-full p-0.5 text-current opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
                      >
                        <X size={11} />
                      </button>
                    ) : (
                      <Check size={11} />
                    )}
                  </Badge>
                ))}
                <button type="button" onClick={() => {
                  const answer = window.prompt("Délai du rappel avant échéance (en jours)", "15");
                  if (answer === null) return;
                  const days = Number(answer);
                  if (!Number.isInteger(days) || days < 1 || days > 365) {
                    onToast("Délai invalide", "Saisissez un nombre entier de jours entre 1 et 365.", "error");
                  } else if (rules.delays.includes(days)) {
                    onToast("Délai déjà présent", `Le rappel J-${days} est déjà configuré.`, "info");
                  } else {
                    setRules((prev) => ({ ...prev, delays: [...prev.delays, days].sort((a, b) => b - a) }));
                    onToast("Délai ajouté", `Le rappel J-${days} sera enregistré avec les règles.`, "success");
                  }
                }} className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400 hover:border-brand-400 hover:text-brand-700 dark:border-slate-600" aria-label="Ajouter un délai de rappel"><Plus size={13} /></button>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Canaux de notification</p>
              <div className="mt-1 divide-y divide-slate-100 dark:divide-slate-800">
                <Toggle checked={channels.app} onChange={(v) => setRules((prev) => ({ ...prev, channels: { ...prev.channels, app: v } }))} label="Dans l’application" />
                <Toggle checked={channels.email} onChange={(v) => setRules((prev) => ({ ...prev, channels: { ...prev.channels, email: v } }))} label="Par e-mail" />
                <Toggle checked={channels.sms} onChange={(v) => setRules((prev) => ({ ...prev, channels: { ...prev.channels, sms: v } }))} label="SMS / WhatsApp" description="Option selon l’opérateur" />
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
              <div className="flex items-center gap-2"><Clock3 size={16} className="text-amber-500" /><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Escalade automatique</p></div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">Si une alerte n’est pas traitée sous <strong>5 jours</strong>, elle est transmise au responsable de service puis à la direction.</p>
              <div className="mt-3 flex items-center gap-2 text-[10px] text-slate-400"><Mail size={13} /> E-mail + notification <MessageSquare size={13} className="ml-1" /> SMS</div>
              <Button size="sm" variant="primary" className="mt-4 w-full" onClick={() => {
                try {
                  localStorage.setItem("archidoc-alert-rules", JSON.stringify(rules));
                  onToast("Configuration enregistrée", "Les règles d’alerte ont été conservées dans ce navigateur.", "success");
                } catch {
                  onToast("Enregistrement impossible", "Le stockage local n’est pas disponible.", "error");
                }
              }}>Enregistrer les règles</Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
