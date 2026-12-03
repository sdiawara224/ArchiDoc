import { useRef, useState } from "react";
import {
  Archive,
  BellRing,
  Building2,
  CheckCircle2,
  DatabaseBackup,
  FileCheck2,
  Fingerprint,
  Globe2,
  HardDrive,
  Link2,
  LockKeyhole,
  Mail,
  RefreshCw,
  Save,
  Server,
  Settings2,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Webhook,
} from "lucide-react";
import { Badge, Button, Checkbox, Field, Input, PageHeader, Select, Toggle } from "@/components/ui";
import { cn } from "@/lib/archidoc";

interface SettingsViewProps {
  backendActive: boolean;
  onToast: (title: string, description?: string, kind?: "success" | "error" | "info" | "warning") => void;
  onResetData: () => void;
}

type SettingsTab = "general" | "security" | "archive" | "notifications" | "integrations" | "backup";

const DEFAULT_SETTINGS = {
  organization: "Entreprise",
  workspace: "entreprise-conakry",
  country: "Guinée",
  city: "Conakry",
  language: "fr",
  timezone: "Africa/Conakry",
  currency: "GNF",
  numbering: "[SERV]-[TYPE]-[ANNÉE]-[SÉQ]",
  twoFactor: true,
  passwordPolicy: "strong",
  scanQuality: "300",
  trashRetention: "30",
  escalationDelay: "5",
  escalationTarget: "manager",
  sso: true,
  sessionTimeout: "30",
  ocr: true,
  pdfa: true,
  duplicates: true,
  barcode: true,
  mobile: true,
  emailAlerts: true,
  smsAlerts: false,
  whatsappAlerts: false,
  digest: true,
  backup: true,
  offsite: true,
  legalHold: true,
  french: true,
  english: true,
};

function loadSettings(): typeof DEFAULT_SETTINGS {
  try {
    const saved = JSON.parse(localStorage.getItem("archidoc-settings") ?? "null") as Partial<typeof DEFAULT_SETTINGS> | null;
    if (saved && typeof saved === "object") return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    // stockage indisponible ou JSON invalide
  }
  return DEFAULT_SETTINGS;
}

const tabs: { id: SettingsTab; label: string; icon: typeof Settings2; description: string }[] = [
  { id: "general", label: "Général", icon: Building2, description: "Organisation et préférences" },
  { id: "security", label: "Sécurité & accès", icon: ShieldCheck, description: "SSO, 2FA et sessions" },
  { id: "archive", label: "Archivage & OCR", icon: Archive, description: "Capture et conservation" },
  { id: "notifications", label: "Notifications", icon: BellRing, description: "Alertes et escalade" },
  { id: "integrations", label: "Intégrations & API", icon: Webhook, description: "Annuaire, ERP, signature" },
  { id: "backup", label: "Sauvegarde & reprise", icon: DatabaseBackup, description: "PRA et restauration" },
];

