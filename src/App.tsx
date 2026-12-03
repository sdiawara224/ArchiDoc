import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Database, Loader2, Share2, ShieldCheck, Sparkles, X } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Dashboard from "@/components/Dashboard";
import DocumentsView from "@/components/DocumentsView";
import ContractsView from "@/components/ContractsView";
import CalendarView from "@/components/CalendarView";
import AlertsView from "@/components/AlertsView";
import WorkflowsView from "@/components/WorkflowsView";
import ClassificationView from "@/components/ClassificationView";
import ReportsView from "@/components/ReportsView";
import AuditView from "@/components/AuditView";
import UsersView from "@/components/UsersView";
import SettingsView from "@/components/SettingsView";
import SearchPalette from "@/components/SearchPalette";
import AuthScreen from "@/components/AuthScreen";
import { ContractDetails, DocumentDetails } from "@/components/Details";
import { NewContractModal, NewDocumentModal } from "@/components/Forms";
import {
  Badge,
  Button,
  Checkbox,
  Field,
  Input,
  Modal,
  Toasts,
  downloadBlob,
  type ToastKind,
  type ToastMessage,
} from "@/components/ui";
import {
  CURRENT_USER,
  INITIAL_ALERTS,
  INITIAL_AUDIT,
  INITIAL_CONTRACTS,
  INITIAL_DOCUMENTS,
  ROLE_LABELS,
  fmtBytes,
  fmtDate,
  type AlertItem,
  type ArchiveDocument,
  type AuditEntry,
  type Contract,
  type View,
} from "@/lib/archidoc";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { uid } from "@/lib/crypto";
import {
  appendAudit,
  fetchProfile,
  getSession,
  loadBackendData,
  persistAlertTreatment,
  persistAllAlertsTreated,
  persistContract,
  persistDocument,
  seedBackendDemo,
  signedDownloadUrl,
  signOut,
  type Profile,
} from "@/lib/backend";

function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Une erreur inattendue est survenue.";
}

