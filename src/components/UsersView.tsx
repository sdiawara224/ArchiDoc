import { useEffect, useMemo, useState } from "react";
import {
  Check,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  MoreHorizontal,
  RefreshCw,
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
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  cn,
  type AppUser,
  type Department,
} from "@/lib/archidoc";
import { fetchProfiles, updateProfileAccess, type Profile } from "@/lib/backend";

interface UsersViewProps {
  backendActive: boolean;
  canManageUsers: boolean;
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

const roleOptions = [
  { key: "admin", label: "Administrateur système" },
  { key: "archiviste", label: "Archiviste" },
  { key: "juriste", label: "Juriste / gestionnaire" },
  { key: "responsable", label: "Responsable de service" },
  { key: "collaborateur", label: "Collaborateur" },
  { key: "direction", label: "Direction générale" },
  { key: "auditeur", label: "Auditeur / invité" },
] as const;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Une erreur inattendue est survenue.";
}

function profileToUser(profile: Profile): AppUser {
  return {
    id: profile.id,
    name: profile.fullName,
    email: profile.email,
    role: ROLE_LABELS[profile.role] ?? profile.role,
    department: profile.department,
    status: profile.status === "Désactivé" || profile.status === "Invité" ? profile.status : "Actif",
    lastSeen: "Non remontée",
    twoFactor: profile.twoFactor,
    initials: profile.initials,
    color: profile.color,
  };
}