export default function SettingsView({ backendActive, onToast, onResetData }: SettingsViewProps) {
  const [tab, setTab] = useState<SettingsTab>("general");
  const [settings, setSettings] = useState(loadSettings);
  const [logo, setLogo] = useState(() => {
    try { return localStorage.getItem("archidoc-logo") ?? ""; } catch { return ""; }
  });
  const logoInputRef = useRef<HTMLInputElement>(null);
  const set = (key: keyof typeof settings, value: boolean | string) => setSettings((prev) => ({ ...prev, [key]: value }));

  const save = () => {
    try {
      localStorage.setItem("archidoc-settings", JSON.stringify(settings));
      window.dispatchEvent(new Event("archidoc-branding-changed"));
      onToast("Paramètres enregistrés", backendActive ? "Les préférences locales ont été conservées. Les politiques Supabase doivent être configurées séparément." : "La configuration de démonstration a été conservée dans ce navigateur.", "success");
    } catch {
      onToast("Enregistrement impossible", "Le stockage local n’est pas disponible.", "error");
    }
  };

  const uploadLogo = (file: File | null) => {
    if (!file) return;
    if (!["image/png", "image/svg+xml", "image/jpeg", "image/webp"].includes(file.type)) {
      onToast("Format non pris en charge", "Utilisez une image PNG, SVG, JPEG ou WebP.", "error");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onToast("Logo trop volumineux", "La taille maximale est de 2 Mo.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      try {
        localStorage.setItem("archidoc-logo", result);
        setLogo(result);
        window.dispatchEvent(new Event("archidoc-branding-changed"));
        onToast("Logo mis à jour", "L’image est conservée dans ce navigateur.", "success");
      } catch {
        onToast("Enregistrement impossible", "Le stockage local est saturé ou indisponible.", "error");
      }
    };
    reader.onerror = () => onToast("Lecture impossible", "Le fichier image n’a pas pu être lu.", "error");
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    try { localStorage.removeItem("archidoc-logo"); } catch { /* stockage indisponible */ }
    setLogo("");
    window.dispatchEvent(new Event("archidoc-branding-changed"));
    onToast("Logo retiré", "Le monogramme par défaut est de nouveau affiché.", "info");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Configuration"
        title="Paramètres"
        description="Configurez la sécurité, la capture, la conservation, les alertes et les connexions de votre plateforme."
        actions={<Button variant="primary" onClick={save}><Save size={16} /> Enregistrer les modifications</Button>}
      />

      {backendActive && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/70 bg-amber-50/60 p-4 text-[11px] leading-relaxed text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/[0.06] dark:text-amber-200">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" />
          <p>Les préférences de cette page sont locales au navigateur. Les politiques 2FA, SSO, sauvegarde et connecteurs doivent être appliquées dans Supabase ou votre infrastructure.</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav className="card h-fit overflow-hidden p-2" aria-label="Sections des paramètres">
          <div className="flex gap-1 overflow-x-auto lg:block lg:space-y-1">
            {tabs.map((item) => (
              <button key={item.id} type="button" onClick={() => setTab(item.id)} className={cn("flex min-w-[200px] items-center gap-3 rounded-xl p-3 text-left transition-colors lg:w-full", tab === item.id ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300" : "text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/50")}>
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", tab === item.id ? "bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-300" : "bg-slate-100 text-slate-400 dark:bg-slate-800")}><item.icon size={17} /></span>
                <span className="min-w-0"><span className="block text-xs font-semibold">{item.label}</span><span className="mt-0.5 hidden truncate text-[9.5px] opacity-70 lg:block">{item.description}</span></span>
              </button>
            ))}
          </div>
        </nav>

        <section className="card min-h-[560px] overflow-hidden">
          {tab === "general" && (
            <div className="animate-fade-in">
              <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6"><h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Organisation & préférences</h2><p className="mt-0.5 text-[11px] text-slate-400">Informations utilisées dans les en-têtes, rapports et exports.</p></div>
              <div className="space-y-5 p-5 sm:p-6">
                <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
                  {logo ? <img src={logo} alt="Logo de l’organisation" className="h-14 w-14 rounded-2xl bg-white object-contain p-1 shadow-lg shadow-indigo-500/10" /> : <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-black text-white shadow-lg shadow-indigo-500/20">EN</span>}
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Logo de l’organisation</p>
                    <p className="mt-0.5 text-[10.5px] text-slate-400">PNG, SVG, JPEG ou WebP · 2 Mo maximum</p>
                    <input ref={logoInputRef} type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" className="hidden" onChange={(e) => { uploadLogo(e.target.files?.[0] ?? null); e.target.value = ""; }} />
                    <div className="mt-2 flex gap-2"><Button size="sm" variant="secondary" onClick={() => logoInputRef.current?.click()}><UploadCloud size={13} /> {logo ? "Remplacer" : "Ajouter le logo"}</Button>{logo && <Button size="sm" variant="ghost" onClick={removeLogo}>Retirer</Button>}</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Nom de l’organisation" required><Input value={settings.organization} onChange={(e) => set("organization", e.target.value)} /></Field>
                  <Field label="Identifiant de l’espace"><Input value={settings.workspace} onChange={(e) => set("workspace", e.target.value)} /></Field>
                  <Field label="Pays"><Input value={settings.country} onChange={(e) => set("country", e.target.value)} /></Field>
                  <Field label="Ville"><Input value={settings.city} onChange={(e) => set("city", e.target.value)} /></Field>
                  <Field label="Langue de l’interface"><Select value={settings.language} onChange={(e) => set("language", e.target.value)}><option value="fr">Français</option><option value="en">English</option></Select></Field>
                  <Field label="Fuseau horaire"><Select value={settings.timezone} onChange={(e) => set("timezone", e.target.value)}><option value="Africa/Conakry">Africa/Conakry (GMT)</option><option value="Africa/Abidjan">Africa/Abidjan (GMT)</option><option value="Europe/Paris">Europe/Paris</option></Select></Field>
                  <Field label="Devise principale"><Select value={settings.currency} onChange={(e) => set("currency", e.target.value)}><option value="GNF">Franc guinéen (GNF)</option><option value="EUR">Euro (EUR)</option><option value="USD">Dollar US (USD)</option></Select></Field>
                  <Field label="Format de numérotation"><Input value={settings.numbering} onChange={(e) => set("numbering", e.target.value)} className="font-mono" /><p className="mt-1.5 font-mono text-[10px] text-indigo-500">Exemple : JUR-CTR-{new Date().getFullYear()}-0001</p></Field>
                </div>
              </div>
            </div>
          )}

          {tab === "security" && (
            <div className="animate-fade-in">
              <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6"><h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Sécurité & contrôle d’accès</h2><p className="mt-0.5 text-[11px] text-slate-400">Authentification, sessions et principe du moindre privilège.</p></div>
              <div className="space-y-5 p-5 sm:p-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[{ icon: ShieldCheck, label: "Connexions 2FA", value: "—" }, { icon: LockKeyhole, label: "Sessions actives", value: "—" }, { icon: Fingerprint, label: "Empreintes valides", value: "—" }].map((s) => <div key={s.label} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/50"><s.icon size={18} className="text-emerald-500" /><div><p className="text-sm font-bold text-slate-800 dark:text-slate-100">{s.value}</p><p className="text-[9.5px] text-slate-400">{s.label}</p></div></div>)}
                </div>
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4 dark:divide-slate-800 dark:border-slate-700">
                  <Toggle checked={settings.twoFactor} onChange={(v) => set("twoFactor", v)} label="Authentification à deux facteurs obligatoire" description="Application d’authentification ou SMS pour tous les utilisateurs" />
                  <Toggle checked={settings.sso} onChange={(v) => set("sso", v)} label="Connexion unique (SSO)" description="SAML 2.0 / OpenID Connect avec l’annuaire de l’organisation" />
                  <Toggle checked={settings.legalHold} onChange={(v) => set("legalHold", v)} label="Gel juridique prioritaire" description="Bloque toute destruction, y compris en fin de durée de conservation" />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Expiration de session" hint="Déconnexion après inactivité"><Select value={settings.sessionTimeout} onChange={(e) => set("sessionTimeout", e.target.value)}><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60">1 heure</option><option value="240">4 heures</option></Select></Field>
                  <Field label="Niveau minimal de mot de passe"><Select value={settings.passwordPolicy} onChange={(e) => set("passwordPolicy", e.target.value)}><option value="strong">Fort · 12 caractères minimum</option><option value="very-strong">Très fort · 16 caractères minimum</option></Select></Field>
                </div>
                <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/[0.05]"><div className="flex items-start gap-3"><ShieldCheck size={19} className="shrink-0 text-emerald-600 dark:text-emerald-400" /><div><p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">Chiffrement de la plateforme</p><p className="mt-1 text-[11px] leading-relaxed text-emerald-700/75 dark:text-emerald-300/65">Les protocoles de chiffrement et la rotation des clés doivent être vérifiés auprès de l’hébergeur.</p></div></div></div>
              </div>
            </div>
          )}

          {tab === "archive" && (
            <div className="animate-fade-in">
              <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6"><h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Capture, OCR & conservation</h2><p className="mt-0.5 text-[11px] text-slate-400">Règles appliquées aux nouveaux versements et à la numérisation.</p></div>
              <div className="space-y-5 p-5 sm:p-6">
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4 dark:divide-slate-800 dark:border-slate-700">
                  <Toggle checked={settings.ocr} onChange={(v) => set("ocr", v)} label="Reconnaissance de texte (OCR)" description="Indexation plein texte automatique des scans et images" />
                  <Toggle checked={settings.pdfa} onChange={(v) => set("pdfa", v)} label="Conversion PDF/A" description="Création d’un format de conservation conforme à l’archivage" />
                  <Toggle checked={settings.duplicates} onChange={(v) => set("duplicates", v)} label="Détection des doublons" description="Comparaison par empreinte SHA-256 et similarité documentaire" />
                  <Toggle checked={settings.barcode} onChange={(v) => set("barcode", v)} label="Séparation par code-barres / QR code" description="Séparation automatique des lots de numérisation" />
                  <Toggle checked={settings.mobile} onChange={(v) => set("mobile", v)} label="Dépôt depuis mobile" description="Capture photo, recadrage et envoi avec reprise sur connexion faible" />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div><span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">Langues OCR</span><div className="space-y-1 rounded-xl border border-slate-200 p-2 dark:border-slate-700"><Checkbox checked={settings.french} onChange={(v) => set("french", v)} label="Français" description="Modèle fra · prioritaire" /><Checkbox checked={settings.english} onChange={(v) => set("english", v)} label="Anglais" description="Modèle eng" /></div></div>
                  <div className="space-y-4"><Field label="Qualité de numérisation"><Select value={settings.scanQuality} onChange={(e) => set("scanQuality", e.target.value)}><option value="200">200 DPI · Rapide</option><option value="300">300 DPI · Recommandé</option><option value="400">400 DPI · Haute qualité</option></Select></Field><Field label="Durée de la corbeille" hint="Hors archives intermédiaires verrouillées"><Select value={settings.trashRetention} onChange={(e) => set("trashRetention", e.target.value)}><option value="30">30 jours</option><option value="60">60 jours</option></Select></Field></div>
                </div>
                <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><HardDrive size={19} /></span><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Stockage objet compatible S3</p><p className="mt-0.5 text-[10.5px] text-slate-400">La supervision de capacité et de réplication n’est pas connectée.</p></div><Badge tone="amber" dot>À connecter</Badge></div>
              </div>
            </div>
          )}

          {tab === "notifications" && (
            <div className="animate-fade-in">
              <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6"><h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Notifications & escalade</h2><p className="mt-0.5 text-[11px] text-slate-400">Paramètres par défaut, personnalisables pour chaque contrat.</p></div>
              <div className="space-y-5 p-5 sm:p-6">
                <div><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Délais avant préavis ou fin de contrat</p><div className="mt-3 grid grid-cols-4 gap-2">{[90, 60, 30, 7].map((d) => <div key={d} className="flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 py-3 text-sm font-bold text-indigo-700 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-300"><CheckCircle2 size={14} /> J-{d}</div>)}</div><p className="mt-2 text-[10.5px] text-slate-400">D’autres délais peuvent être ajoutés dans les règles avancées.</p></div>
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4 dark:divide-slate-800 dark:border-slate-700">
                  <Toggle checked={settings.emailAlerts} onChange={(v) => set("emailAlerts", v)} label="Notifications par e-mail" description="alertes@entreprise.gn · modèle personnalisable" />
                  <Toggle checked={settings.smsAlerts} onChange={(v) => set("smsAlerts", v)} label="Notifications par SMS" description="Option selon l’opérateur local" />
                  <Toggle checked={settings.whatsappAlerts} onChange={(v) => set("whatsappAlerts", v)} label="Notifications WhatsApp" description="Option via un fournisseur agréé" />
                  <Toggle checked={settings.digest} onChange={(v) => set("digest", v)} label="Résumé quotidien" description="Un récapitulatif des échéances chaque matin à 07:30" />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Field label="Délai avant escalade"><Select value={settings.escalationDelay} onChange={(e) => set("escalationDelay", e.target.value)}><option value="3">3 jours</option><option value="5">5 jours</option><option value="7">7 jours</option></Select></Field><Field label="Destinataire de l’escalade"><Select value={settings.escalationTarget} onChange={(e) => set("escalationTarget", e.target.value)}><option value="manager">Responsable de service</option><option value="director">Direction générale</option></Select></Field></div>
                <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50"><Mail size={18} className="text-indigo-500" /><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Adresse d’envoi</p><p className="mt-0.5 font-mono text-[10.5px] text-slate-400">no-reply@entreprise.gn</p></div><Badge tone="amber">À configurer</Badge></div>
              </div>
            </div>
          )}

          {tab === "integrations" && (
            <div className="animate-fade-in">
              <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6"><h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Intégrations & API</h2><p className="mt-0.5 text-[11px] text-slate-400">Connectez l’annuaire, la messagerie, la signature électronique et les systèmes métier.</p></div>
              <div className="space-y-3 p-5 sm:p-6">
                {[
                  { name: "Annuaire d’entreprise", description: "Active Directory / LDAP · synchronisation des comptes", icon: UsersIcon, status: "À connecter", detail: "Connecteur LDAP/AD requis" },
                  { name: "Messagerie", description: "Microsoft 365 / Google Workspace · capture des e-mails", icon: Mail, status: "À connecter", detail: "Connecteur de messagerie requis" },
                  { name: "Signature électronique", description: "Prestataire de signature · certificats et preuves", icon: FileCheck2, status: "À connecter", detail: "Prestataire et certificats à configurer" },
                  { name: "ERP & comptabilité", description: "Tiers, factures et pièces justificatives · interface seule", icon: Link2, status: "À connecter", detail: "Interface métier à définir" },
                  { name: "API ArchiDoc", description: "API REST documentée · webhooks et jetons d’accès", icon: Webhook, status: "À déployer", detail: "Aucun point d’accès public vérifié" },
                ].map((integration) => (
                  <div key={integration.name} className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-700 sm:flex-row sm:items-center">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><integration.icon size={19} /></span>
                    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{integration.name}</p><Badge tone="amber" className="px-2 py-0.5 text-[9px]">{integration.status}</Badge></div><p className="mt-1 text-[10.5px] text-slate-400">{integration.description}</p><p className="mt-0.5 text-[9.5px] text-slate-400">{integration.detail}</p></div>
                    <Button size="sm" variant="secondary" onClick={() => onToast(integration.name, "Ce connecteur reste à raccorder à votre système d’information.", "info")}>Configurer</Button>
                  </div>
                ))}
                <div className="rounded-2xl bg-slate-950 p-4 font-mono text-[10px] text-slate-300"><div className="flex items-center justify-between"><span className="text-slate-500">Point d’accès API</span><Badge tone="amber">Non déployée</Badge></div><p className="mt-2 text-slate-400">L’URL et les jetons seront définis après le déploiement de l’API.</p></div>
              </div>
            </div>
          )}

          {tab === "backup" && (
            <div className="animate-fade-in">
              <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6"><h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Sauvegarde & plan de reprise</h2><p className="mt-0.5 text-[11px] text-slate-400">Objectifs : perte de données maximale de 24 h et reprise sous 8 h.</p></div>
              <div className="space-y-5 p-5 sm:p-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[{ label: "Dernière sauvegarde", value: "—", detail: "Non supervisée", icon: CheckCircle2, color: "emerald" }, { label: "Perte maximale (RPO)", value: "24 h", detail: "Objectif à valider", icon: DatabaseBackup, color: "indigo" }, { label: "Reprise cible (RTO)", value: "8 h", detail: "Objectif à valider", icon: RefreshCw, color: "violet" }].map((s) => <div key={s.label} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><s.icon size={19} className={s.color === "emerald" ? "text-emerald-500" : s.color === "indigo" ? "text-indigo-500" : "text-violet-500"} /><p className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">{s.value}</p><p className="mt-0.5 text-[10.5px] font-medium text-slate-600 dark:text-slate-300">{s.label}</p><p className="mt-0.5 text-[9.5px] text-slate-400">{s.detail}</p></div>)}
                </div>
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4 dark:divide-slate-800 dark:border-slate-700">
                  <Toggle checked={settings.backup} onChange={(v) => set("backup", v)} label="Sauvegarde quotidienne automatique" description="Préférence de configuration · aucun ordonnanceur connecté" />
                  <Toggle checked={settings.offsite} onChange={(v) => set("offsite", v)} label="Copie chiffrée hors site" description="Préférence de configuration · stockage externe requis" />
                </div>
                <p className="rounded-xl bg-amber-50/70 px-3.5 py-2.5 text-[10.5px] leading-relaxed text-amber-700 dark:bg-amber-500/[0.07] dark:text-amber-300">Ces réglages ne déclenchent aucune sauvegarde tant qu’un stockage externe et un superviseur ne sont pas connectés.</p>
                <div className="overflow-hidden rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                  <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200">Historique des sauvegardes</div>
                  <p className="px-4 py-6 text-center text-[11px] text-slate-400">Aucune sauvegarde externalisée n’a encore été vérifiée.</p>
                </div>
                <div className="flex flex-col gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-500/15 dark:bg-indigo-500/[0.05] sm:flex-row sm:items-center"><Server size={20} className="shrink-0 text-indigo-500" /><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">Test de restauration</p><p className="mt-0.5 text-[10.5px] text-indigo-700/70 dark:text-indigo-300/60">Aucun test de restauration externalisé n’a encore été vérifié.</p></div><Button size="sm" variant="secondary" onClick={() => onToast("Test de restauration", "La planification nécessite un superviseur de sauvegarde connecté.", "info")}><RefreshCw size={14} /> Planifier un test</Button></div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/20 sm:px-6">
            <button type="button" onClick={onResetData} className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-400 hover:text-rose-500"><Trash2 size={13} /> Réinitialiser les données de démonstration</button>
            <Button variant="primary" onClick={save}><Save size={15} /> Enregistrer</Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function UsersIcon(props: { size?: number; className?: string }) {
  return <Globe2 {...props} />;
}
