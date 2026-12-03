import { useMemo, useState } from "react";
import {
  Check,
  KeyRound,
  LockKeyhole,
  Mail,
  MoreHorizontal,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Avatar, Badge, Button, Field, Input, Modal, PageHeader, Select } from "@/components/ui";
import {
  DEPARTMENTS,
  INITIAL_USERS,
  ROLE_PERMISSIONS,
  cn,
  type AppUser,
  type Department,
} from "@/lib/archidoc";

interface UsersViewProps {
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
}

const roleLabels = [
  { key: "admin", label: "Admin." },
  { key: "archiviste", label: "Archiviste" },
  { key: "juriste", label: "Juriste" },
  { key: "responsable", label: "Resp." },
  { key: "collaborateur", label: "Collab." },
  { key: "direction", label: "Direction" },
  { key: "auditeur", label: "Auditeur" },
] as const;

export default function UsersView({ onToast }: UsersViewProps) {
  const [users, setUsers] = useState<AppUser[]>(INITIAL_USERS);
  const [query, setQuery] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("Collaborateur");
  const [department, setDepartment] = useState<Department>("Juridique");
  const [menuId, setMenuId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    return users.filter((u) => !q || [u.name, u.email, u.role, u.department].join(" ").toLocaleLowerCase("fr").includes(q));
  }, [users, query]);

  const invite = () => {
    if (!name.trim() || !email.trim()) {
      onToast("Champs requis", "Renseignez le nom et l’adresse e-mail.", "error");
      return;
    }
    const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    const user: AppUser = { id: `usr-${Date.now()}`, name: name.trim(), email: email.trim(), role, department, status: "Invité", lastSeen: "Invitation envoyée", twoFactor: false, initials, color: "from-indigo-500 to-violet-600" };
    setUsers((prev) => [user, ...prev]);
    setInviteOpen(false);
    setName("");
    setEmail("");
    onToast("Invitation envoyée", `${user.name} recevra un lien d’activation sécurisé valable 48 heures.`, "success");
  };

  const toggleStatus = (user: AppUser) => {
    const nextStatus = user.status === "Désactivé" ? "Actif" : "Désactivé";
    setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, status: nextStatus } : u));
    setMenuId(null);
    onToast(nextStatus === "Désactivé" ? "Accès désactivé" : "Accès réactivé", nextStatus === "Désactivé" ? `Les sessions actives de ${user.name} ont été révoquées.` : `${user.name} peut de nouveau se connecter.`, nextStatus === "Désactivé" ? "warning" : "success");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Utilisateurs & rôles"
        description="Appliquez le moindre privilège par rôle, service, dossier, type de document et niveau de confidentialité."
        actions={<Button variant="primary" onClick={() => setInviteOpen(true)}><UserPlus size={16} /> Inviter un utilisateur</Button>}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "Utilisateurs actifs", value: users.filter((u) => u.status === "Actif").length, icon: Users, tone: "indigo", detail: "7 rôles configurés" },
          { label: "Double authentification", value: `${Math.round(users.filter((u) => u.twoFactor).length / users.length * 100)} %`, icon: ShieldCheck, tone: "emerald", detail: "Objectif : 100 %" },
          { label: "Invités externes", value: users.filter((u) => u.status === "Invité").length, icon: UserCheck, tone: "amber", detail: "Accès temporaires" },
          { label: "Comptes désactivés", value: users.filter((u) => u.status === "Désactivé").length, icon: LockKeyhole, tone: "slate", detail: "Sessions révoquées" },
        ].map((stat) => (
          <div key={stat.label} className="card flex items-center gap-3 p-4">
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", stat.tone === "indigo" && "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300", stat.tone === "emerald" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300", stat.tone === "amber" && "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", stat.tone === "slate" && "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300")}><stat.icon size={19} /></span>
            <div><p className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">{stat.value}</p><p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">{stat.label}</p><p className="mt-0.5 text-[9.5px] text-slate-400">{stat.detail}</p></div>
          </div>
        ))}
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:p-5">
          <div className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, e-mail, rôle ou service…" className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-xs outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900/50 dark:text-white" /></div>
          <Badge tone="green" dot>Annuaire synchronisé</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] border-collapse text-left">
            <thead><tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/30"><th className="px-5 py-3 sm:px-6">Utilisateur</th><th className="px-3 py-3">Rôle</th><th className="px-3 py-3">Service</th><th className="px-3 py-3">Dernière activité</th><th className="px-3 py-3">2FA</th><th className="px-3 py-3">Statut</th><th className="px-5 py-3 text-right sm:px-6">Action</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((user) => (
                <tr key={user.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-3.5 sm:px-6"><div className="flex items-center gap-3"><Avatar initials={user.initials} color={user.color} size="md" /><div className="min-w-0"><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{user.name}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">{user.email}</p></div></div></td>
                  <td className="px-3 py-3.5"><span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{user.role}</span></td>
                  <td className="max-w-[160px] px-3 py-3.5"><span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{user.department}</span></td>
                  <td className="px-3 py-3.5 text-[11px] text-slate-400">{user.lastSeen}</td>
                  <td className="px-3 py-3.5">{user.twoFactor ? <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"><ShieldCheck size={13} /> Activée</span> : <span className="text-[10px] font-medium text-amber-500">À configurer</span>}</td>
                  <td className="px-3 py-3.5"><Badge tone={user.status === "Actif" ? "green" : user.status === "Invité" ? "amber" : "slate"} dot>{user.status}</Badge></td>
                  <td className="px-5 py-3.5 text-right sm:px-6">
                    <div className="relative inline-block">
                      <button type="button" onClick={() => setMenuId(menuId === user.id ? null : user.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label={`Actions pour ${user.name}`}><MoreHorizontal size={16} /></button>
                      {menuId === user.id && (
                        <div className="absolute right-0 top-9 z-20 w-56 animate-dropdown-in rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl dark:border-slate-700 dark:bg-[#172033]">
                          <button type="button" onClick={() => { setMenuId(null); onToast("Habilitations", `Les droits de ${user.name} sont hérités de son rôle et de son service.`, "info"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"><KeyRound size={14} /> Modifier les habilitations</button>
                          <button type="button" onClick={() => { setMenuId(null); onToast("Session révoquée", `Toutes les sessions de ${user.name} ont été fermées.`, "success"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"><LockKeyhole size={14} /> Révoquer les sessions</button>
                          <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                          <button type="button" onClick={() => toggleStatus(user)} className={cn("flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs", user.status === "Désactivé" ? "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10" : "text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10")}>{user.status === "Désactivé" ? <UserCheck size={14} /> : <X size={14} />}{user.status === "Désactivé" ? "Réactiver l’accès" : "Désactiver immédiatement"}</button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-6">
          <div><h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Matrice des habilitations</h2><p className="mt-0.5 text-[11px] text-slate-400">Droits par défaut, affinables par service, dossier et confidentialité</p></div>
          <Badge tone="indigo"><LockKeyhole size={11} /> Moindre privilège</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] border-collapse text-left">
            <thead><tr className="border-y border-slate-100 bg-slate-50/60 text-[9.5px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/30"><th className="px-6 py-3">Permission</th>{roleLabels.map((r) => <th key={r.key} className="px-3 py-3 text-center">{r.label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ROLE_PERMISSIONS.map((row) => (
                <tr key={row.permission} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="px-6 py-3 text-[11px] font-medium text-slate-700 dark:text-slate-200">{row.permission}</td>
                  {roleLabels.map((role) => {
                    const allowed = row[role.key];
                    return <td key={role.key} className="px-3 py-3 text-center"><span className={cn("mx-auto flex h-6 w-6 items-center justify-center rounded-lg", allowed ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-slate-100 text-slate-300 dark:bg-slate-800 dark:text-slate-600")}>{allowed ? <Check size={13} strokeWidth={2.7} /> : <X size={12} />}</span></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-start gap-2.5 border-t border-slate-100 bg-slate-50/50 px-6 py-4 text-[10.5px] text-slate-400 dark:border-slate-800 dark:bg-slate-900/20"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-500" /><p>L’administrateur système gère les comptes et les sauvegardes, sans accès au contenu confidentiel par défaut. Le départ d’un employé désactive immédiatement son accès et révoque ses sessions.</p></div>
      </section>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Inviter un utilisateur"
        description="Un lien d’activation sécurisé et une authentification à deux facteurs seront requis."
        size="md"
        footer={<><Button variant="secondary" onClick={() => setInviteOpen(false)}>Annuler</Button><Button variant="primary" onClick={invite}><Mail size={15} /> Envoyer l’invitation</Button></>}
      >
        <div className="space-y-4 p-5 sm:p-6">
          <Field label="Nom complet" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. : Aissatou Diallo" autoFocus /></Field>
          <Field label="Adresse e-mail professionnelle" required><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom.nom@entreprise.gn" /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Rôle"><Select value={role} onChange={(e) => setRole(e.target.value)}>{["Administrateur système", "Archiviste", "Juriste / gestionnaire", "Responsable de service", "Collaborateur", "Direction", "Auditeur / invité"].map((r) => <option key={r}>{r}</option>)}</Select></Field>
            <Field label="Service"><Select value={department} onChange={(e) => setDepartment(e.target.value as Department)}>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl bg-indigo-50/70 p-3.5 text-[11px] leading-relaxed text-indigo-700 dark:bg-indigo-500/[0.07] dark:text-indigo-300"><ShieldCheck size={16} className="mt-0.5 shrink-0" /><p>L’invitation expire après 48 heures. Les droits seront limités au service <strong>{department}</strong> et aux documents non secrets par défaut.</p></div>
        </div>
      </Modal>
    </div>
  );
}
