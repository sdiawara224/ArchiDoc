import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Share2, ShieldCheck } from "lucide-react";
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
  fmtBytes,
  fmtDate,
  type AlertItem,
  type ArchiveDocument,
  type AuditEntry,
  type Contract,
  type View,
} from "@/lib/archidoc";

function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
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
  const [documents, setDocuments] = useState<ArchiveDocument[]>(() => loadState("archidoc-documents-v1", INITIAL_DOCUMENTS));
  const [contracts, setContracts] = useState<Contract[]>(() => loadState("archidoc-contracts-v1", INITIAL_CONTRACTS));
  const [alerts, setAlerts] = useState<AlertItem[]>(() => loadState("archidoc-alerts-v1", INITIAL_ALERTS));
  const [audit, setAudit] = useState<AuditEntry[]>(() => loadState("archidoc-audit-v1", INITIAL_AUDIT));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [newDocumentOpen, setNewDocumentOpen] = useState(false);
  const [newContractOpen, setNewContractOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<ArchiveDocument | null>(null);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [shareDocument, setShareDocument] = useState<ArchiveDocument | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try { localStorage.setItem("archidoc-theme", dark ? "dark" : "light"); } catch { /* stockage indisponible */ }
  }, [dark]);

  useEffect(() => { try { localStorage.setItem("archidoc-documents-v1", JSON.stringify(documents)); } catch { /* stockage indisponible */ } }, [documents]);
  useEffect(() => { try { localStorage.setItem("archidoc-contracts-v1", JSON.stringify(contracts)); } catch { /* stockage indisponible */ } }, [contracts]);
  useEffect(() => { try { localStorage.setItem("archidoc-alerts-v1", JSON.stringify(alerts)); } catch { /* stockage indisponible */ } }, [alerts]);
  useEffect(() => { try { localStorage.setItem("archidoc-audit-v1", JSON.stringify(audit)); } catch { /* stockage indisponible */ } }, [audit]);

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

  const notify = useCallback((title: string, description?: string, kind: ToastKind = "info") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, kind }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((toast) => toast.id !== id)), 5200);
  }, []);

  const addAudit = useCallback((action: AuditEntry["action"], target: string, targetRef: string) => {
    const entry: AuditEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      date: new Date().toISOString(),
      user: CURRENT_USER.name,
      role: CURRENT_USER.role,
      action,
      target,
      targetRef,
      ip: "197.149.22.10",
      result: "Succès",
    };
    setAudit((prev) => [entry, ...prev].slice(0, 250));
  }, []);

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

  const downloadDocument = useCallback((doc: ArchiveDocument) => {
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
      `Téléchargé par ${CURRENT_USER.name} le ${new Date().toLocaleString("fr-FR")}.`,
      "Ce fichier de démonstration représente la copie archivistique. Le binaire original est conservé dans le stockage sécurisé.",
    ].join("\n");
    downloadBlob(content, `${doc.reference}-copie.txt`);
    addAudit("Téléchargement", doc.title, doc.reference);
    notify("Téléchargement journalisé", `${doc.reference} · ${fmtBytes(doc.size)} · Empreinte incluse.`, "success");
  }, [addAudit, notify]);

  const shareDoc = useCallback((doc: ArchiveDocument) => {
    setShareDocument(doc);
    addAudit("Partage", doc.title, doc.reference);
  }, [addAudit]);

  const markAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.map((alert) => alert.id === id ? { ...alert, treated: true } : alert));
    const alert = alerts.find((a) => a.id === id);
    const contract = contracts.find((c) => c.id === alert?.contractId);
    if (contract) addAudit("Modification", `Alerte traitée — ${contract.title}`, contract.reference);
  }, [alerts, contracts, addAudit]);

  const markAllAlerts = useCallback(() => {
    setAlerts((prev) => prev.map((alert) => ({ ...alert, treated: true })));
    addAudit("Modification", "Traitement groupé des alertes", "ALERTES");
    notify("Alertes traitées", "Toutes les alertes ont été marquées comme traitées.", "success");
  }, [addAudit, notify]);

  const createDocument = useCallback((doc: ArchiveDocument) => {
    setDocuments((prev) => [doc, ...prev]);
    addAudit("Création", doc.title, doc.reference);
    setSelectedDocument(doc);
  }, [addAudit]);

  const createContract = useCallback((contract: Contract) => {
    setContracts((prev) => [contract, ...prev]);
    addAudit("Création", contract.title, contract.reference);
    setSelectedContract(contract);
  }, [addAudit]);

  const updateContract = useCallback((updated: Contract) => {
    setContracts((prev) => prev.map((contract) => contract.id === updated.id ? updated : contract));
    setSelectedContract(updated);
    addAudit("Modification", updated.title, updated.reference);
  }, [addAudit]);

  const resetData = useCallback(() => {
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
  }, [notify]);

  const unreadAlerts = alerts.filter((alert) => !alert.treated).length;
  const selectedContractFresh = useMemo(() => selectedContract ? contracts.find((c) => c.id === selectedContract.id) ?? selectedContract : null, [contracts, selectedContract]);

  const navigate = (next: View) => {
    setView(next);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
        />

        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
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