export default function UsersView({ backendActive, canManageUsers, onToast }: UsersViewProps) {
  const [users, setUsers] = useState<AppUser[]>(INITIAL_USERS);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AppUser["status"]>("all");
  const [loading, setLoading] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("Collaborateur");
  const [department, setDepartment] = useState<Department>("Juridique");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [editRole, setEditRole] = useState("collaborateur");
  const [editDepartment, setEditDepartment] = useState<Department | "">("");
  const [savingAccess, setSavingAccess] = useState(false);

  useEffect(() => {
    if (!backendActive) {
      setUsers(INITIAL_USERS);
      return;
    }
    let active = true;
    setLoading(true);
    fetchProfiles()
      .then((profiles) => { if (active) setUsers(profiles.map(profileToUser)); })
      .catch((error) => { if (active) onToast("Annuaire indisponible", errorMessage(error), "error"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [backendActive, onToast]);

  useEffect(() => {
    if (!menuId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuId(null);
    };
    const onClick = (event: MouseEvent) => {
      if (!(event.target as HTMLElement | null)?.closest("[data-user-menu]")) setMenuId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("click", onClick);
    };
  }, [menuId]);

  const refreshProfiles = () => {
    if (!backendActive) return;
    setLoading(true);
    fetchProfiles()
      .then((profiles) => {
        setUsers(profiles.map(profileToUser));
        onToast("Annuaire actualisé", `${profiles.length} profil${profiles.length > 1 ? "s" : ""} chargé${profiles.length > 1 ? "s" : ""}.`, "success");
      })
      .catch((error) => { onToast("Annuaire indisponible", errorMessage(error), "error"); })
      .finally(() => { setLoading(false); });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    return users.filter((u) => {
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      return !q || [u.name, u.email, u.role, u.department ?? ""].join(" ").toLocaleLowerCase("fr").includes(q);
    });
  }, [users, query, statusFilter]);

  const invite = () => {
    if (!name.trim() || !email.trim()) {
      onToast("Champs requis", "Renseignez le nom et l’adresse e-mail.", "error");
      return;
    }
    const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    const user: AppUser = { id: `usr-${Date.now()}`, name: name.trim(), email: email.trim(), role, department, status: "Invité", lastSeen: "Invitation envoyée", twoFactor: false, initials, color: "from-brand-400 to-brand-500" };
    setUsers((prev) => [user, ...prev]);
    setInviteOpen(false);
    setName("");
    setEmail("");
    onToast("Invitation simulée", `${user.name} a été ajouté à l’annuaire de démonstration. Aucun e-mail n’a été envoyé.`, "info");
  };

  const toggleStatus = async (user: AppUser) => {
    const nextStatus = user.status === "Désactivé" ? "Actif" : "Désactivé";
    if (backendActive) {
      if (!canManageUsers) {
        onToast("Action réservée", "Seul un administrateur peut modifier le statut d’un compte.", "error");
        return;
      }
      try {
        await updateProfileAccess(user.id, { status: nextStatus });
      } catch (error) {
        onToast("Mise à jour impossible", errorMessage(error), "error");
        return;
      }
    }
    setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, status: nextStatus } : u));
    setMenuId(null);
    onToast(nextStatus === "Désactivé" ? "Accès désactivé" : "Accès réactivé", nextStatus === "Désactivé" ? `Le compte de ${user.name} est désactivé.` : `${user.name} peut de nouveau se connecter.`, nextStatus === "Désactivé" ? "warning" : "success");
  };

  const openAccess = (user: AppUser) => {
    setMenuId(null);
    setEditing(user);
    setEditRole(roleOptions.find((option) => option.label === user.role)?.key ?? "collaborateur");
    setEditDepartment(user.department ?? "");
  };

  const saveAccess = async () => {
    if (!editing) return;
    setSavingAccess(true);
    try {
      if (backendActive) {
        if (!canManageUsers) throw new Error("Seul un administrateur peut modifier les habilitations.");
        await updateProfileAccess(editing.id, { role: editRole, department: editDepartment || null });
      }
      const roleLabel = roleOptions.find((option) => option.key === editRole)?.label ?? editing.role;
      setUsers((prev) => prev.map((user) => user.id === editing.id ? { ...user, role: roleLabel, department: editDepartment || null } : user));
      setEditing(null);
      onToast("Habilitations mises à jour", `Le rôle et le service de ${editing.name} ont été enregistrés.`, "success");
    } catch (error) {
      onToast("Mise à jour impossible", errorMessage(error), "error");
    } finally {
      setSavingAccess(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Utilisateurs & rôles"
        description="Appliquez le moindre privilège par rôle, service, dossier, type de document et niveau de confidentialité."
        actions={(!backendActive || canManageUsers) ? <Button variant="primary" onClick={() => setInviteOpen(true)}><UserPlus size={16} /> {backendActive ? "Créer un accès" : "Inviter un utilisateur"}</Button> : <Badge tone="amber"><LockKeyhole size={11} /> Annuaire en lecture seule</Badge>}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "Utilisateurs actifs", value: users.filter((u) => u.status === "Actif").length, icon: Users, tone: "indigo", detail: "7 rôles configurés" },
          { label: "Double authentification", value: `${users.length ? Math.round(users.filter((u) => u.twoFactor).length / users.length * 100) : 0} %`, icon: ShieldCheck, tone: "emerald", detail: "Objectif : 100 %" },
          { label: "Invités externes", value: users.filter((u) => u.status === "Invité").length, icon: UserCheck, tone: "amber", detail: "Accès temporaires" },
          { label: "Comptes désactivés", value: users.filter((u) => u.status === "Désactivé").length, icon: LockKeyhole, tone: "slate", detail: "Accès révoqués" },
        ].map((stat) => (
          <div key={stat.label} className="card flex items-center gap-3 p-4">
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", stat.tone === "indigo" && "bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300", stat.tone === "emerald" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300", stat.tone === "amber" && "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", stat.tone === "slate" && "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300")}><stat.icon size={19} /></span>
            <div><p className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">{stat.value}</p><p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">{stat.label}</p><p className="mt-0.5 text-[9.5px] text-slate-400">{stat.detail}</p></div>
          </div>
        ))}
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:p-5">
          <div className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, e-mail, rôle ou service…" className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-xs outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-900/50 dark:text-white" /></div>
          <Select aria-label="Filtrer par statut" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | AppUser["status"])} className="!h-10 !w-auto">
            <option value="all">Tous les statuts</option>
            <option value="Actif">Actif</option>
            <option value="Invité">Invité</option>
            <option value="Désactivé">Désactivé</option>
          </Select>
          {backendActive && (
            <Button size="sm" variant="secondary" onClick={refreshProfiles} disabled={loading} aria-label="Actualiser l’annuaire">
              <RefreshCw size={14} className={loading ? "animate-spin" : undefined} /> Actualiser
            </Button>
          )}
          {backendActive ? <Badge tone="green" dot>Annuaire Supabase</Badge> : <Badge tone="slate" dot>Annuaire de démonstration</Badge>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] border-collapse text-left">
            <thead><tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/30"><th className="px-5 py-3 sm:px-6">Utilisateur</th><th className="px-3 py-3">Rôle</th><th className="px-3 py-3">Service</th><th className="px-3 py-3">Dernière activité</th><th className="px-3 py-3">2FA</th><th className="px-3 py-3">Statut</th><th className="px-5 py-3 text-right sm:px-6">Action</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && <tr><td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-400"><Loader2 size={16} className="mx-auto mb-2 animate-spin" />Chargement de l’annuaire…</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-400">Aucun utilisateur ne correspond à cette recherche.</td></tr>}
              {!loading && filtered.map((user) => (
                <tr key={user.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-3.5 sm:px-6"><div className="flex items-center gap-3"><Avatar initials={user.initials} color={user.color} size="md" /><div className="min-w-0"><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{user.name}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">{user.email}</p></div></div></td>
                  <td className="px-3 py-3.5"><span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{user.role}</span></td>
                  <td className="max-w-[160px] px-3 py-3.5"><span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{user.department ?? "Non affecté"}</span></td>
                  <td className="px-3 py-3.5 text-[11px] text-slate-400">{user.lastSeen}</td>
                  <td className="px-3 py-3.5">{user.twoFactor ? <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"><ShieldCheck size={13} /> Activée</span> : <span className="text-[10px] font-medium text-amber-500">À configurer</span>}</td>
                  <td className="px-3 py-3.5"><Badge tone={user.status === "Actif" ? "green" : user.status === "Invité" ? "amber" : "slate"} dot>{user.status}</Badge></td>
                  <td className="px-5 py-3.5 text-right sm:px-6">
                    <div className="relative inline-block" data-user-menu>
                      <button type="button" onClick={() => setMenuId(menuId === user.id ? null : user.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label={`Actions pour ${user.name}`}><MoreHorizontal size={16} /></button>
                      {menuId === user.id && (
                        <div className="absolute right-0 top-9 z-20 w-56 animate-dropdown-in rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl dark:border-slate-700 dark:bg-[#172033]">
                          <button type="button" onClick={() => openAccess(user)} disabled={backendActive && !canManageUsers} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"><KeyRound size={14} /> Modifier les habilitations</button>
                          <button type="button" onClick={() => { setMenuId(null); onToast("Révocation des sessions", backendActive ? "La révocation des sessions d’un autre utilisateur s’effectue depuis Supabase Auth." : "Aucune session distante n’existe pour cet utilisateur simulé.", "info"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"><LockKeyhole size={14} /> Révoquer les sessions</button>
                          <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                          <button type="button" onClick={() => toggleStatus(user)} disabled={backendActive && !canManageUsers} className={cn("flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40", user.status === "Désactivé" ? "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10" : "text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10")}>{user.status === "Désactivé" ? <UserCheck size={14} /> : <X size={14} />}{user.status === "Désactivé" ? "Réactiver l’accès" : "Désactiver immédiatement"}</button>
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
        title={backendActive ? "Créer un accès" : "Inviter un utilisateur"}
        description={backendActive ? "Les comptes sont créés dans Supabase Auth, puis administrés ici." : "Un lien d’activation sécurisé et une authentification à deux facteurs seront requis."}
        size="md"
        footer={backendActive
          ? <Button variant="primary" onClick={() => setInviteOpen(false)}>J’ai compris</Button>
          : <><Button variant="secondary" onClick={() => setInviteOpen(false)}>Annuler</Button><Button variant="primary" onClick={invite}><Mail size={15} /> Simuler l’invitation</Button></>}
      >
        {backendActive ? (
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex items-start gap-3 rounded-2xl border border-brand-100 bg-brand-50/60 p-4 dark:border-brand-500/20 dark:bg-brand-400/[0.06]"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-700 dark:text-brand-300" /><div><p className="text-xs font-semibold text-brand-950 dark:text-brand-100">Création sécurisée hors navigateur</p><p className="mt-1 text-[11px] leading-relaxed text-brand-800/80 dark:text-brand-300/70">Dans Supabase Auth, créez l’utilisateur avec son e-mail professionnel. Son profil apparaîtra automatiquement dans cet annuaire, avec le rôle Collaborateur par défaut. Vous pourrez ensuite lui attribuer un rôle et un service depuis le menu d’actions.</p></div></div>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">Les inscriptions publiques sont désactivées. Aucun mot de passe n’est stocké dans ArchiDoc.</p>
          </div>
        ) : (
          <div className="space-y-4 p-5 sm:p-6">
            <Field label="Nom complet" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. : Aissatou Diallo" autoFocus /></Field>
            <Field label="Adresse e-mail professionnelle" required><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom.nom@entreprise.gn" /></Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Rôle"><Select value={role} onChange={(e) => setRole(e.target.value)}>{roleOptions.map((r) => <option key={r.key}>{r.label}</option>)}</Select></Field>
              <Field label="Service"><Select value={department} onChange={(e) => setDepartment(e.target.value as Department)}>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-brand-50/70 p-3.5 text-[11px] leading-relaxed text-brand-800 dark:bg-brand-400/[0.07] dark:text-brand-300"><ShieldCheck size={16} className="mt-0.5 shrink-0" /><p>Mode démonstration : aucune invitation réelle n’est envoyée. Les droits seront limités au service <strong>{department}</strong>.</p></div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Modifier les habilitations"
        description={editing ? `${editing.name} · ${editing.email}` : undefined}
        size="md"
        footer={<><Button variant="secondary" onClick={() => setEditing(null)} disabled={savingAccess}>Annuler</Button><Button variant="primary" onClick={saveAccess} disabled={savingAccess || (backendActive && !canManageUsers)}>{savingAccess ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />} Enregistrer</Button></>}
      >
        <div className="space-y-4 p-5 sm:p-6">
          <Field label="Rôle"><Select value={editRole} onChange={(e) => setEditRole(e.target.value)}>{roleOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}</Select></Field>
          <Field label="Service"><Select value={editDepartment} onChange={(e) => setEditDepartment(e.target.value as Department | "")}><option value="">Non affecté</option>{DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}</Select></Field>
          {backendActive && !canManageUsers && <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">Seul un administrateur peut enregistrer ces modifications.</p>}
        </div>
      </Modal>
    </div>
  );
}