export default function App() {
  const [view, setView] = useState<View>("dashboard");
  const [dark, setDark] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem("archidoc-theme");
      if (stored) return stored === "dark";
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    } catch {
      return false;
    }
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [demoMode, setDemoMode] = useState(!isSupabaseConfigured);
  const [dataLoading, setDataLoading] = useState(false);
  const [seedBusy, setSeedBusy] = useState(false);
  const [seedHidden, setSeedHidden] = useState(false);
  const [documents, setDocuments] = useState<ArchiveDocument[]>(() => isSupabaseConfigured ? [] : loadState("archidoc-documents-v1", INITIAL_DOCUMENTS));
  const [contracts, setContracts] = useState<Contract[]>(() => isSupabaseConfigured ? [] : loadState("archidoc-contracts-v1", INITIAL_CONTRACTS));
  const [alerts, setAlerts] = useState<AlertItem[]>(() => isSupabaseConfigured ? [] : loadState("archidoc-alerts-v1", INITIAL_ALERTS));
  const [audit, setAudit] = useState<AuditEntry[]>(() => isSupabaseConfigured ? [] : loadState("archidoc-audit-v1", INITIAL_AUDIT));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [newDocumentOpen, setNewDocumentOpen] = useState(false);
  const [newContractOpen, setNewContractOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<ArchiveDocument | null>(null);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [shareDocument, setShareDocument] = useState<ArchiveDocument | null>(null);

  const backendActive = isSupabaseConfigured && !demoMode && Boolean(session);

  const notify = useCallback((title: string, description?: string, kind: ToastKind = "info") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, kind }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((toast) => toast.id !== id)), 5200);
  }, []);

  const activeUser = backendActive && session
    ? {
        name: profile?.fullName ?? session.user.email ?? "Utilisateur",
        firstName: (profile?.fullName ?? session.user.email ?? "Utilisateur").split(" ")[0],
        email: profile?.email ?? session.user.email ?? "",
        role: profile ? (ROLE_LABELS[profile.role] ?? profile.role) : "Profil en cours de chargement",
        initials: profile?.initials ?? (session.user.email?.slice(0, 2).toUpperCase() || "AD"),
      }
    : CURRENT_USER;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try { localStorage.setItem("archidoc-theme", dark ? "dark" : "light"); } catch { /* stockage indisponible */ }
  }, [dark]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let mounted = true;

    getSession()
      .then(async (current) => {
        if (!mounted) return;
        setSession(current);
        if (current) {
          try {
            const currentProfile = await fetchProfile(current.user.id);
            if (mounted) setProfile(currentProfile);
          } catch { /* profil créé au premier accès */ }
        }
        if (mounted) setAuthReady(true);
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });

    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (!mounted) return;
      setSession(next);
      if (next) {
        if (event === "SIGNED_IN") setDemoMode(false);
        fetchProfile(next.user.id)
          .then((nextProfile) => { if (mounted) setProfile(nextProfile); })
          .catch(() => undefined);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!backendActive || !session) return;
    let cancelled = false;
    setDataLoading(true);
    loadBackendData()
      .then((data) => {
        if (cancelled) return;
        setDocuments(data.documents);
        setContracts(data.contracts);
        setAlerts(data.alerts);
        setAudit(data.audit);
      })
      .catch((error) => {
        if (!cancelled) notify("Chargement impossible", errorMessage(error), "error");
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });
    return () => { cancelled = true; };
  }, [backendActive, session, notify]);

  useEffect(() => {
    if (isSupabaseConfigured && !demoMode) return;
    setDocuments(loadState("archidoc-documents-v1", INITIAL_DOCUMENTS));
    setContracts(loadState("archidoc-contracts-v1", INITIAL_CONTRACTS));
    setAlerts(loadState("archidoc-alerts-v1", INITIAL_ALERTS));
    setAudit(loadState("archidoc-audit-v1", INITIAL_AUDIT));
  }, [demoMode]);

  useEffect(() => {
    if (backendActive) return;
    try { localStorage.setItem("archidoc-documents-v1", JSON.stringify(documents)); } catch { /* stockage indisponible */ }
  }, [documents, backendActive]);
  useEffect(() => {
    if (backendActive) return;
    try { localStorage.setItem("archidoc-contracts-v1", JSON.stringify(contracts)); } catch { /* stockage indisponible */ }
  }, [contracts, backendActive]);
  useEffect(() => {
    if (backendActive) return;
    try { localStorage.setItem("archidoc-alerts-v1", JSON.stringify(alerts)); } catch { /* stockage indisponible */ }
  }, [alerts, backendActive]);
  useEffect(() => {
    if (backendActive) return;
    try { localStorage.setItem("archidoc-audit-v1", JSON.stringify(audit)); } catch { /* stockage indisponible */ }
  }, [audit, backendActive]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLocaleLowerCase("fr") === "k") {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const addAudit = useCallback((action: AuditEntry["action"], target: string, targetRef: string) => {
    const entry: AuditEntry = {
      id: uid(),
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action,
      target,
      targetRef,
      ip: "197.149.22.10",
      result: "Succès",
    };
    setAudit((prev) => [entry, ...prev].slice(0, 250));
    if (backendActive && session) {
      void appendAudit(entry, session.user.id).catch(() => undefined);
    }
  }, [activeUser.name, activeUser.role, backendActive, session]);

  const openDocument = useCallback((doc: ArchiveDocument) => {
    setSelectedContract(null);
    setSelectedDocument(doc);
    addAudit("Consultation", doc.title, doc.reference);
  }, [addAudit]);

  const openContract = useCallback((contract: Contract) => {
    setSelectedDocument(null);
    setSelectedContract(contract);
    addAudit("Consultation", contract.title, contract.reference);
  }, [addAudit]);

  const downloadDocument = useCallback(async (doc: ArchiveDocument) => {
    if (backendActive && doc.storagePath) {
      try {
        const url = await signedDownloadUrl(doc.storagePath);
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener";
        link.download = doc.title;
        document.body.appendChild(link);
        link.click();
        link.remove();
        addAudit("Téléchargement", doc.title, doc.reference);
        notify("Téléchargement journalisé", `${doc.reference} · Fichier original · Empreinte ${doc.hash.slice(0, 12)}…`, "success");
      } catch (error) {
        notify("Téléchargement impossible", errorMessage(error), "error");
      }
      return;
    }

    const content = [
      "ARCHIDOC — COPIE DE CONSULTATION",
      "================================",
      `Référence : ${doc.reference}`,
      `Titre : ${doc.title}`,
      `Type : ${doc.type}`,
      `Service : ${doc.department}`,
      `Date : ${fmtDate(doc.date)}`,
      `Auteur : ${doc.author}`,
      `Tiers : ${doc.party}`,
      `Confidentialité : ${doc.confidentiality}`,
      `Conservation : ${doc.retention}`,
      `Cycle de vie : ${doc.lifecycle}`,
      `Version : ${doc.version}`,
      `Format : ${doc.format}`,
      `Taille : ${fmtBytes(doc.size)}`,
      `Empreinte SHA-256 : ${doc.hash}`,
      "",
      `Téléchargé par ${activeUser.name} le ${new Date().toLocaleString("fr-FR")}.`,
      "Ce fichier de démonstration représente la copie archivistique. Le binaire original est conservé dans le stockage sécurisé.",
    ].join("\n");
    downloadBlob(content, `${doc.reference}-copie.txt`);
    addAudit("Téléchargement", doc.title, doc.reference);
    notify("Téléchargement journalisé", `${doc.reference} · ${fmtBytes(doc.size)} · Empreinte incluse.`, "success");
  }, [activeUser.name, addAudit, backendActive, notify]);

  const shareDoc = useCallback((doc: ArchiveDocument) => {
    setShareDocument(doc);
    addAudit("Partage", doc.title, doc.reference);
  }, [addAudit]);

  const markAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.map((alert) => alert.id === id ? { ...alert, treated: true } : alert));
    if (backendActive) {
      void persistAlertTreatment(id, true).catch((error) => notify("Synchronisation impossible", errorMessage(error), "error"));
    }
    const alert = alerts.find((a) => a.id === id);
    const contract = contracts.find((c) => c.id === alert?.contractId);
    if (contract) addAudit("Modification", `Alerte traitée — ${contract.title}`, contract.reference);
  }, [alerts, backendActive, contracts, addAudit, notify]);

  const markAllAlerts = useCallback(() => {
    setAlerts((prev) => prev.map((alert) => ({ ...alert, treated: true })));
    if (backendActive) {
      void persistAllAlertsTreated().catch((error) => notify("Synchronisation impossible", errorMessage(error), "error"));
    }
    addAudit("Modification", "Traitement groupé des alertes", "ALERTES");
    notify("Alertes traitées", "Toutes les alertes ont été marquées comme traitées.", "success");
  }, [addAudit, backendActive, notify]);

  const createDocument = useCallback(async (doc: ArchiveDocument, file?: File) => {
    let saved = doc;
    if (backendActive && session) {
      saved = await persistDocument(doc, session.user.id, file);
    }
    setDocuments((prev) => [saved, ...prev]);
    addAudit("Création", saved.title, saved.reference);
    setSelectedDocument(saved);
  }, [addAudit, backendActive, session]);

  const createContract = useCallback(async (contract: Contract) => {
    if (backendActive && session) {
      await persistContract(contract, session.user.id);
    }
    setContracts((prev) => [contract, ...prev]);
    addAudit("Création", contract.title, contract.reference);
    setSelectedContract(contract);
  }, [addAudit, backendActive, session]);

  const updateContract = useCallback((updated: Contract) => {
    setContracts((prev) => prev.map((contract) => contract.id === updated.id ? updated : contract));
    setSelectedContract(updated);
    addAudit("Modification", updated.title, updated.reference);
    if (backendActive && session) {
      void persistContract(updated, session.user.id).catch((error) => notify("Synchronisation impossible", errorMessage(error), "error"));
    }
  }, [addAudit, backendActive, notify, session]);

  const resetData = useCallback(() => {
    if (backendActive) {
      notify("Action non disponible", "La réinitialisation distante est désactivée pour protéger les archives.", "warning");
      return;
    }
    try {
      ["archidoc-documents-v1", "archidoc-contracts-v1", "archidoc-alerts-v1", "archidoc-audit-v1", "archidoc-settings"].forEach((key) => localStorage.removeItem(key));
    } catch { /* stockage indisponible */ }
    setDocuments(INITIAL_DOCUMENTS);
    setContracts(INITIAL_CONTRACTS);
    setAlerts(INITIAL_ALERTS);
    setAudit(INITIAL_AUDIT);
    setSelectedDocument(null);
    setSelectedContract(null);
    notify("Données réinitialisées", "Le jeu de démonstration a été restauré.", "success");
  }, [backendActive, notify]);

  const importDemoData = useCallback(async () => {
    if (!backendActive || !session) return;
    setSeedBusy(true);
    try {
      const counts = await seedBackendDemo(session.user.id);
      const data = await loadBackendData();
      setDocuments(data.documents);
      setContracts(data.contracts);
      setAlerts(data.alerts);
      setAudit(data.audit);
      setSeedHidden(true);
      notify("Données de démonstration importées", `${counts.documents} documents, ${counts.contracts} contrats et ${counts.alerts} alertes.`, "success");
    } catch (error) {
      notify("Import impossible", errorMessage(error), "error");
    } finally {
      setSeedBusy(false);
    }
  }, [backendActive, notify, session]);

  const handleSignOut = useCallback(async () => {
    if (session) {
      try {
        await signOut();
      } catch (error) {
        notify("Déconnexion impossible", errorMessage(error), "error");
        return;
      }
    }
    setProfile(null);
    setSession(null);
    setDemoMode(!isSupabaseConfigured);
  }, [notify, session]);

  const unreadAlerts = alerts.filter((alert) => !alert.treated).length;
  const selectedContractFresh = useMemo(() => selectedContract ? contracts.find((c) => c.id === selectedContract.id) ?? selectedContract : null, [contracts, selectedContract]);

  const navigate = (next: View) => {
    setView(next);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (isSupabaseConfigured && !authReady) {
    return (
      <div className="page-bg flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-xl shadow-indigo-600/25"><Database size={26} /></span>
          <Loader2 size={22} className="animate-spin text-indigo-500" />
          <p className="text-xs font-medium text-slate-500">Connexion à l’espace sécurisé…</p>
        </div>
      </div>
    );
  }

  if (isSupabaseConfigured && !demoMode && !session) {
    return <AuthScreen onAuthenticated={() => setDemoMode(false)} onDemo={() => setDemoMode(true)} />;
  }

  return (
    <div className="page-bg min-h-screen font-sans text-slate-800 dark:text-slate-200">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} view={view} onNavigate={navigate} alertCount={unreadAlerts} />

      <div className="lg:pl-[270px]">
        <Header
          view={view}
          dark={dark}
          onToggleTheme={() => setDark((value) => !value)}
          onOpenMenu={() => setSidebarOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onNewDocument={() => setNewDocumentOpen(true)}
          onNewContract={() => setNewContractOpen(true)}
          alerts={alerts}
          contracts={contracts}
          onMarkAlert={markAlert}
          onMarkAllAlerts={markAllAlerts}
          onOpenContract={openContract}
          onNavigate={navigate}
          onToast={notify}
          user={activeUser}
          onSignOut={isSupabaseConfigured ? handleSignOut : undefined}
          backendActive={backendActive}
        />

        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {backendActive && dataLoading && (
            <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-2.5 text-[11px] font-medium text-indigo-700 dark:border-indigo-500/20 dark:bg-indigo-500/[0.07] dark:text-indigo-300">
              <Loader2 size={14} className="animate-spin" /> Synchronisation avec Supabase…
            </div>
          )}

          {backendActive && profile?.role === "admin" && !dataLoading && !seedHidden && documents.length === 0 && contracts.length === 0 && (
            <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50 p-4 dark:border-indigo-500/25 dark:from-indigo-500/[0.08] dark:to-violet-500/[0.06] sm:flex-row sm:items-center">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-300"><Database size={19} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-indigo-950 dark:text-indigo-100">Votre espace Supabase est prêt</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-indigo-700/80 dark:text-indigo-300/70">Importez le jeu de démonstration pour retrouver les documents, contrats, alertes et journaux déjà préparés.</p>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="primary" onClick={importDemoData} disabled={seedBusy}>
                  {seedBusy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Importer les données
                </Button>
                <button type="button" onClick={() => setSeedHidden(true)} className="flex h-8 w-8 items-center justify-center rounded-lg text-indigo-400 hover:bg-white/70 hover:text-indigo-700 dark:hover:bg-slate-800" aria-label="Masquer"><X size={15} /></button>
              </div>
            </div>
          )}

          <div key={view} className="animate-fade-in">
            {view === "dashboard" && (
              <Dashboard
                documents={documents}
                contracts={contracts}
                alerts={alerts}
                onOpenDocument={openDocument}
                onOpenContract={openContract}
                onNavigate={navigate}
                onSearch={() => setSearchOpen(true)}
                onNewDocument={() => setNewDocumentOpen(true)}
                onNewContract={() => setNewContractOpen(true)}
                onDownloadDocument={downloadDocument}
                onMarkAlert={markAlert}
              />
            )}
            {view === "documents" && <DocumentsView documents={documents} onOpenDocument={openDocument} onDownloadDocument={downloadDocument} onNewDocument={() => setNewDocumentOpen(true)} onShareDocument={shareDoc} onToast={notify} />}
            {view === "contracts" && <ContractsView contracts={contracts} onOpenContract={openContract} onNewContract={() => setNewContractOpen(true)} onToast={notify} />}
            {view === "calendar" && <CalendarView contracts={contracts} onOpenContract={openContract} onNewContract={() => setNewContractOpen(true)} onToast={notify} />}
            {view === "alerts" && <AlertsView alerts={alerts} contracts={contracts} onMarkAlert={markAlert} onMarkAllAlerts={markAllAlerts} onOpenContract={openContract} onNavigate={navigate} onToast={notify} />}
            {view === "workflows" && <WorkflowsView onToast={notify} />}
            {view === "classification" && <ClassificationView onToast={notify} />}
            {view === "reports" && <ReportsView documents={documents} contracts={contracts} audit={audit} onToast={notify} />}
            {view === "audit" && <AuditView entries={audit} onToast={notify} />}
            {view === "users" && <UsersView onToast={notify} />}
            {view === "settings" && <SettingsView onToast={notify} onResetData={resetData} />}
          </div>
        </main>
      </div>

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} documents={documents} contracts={contracts} onOpenDocument={openDocument} onOpenContract={openContract} />
      <NewDocumentModal open={newDocumentOpen} onClose={() => setNewDocumentOpen(false)} onCreate={createDocument} onToast={notify} />
      <NewContractModal open={newContractOpen} onClose={() => setNewContractOpen(false)} onCreate={createContract} onToast={notify} />
      <DocumentDetails document={selectedDocument} contract={selectedDocument?.contractId ? contracts.find((c) => c.id === selectedDocument.contractId) : undefined} onClose={() => setSelectedDocument(null)} onDownload={downloadDocument} onShare={shareDoc} onOpenContract={openContract} onToast={notify} />
      <ContractDetails contract={selectedContractFresh} documents={documents} alerts={alerts} onClose={() => setSelectedContract(null)} onOpenDocument={openDocument} onUpdateContract={updateContract} onMarkAlert={markAlert} onToast={notify} />
      {shareDocument && <ShareDialog document={shareDocument} onClose={() => setShareDocument(null)} onToast={notify} />}
      <Toasts toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((toast) => toast.id !== id))} />
    </div>
  );
}

function ShareDialog({ document, onClose, onToast }: { document: ArchiveDocument; onClose: () => void; onToast: (title: string, description?: string, kind?: ToastKind) => void }) {
  const [password, setPassword] = useState(true);
  const [download, setDownload] = useState(false);
  const [expiry, setExpiry] = useState("7");
  const [link] = useState(() => `https://archidoc.entreprise.gn/s/${document.id}-${Math.random().toString(36).slice(2, 9)}`);

  const copy = () => {
    navigator.clipboard?.writeText(link);
    onToast("Lien copié", "Le partage est protégé et son accès sera journalisé.", "success");
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Partage sécurisé"
      description="Créez un lien temporaire. Le mot de passe doit être transmis par un canal séparé."
      size="md"
      footer={<><Button variant="secondary" onClick={onClose}>Fermer</Button><Button variant="primary" onClick={copy}><Copy size={15} /> Copier le lien</Button></>}
    >
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><Share2 size={19} /></span><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{document.title}</p><p className="mt-0.5 font-mono text-[9.5px] text-slate-400">{document.reference}</p></div><Badge tone="amber" className="ml-auto">{document.confidentiality}</Badge></div>
        <Field label="Lien de partage"><div className="flex gap-2"><Input readOnly value={link} className="font-mono !text-[10px]" /><Button variant="secondary" size="icon" onClick={copy} aria-label="Copier"><Copy size={15} /></Button></div></Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Expiration du lien"><select value={expiry} onChange={(e) => setExpiry(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] dark:border-slate-700 dark:bg-slate-900"><option value="1">24 heures</option><option value="7">7 jours</option><option value="30">30 jours</option></select></Field>
          <Field label="Niveau d’accès"><Input readOnly value={download ? "Lecture + téléchargement" : "Lecture seule"} /></Field>
        </div>
        <div className="rounded-2xl border border-slate-200 px-3 py-2 dark:border-slate-700">
          <Checkbox checked={password} onChange={setPassword} label="Exiger un mot de passe" description="Un code à usage unique sera généré" />
          <Checkbox checked={download} onChange={setDownload} label="Autoriser le téléchargement" description="Sinon, consultation dans la visionneuse uniquement" />
        </div>
        <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50/70 p-3.5 text-[10.5px] leading-relaxed text-emerald-700 dark:bg-emerald-500/[0.06] dark:text-emerald-300"><ShieldCheck size={15} className="mt-0.5 shrink-0" /><p>Chaque ouverture sera journalisée avec l’adresse IP et l’horodatage. Le lien pourra être révoqué à tout moment.</p></div>
      </div>
    </Modal>
  );
}