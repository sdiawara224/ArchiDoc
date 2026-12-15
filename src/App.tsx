import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Database, KeyRound, Loader2, LockKeyhole, LogOut, Save, Share2, ShieldCheck, Sparkles, UserRound, X } from "lucide-react";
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
  Avatar,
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
  buildAutomaticAlerts,
  isAutomaticAlert,
  INITIAL_AUDIT,
  INITIAL_CONTRACTS,
  INITIAL_DOCUMENTS,
  ROLE_LABELS,
  cn,
  fmtBytes,
  fmtDate,
  nextContractMilestone,
  type AlertItem,
  type ArchiveDocument,
  type AuditEntry,
  type Contract,
  type Department,
  type DocumentShare,
  type DocumentVersion,
  type View,
  type WorkflowRequest,
} from "@/lib/archidoc";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { sha256File, uid } from "@/lib/crypto";
import { copyText } from "@/lib/clipboard";
import { alertChannels, loadAlertRules } from "@/lib/alert-rules";
import {
  appendAudit,
  createAlert,
  createDocumentShare,
  createWorkflowRequest,
  deleteAutomaticAlerts,
  deleteDocumentPermanently,
  fetchDocumentShares,
  fetchProfile,
  fetchTrashedDocuments,
  fetchWorkflowRequests,
  getSession,
  loadBackendData,
  revokeDocumentShare,
  persistAlertTreatment,
  persistAllAlertsTreated,
  persistContract,
  persistDocument,
  persistDocumentVersion,
  restoreDocument,
  seedBackendDemo,
  setDocumentLegalHold,
  signedDownloadUrl,
  signOut,
  trashDocument,
  updateDocumentMetadata,
  updateOwnProfile,
  updatePassword,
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

function readBranding(): { organization: string; city: string; logo: string } {
  try {
    const settings = JSON.parse(localStorage.getItem("archidoc-settings") ?? "null") as { organization?: string; city?: string } | null;
    return {
      organization: settings?.organization?.trim() || "Entreprise",
      city: settings?.city?.trim() || "Conakry",
      logo: localStorage.getItem("archidoc-logo") ?? "",
    };
  } catch {
    return { organization: "Entreprise", city: "Conakry", logo: "" };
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
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileChecked, setProfileChecked] = useState(!isSupabaseConfigured);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [demoMode, setDemoMode] = useState(!isSupabaseConfigured);
  const [profileOpen, setProfileOpen] = useState(false);
  const [recoveryNotice, setRecoveryNotice] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [seedBusy, setSeedBusy] = useState(false);
  const [seedHidden, setSeedHidden] = useState(false);
  const [documents, setDocuments] = useState<ArchiveDocument[]>(() => isSupabaseConfigured ? [] : loadState("archidoc-documents-v1", INITIAL_DOCUMENTS));
  const [trash, setTrash] = useState<ArchiveDocument[]>(() => isSupabaseConfigured ? [] : loadState("archidoc-trash-v1", []));
  const [contracts, setContracts] = useState<Contract[]>(() => isSupabaseConfigured ? [] : loadState("archidoc-contracts-v1", INITIAL_CONTRACTS));
  const [alerts, setAlerts] = useState<AlertItem[]>(() => isSupabaseConfigured ? [] : loadState("archidoc-alerts-v1", INITIAL_ALERTS));
  const [audit, setAudit] = useState<AuditEntry[]>(() => isSupabaseConfigured ? [] : loadState("archidoc-audit-v1", INITIAL_AUDIT));
  const [workflowRequests, setWorkflowRequests] = useState<WorkflowRequest[]>([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
  const [documentsDepartmentFilter, setDocumentsDepartmentFilter] = useState<Department | "all" | undefined>(undefined);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [newDocumentOpen, setNewDocumentOpen] = useState(false);
  const [newDocumentContractId, setNewDocumentContractId] = useState<string | null>(null);
  const [newContractOpen, setNewContractOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<ArchiveDocument | null>(null);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [shareDocument, setShareDocument] = useState<ArchiveDocument | null>(null);
  const [settingsResetKey, setSettingsResetKey] = useState(0);
  const [branding, setBranding] = useState(readBranding);
  const [sidebarAutoHide, setSidebarAutoHide] = useState<boolean>(() => {
    try { return localStorage.getItem("archidoc-sidebar-autohide") === "true"; } catch { return false; }
  });

  const backendActive = isSupabaseConfigured && !demoMode && Boolean(session);
  const localMode = !isSupabaseConfigured || demoMode;
  const [localReady, setLocalReady] = useState(localMode);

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
    try { localStorage.setItem("archidoc-sidebar-autohide", String(sidebarAutoHide)); } catch { /* stockage indisponible */ }
  }, [sidebarAutoHide]);

  useEffect(() => {
    const refreshBranding = () => setBranding(readBranding());
    window.addEventListener("archidoc-branding-changed", refreshBranding);
    return () => window.removeEventListener("archidoc-branding-changed", refreshBranding);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let mounted = true;

    getSession()
      .then(async (current) => {
        if (!mounted) return;
        setSession(current);
        if (current) {
          setProfileChecked(false);
          try {
            const currentProfile = await fetchProfile(current.user.id);
            if (mounted) setProfile(currentProfile);
          } catch { /* profil créé au premier accès */ }
          if (mounted) setProfileChecked(true);
        } else {
          setProfileChecked(true);
        }
        if (mounted) setAuthReady(true);
      })
      .catch(() => {
        if (mounted) {
          setProfileChecked(true);
          setAuthReady(true);
        }
      });

    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (!mounted) return;
      setSession(next);
      if (next) {
        if (event === "SIGNED_IN" || event === "PASSWORD_RECOVERY") setDemoMode(false);
        if (event === "PASSWORD_RECOVERY") {
          setRecoveryNotice(true);
          setProfileOpen(true);
        }
        setProfileChecked(false);
        fetchProfile(next.user.id)
          .then((nextProfile) => { if (mounted) setProfile(nextProfile); })
          .catch(() => undefined)
          .finally(() => { if (mounted) setProfileChecked(true); });
      } else {
        setProfile(null);
        setProfileChecked(true);
      }
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!backendActive || !session || !profileChecked || profile?.status === "Désactivé") return;
    let cancelled = false;
    setDataLoading(true);
    Promise.all([loadBackendData(), fetchWorkflowRequests().catch(() => [] as WorkflowRequest[])])
      .then(([data, workflows]) => {
        if (cancelled) return;
        setDocuments(data.documents);
        setContracts(data.contracts);
        setAlerts(data.alerts);
        setAudit(data.audit);
        setWorkflowRequests(workflows);
      })
      .catch((error) => {
        if (!cancelled) notify("Chargement impossible", errorMessage(error), "error");
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });
    return () => { cancelled = true; };
  }, [backendActive, session, profileChecked, profile?.status, notify]);

  useEffect(() => {
    if (!backendActive || !profileChecked || profile?.status === "Désactivé") return;
    if (!["admin", "archiviste"].includes(profile?.role ?? "")) {
      setTrash([]);
      return;
    }
    fetchTrashedDocuments()
      .then(setTrash)
      .catch((error) => notify("Corbeille indisponible", errorMessage(error), "error"));
  }, [backendActive, profileChecked, profile?.role, profile?.status, notify]);

  // L'espace local n'est hydraté qu'en mode démonstration. Les données
  // Supabase ne doivent jamais écraser le jeu de démonstration du navigateur.
  useEffect(() => {
    if (!localMode) {
      setLocalReady(false);
      return;
    }
    setDocuments(loadState("archidoc-documents-v1", INITIAL_DOCUMENTS));
    setContracts(loadState("archidoc-contracts-v1", INITIAL_CONTRACTS));
    setAlerts(loadState("archidoc-alerts-v1", INITIAL_ALERTS));
    setAudit(loadState("archidoc-audit-v1", INITIAL_AUDIT));
    setTrash(loadState("archidoc-trash-v1", []));
    setLocalReady(true);
  }, [localMode]);

  useEffect(() => {
    if (isSupabaseConfigured && !demoMode && !session) {
      setDocuments([]);
      setContracts([]);
      setAlerts([]);
      setAudit([]);
      setTrash([]);
    }
  }, [demoMode, session]);

  useEffect(() => {
    if (!localMode || !localReady) return;
    try { localStorage.setItem("archidoc-documents-v1", JSON.stringify(documents)); } catch { /* stockage indisponible */ }
  }, [documents, localMode, localReady]);
  useEffect(() => {
    if (!localMode || !localReady) return;
    try { localStorage.setItem("archidoc-contracts-v1", JSON.stringify(contracts)); } catch { /* stockage indisponible */ }
  }, [contracts, localMode, localReady]);
  useEffect(() => {
    if (!localMode || !localReady) return;
    try { localStorage.setItem("archidoc-alerts-v1", JSON.stringify(alerts)); } catch { /* stockage indisponible */ }
  }, [alerts, localMode, localReady]);
  useEffect(() => {
    if (!localMode || !localReady) return;
    try { localStorage.setItem("archidoc-audit-v1", JSON.stringify(audit)); } catch { /* stockage indisponible */ }
  }, [audit, localMode, localReady]);
  useEffect(() => {
    if (!localMode || !localReady) return;
    try { localStorage.setItem("archidoc-trash-v1", JSON.stringify(trash)); } catch { /* stockage indisponible */ }
  }, [trash, localMode, localReady]);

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
      ip: "Client web",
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
  }, []);

  const markAlert = useCallback(async (id: string) => {
    if (backendActive) {
      try {
        await persistAlertTreatment(id, true);
      } catch (error) {
        notify("Synchronisation impossible", errorMessage(error), "error");
        return;
      }
    }
    setAlerts((prev) => prev.map((alert) => alert.id === id ? { ...alert, treated: true } : alert));
    const alert = alerts.find((a) => a.id === id);
    const contract = contracts.find((c) => c.id === alert?.contractId);
    if (contract) addAudit("Modification", `Alerte traitée — ${contract.title}`, contract.reference);
  }, [alerts, backendActive, contracts, addAudit, notify]);

  const markAllAlerts = useCallback(async () => {
    const unreadCount = alerts.filter((alert) => !alert.treated).length;
    if (backendActive && unreadCount > 0) {
      try {
        const updatedCount = await persistAllAlertsTreated();
        if (updatedCount === 0) {
          notify("Action réservée", "Aucune alerte modifiable selon vos habilitations.", "error");
          return;
        }
      } catch (error) {
        notify("Synchronisation impossible", errorMessage(error), "error");
        return;
      }
    }
    setAlerts((prev) => prev.map((alert) => ({ ...alert, treated: true })));
    addAudit("Modification", "Traitement groupé des alertes", "ALERTES");
    notify("Alertes traitées", "Toutes les alertes ont été marquées comme traitées.", "success");
  }, [addAudit, alerts, backendActive, notify]);

  const createContractAlert = useCallback((contract: Contract) => {
    const existing = alerts.find((alert) => alert.contractId === contract.id && !alert.treated && !isAutomaticAlert(alert));
    if (existing) {
      notify("Alerte déjà active", `Une alerte ${existing.kind.toLocaleLowerCase("fr")} est déjà ouverte pour ${contract.reference}.`, "info");
      return;
    }
    const milestone = nextContractMilestone(contract);
    const alert: AlertItem = {
      id: uid(),
      contractId: contract.id,
      kind: milestone.kind === "Préavis" ? "Préavis" : "Échéance",
      dueDate: milestone.date,
      message: `${milestone.kind === "Préavis" ? "Date limite de préavis" : "Fin de contrat"} — ${contract.title}.`,
      priority: milestone.days <= 7 ? "Critique" : milestone.days <= 30 ? "Haute" : "Normale",
      treated: false,
      channels: alertChannels(loadAlertRules()),
    };
    setAlerts((previous) => [alert, ...previous]);
    addAudit("Création", `Alerte ${alert.kind} — ${contract.title}`, contract.reference);
    if (backendActive) {
      void createAlert(alert).catch((error) => notify("Synchronisation impossible", errorMessage(error), "error"));
    }
    notify("Alerte créée", `${contract.reference} · ${milestone.kind} le ${fmtDate(milestone.date)}.`, "success");
  }, [addAudit, alerts, backendActive, notify]);

  const persistAutomaticAlerts = useCallback(async (contract: Contract, replace: boolean) => {
    const rules = loadAlertRules();
    const automatic = buildAutomaticAlerts(contract, { delays: rules.delays, channels: alertChannels(rules) });
    setAlerts((previous) => [
      ...automatic,
      ...(replace ? previous.filter((alert) => !(alert.contractId === contract.id && isAutomaticAlert(alert))) : previous),
    ]);
    if (backendActive) {
      try {
        if (replace) await deleteAutomaticAlerts(contract.id);
        for (const alert of automatic) await createAlert(alert);
      } catch (error) {
        notify("Synchronisation des alertes impossible", errorMessage(error), "error");
      }
    }
    return automatic;
  }, [backendActive, notify]);

  const createDocument = useCallback(async (doc: ArchiveDocument, file?: File) => {
    let saved = doc;
    if (backendActive && session) {
      saved = await persistDocument(doc, session.user.id, file);
    }
    setDocuments((prev) => [saved, ...prev]);
    addAudit("Création", saved.title, saved.reference);
    setSelectedDocument(saved);
  }, [addAudit, backendActive, session]);

  const uploadDocumentVersion = useCallback(async (doc: ArchiveDocument, file: File, note: string) => {
    let updated: ArchiveDocument;
    if (backendActive && session) {
      updated = await persistDocumentVersion(doc, file, note, session.user.id, activeUser.name);
    } else {
      let hash = `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`.padEnd(64, "0").slice(0, 64);
      try {
        hash = await sha256File(file);
      } catch {
        // Contexte sans WebCrypto
      }
      const nextVersion = doc.version + 1;
      const today = new Date().toISOString().slice(0, 10);
      const ext = file.name.split(".").pop()?.toLowerCase();
      const format: ArchiveDocument["format"] = ext === "pdf" ? "PDF" : ext === "doc" || ext === "docx" ? "DOCX" : ext === "xls" || ext === "xlsx" || ext === "csv" ? "XLSX" : ext === "png" ? "PNG" : ext === "jpg" || ext === "jpeg" ? "JPG" : ext === "webp" ? "WEBP" : ext === "eml" ? "EML" : ext === "dwg" || ext === "dxf" ? "DWG" : doc.format;
      const previousVersions: DocumentVersion[] = doc.versions && doc.versions.length > 0
        ? doc.versions
        : [{
            id: `${doc.id}-v${doc.version}`,
            version: doc.version,
            date: doc.date,
            author: doc.author,
            size: doc.size,
            hash: doc.hash,
            note: "Version validée et versée dans le fonds d’archives",
            storagePath: doc.storagePath,
          }];
      const nextEntry: DocumentVersion = {
        id: uid(),
        version: nextVersion,
        date: today,
        author: activeUser.name,
        size: file.size,
        hash,
        note: note.trim() || `Nouvelle version v${nextVersion}`,
      };
      updated = {
        ...doc,
        version: nextVersion,
        size: file.size,
        hash,
        format,
        date: today,
        versions: [nextEntry, ...previousVersions],
      };
    }
    setDocuments((prev) => prev.map((item) => item.id === doc.id ? updated : item));
    setSelectedDocument(updated);
    addAudit("Modification", `Nouvelle version v${updated.version} — ${updated.title}`, updated.reference);
    notify("Version enregistrée", `${updated.reference} est désormais en v${updated.version}.`, "success");
  }, [activeUser.name, addAudit, backendActive, notify, session]);

  const downloadDocumentVersion = useCallback(async (doc: ArchiveDocument, version: DocumentVersion) => {
    if (backendActive && version.storagePath) {
      try {
        const url = await signedDownloadUrl(version.storagePath);
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener";
        link.download = `${doc.reference}-v${version.version}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        addAudit("Téléchargement", `${doc.title} (v${version.version})`, doc.reference);
        notify("Téléchargement journalisé", `${doc.reference} · v${version.version} · Empreinte ${version.hash.slice(0, 12)}…`, "success");
      } catch (error) {
        notify("Téléchargement impossible", errorMessage(error), "error");
      }
      return;
    }
    await downloadDocument({ ...doc, version: version.version, size: version.size || doc.size, hash: version.hash || doc.hash, date: version.date || doc.date });
  }, [addAudit, backendActive, downloadDocument, notify]);

  const moveDocumentToTrash = useCallback(async (doc: ArchiveDocument) => {
    if (doc.legalHold) {
      notify("Action bloquée", "Ce document est sous gel juridique et ne peut pas être mis à la corbeille.", "error");
      return;
    }
    if (backendActive) {
      try {
        await trashDocument(doc.id);
      } catch (error) {
        notify("Mise à la corbeille impossible", errorMessage(error), "error");
        return;
      }
    }
    setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
    setTrash((prev) => [{ ...doc, legalHold: false }, ...prev.filter((item) => item.id !== doc.id)]);
    setSelectedDocument(null);
    addAudit("Suppression", doc.title, doc.reference);
    notify("Document mis à la corbeille", `${doc.reference} pourra être restauré pendant 30 jours.`, "success");
  }, [addAudit, backendActive, notify]);

  const restoreFromTrash = useCallback(async (doc: ArchiveDocument) => {
    if (backendActive) {
      try {
        await restoreDocument(doc.id);
      } catch (error) {
        notify("Restauration impossible", errorMessage(error), "error");
        return;
      }
    }
    setTrash((prev) => prev.filter((item) => item.id !== doc.id));
    setDocuments((prev) => [doc, ...prev.filter((item) => item.id !== doc.id)]);
    addAudit("Modification", `Restauration depuis la corbeille — ${doc.title}`, doc.reference);
    notify("Document restauré", `${doc.reference} est de nouveau disponible dans le fonds documentaire.`, "success");
  }, [addAudit, backendActive, notify]);

  const purgeDocument = useCallback(async (doc: ArchiveDocument) => {
    if (backendActive) {
      try {
        const versionPaths = (doc.versions ?? [])
          .map((item) => item.storagePath)
          .filter((path): path is string => Boolean(path));
        await deleteDocumentPermanently(doc.id, doc.storagePath, versionPaths);
      } catch (error) {
        notify("Suppression impossible", errorMessage(error), "error");
        return;
      }
    }
    setTrash((prev) => prev.filter((item) => item.id !== doc.id));
    addAudit("Suppression", `Suppression définitive — ${doc.title}`, doc.reference);
    notify("Document supprimé définitivement", doc.reference, "success");
  }, [addAudit, backendActive, notify]);

  const toggleLegalHold = useCallback(async (doc: ArchiveDocument) => {
    const next = !doc.legalHold;
    if (backendActive) {
      try {
        await setDocumentLegalHold(doc.id, next);
      } catch (error) {
        notify("Gel juridique impossible", errorMessage(error), "error");
        return;
      }
    }
    const apply = (item: ArchiveDocument) => item.id === doc.id ? { ...item, legalHold: next } : item;
    setDocuments((prev) => prev.map(apply));
    setTrash((prev) => prev.map(apply));
    setSelectedDocument((prev) => prev && prev.id === doc.id ? { ...prev, legalHold: next } : prev);
    addAudit("Modification", `${next ? "Gel juridique" : "Levée du gel juridique"} — ${doc.title}`, doc.reference);
    notify(next ? "Gel juridique activé" : "Gel juridique levé", next ? `La destruction de ${doc.reference} est bloquée.` : `${doc.reference} peut de nouveau suivre son cycle de vie.`, next ? "warning" : "success");
  }, [addAudit, backendActive, notify]);

  const updateDocument = useCallback(async (
    doc: ArchiveDocument,
    changes: Partial<Pick<ArchiveDocument, "title" | "party" | "confidentiality" | "retention" | "lifecycle" | "paperLocation" | "tags">>,
  ) => {
    if (backendActive) {
      await updateDocumentMetadata(doc.id, changes);
    }
    const updated: ArchiveDocument = { ...doc, ...changes };
    setDocuments((prev) => prev.map((item) => (item.id === doc.id ? updated : item)));
    setSelectedDocument((prev) => (prev && prev.id === doc.id ? updated : prev));
    addAudit("Modification", `Métadonnées mises à jour — ${updated.title}`, updated.reference);
    notify("Document mis à jour", `${updated.reference} a été enregistré.`, "success");
  }, [addAudit, backendActive, notify]);

  const createContract = useCallback(async (contract: Contract) => {
    if (backendActive && session) {
      await persistContract(contract, session.user.id);
    }
    setContracts((prev) => [contract, ...prev]);
    addAudit("Création", contract.title, contract.reference);
    const automatic = await persistAutomaticAlerts(contract, false);
    setSelectedContract(contract);
    if (automatic.length > 0) {
      notify("Alertes programmées", `${automatic.length} rappel${automatic.length > 1 ? "s" : ""} automatique${automatic.length > 1 ? "s" : ""} créé${automatic.length > 1 ? "s" : ""} pour ${contract.reference}.`, "info");
    }
  }, [addAudit, backendActive, persistAutomaticAlerts, session]);

  const updateContract = useCallback(async (updated: Contract) => {
    const previous = contracts.find((contract) => contract.id === updated.id);
    if (backendActive && session) {
      await persistContract(updated, session.user.id);
    }
    setContracts((prev) => prev.map((contract) => contract.id === updated.id ? updated : contract));
    setSelectedContract(updated);
    addAudit("Modification", updated.title, updated.reference);
    if (previous && (previous.endDate !== updated.endDate || previous.noticeDeadline !== updated.noticeDeadline)) {
      void persistAutomaticAlerts(updated, true);
    }
  }, [addAudit, backendActive, contracts, persistAutomaticAlerts, session]);

  const resetData = useCallback(() => {
    if (backendActive) {
      notify("Action non disponible", "La réinitialisation distante est désactivée pour protéger les archives.", "warning");
      return;
    }
    try {
      ["archidoc-documents-v1", "archidoc-contracts-v1", "archidoc-alerts-v1", "archidoc-audit-v1", "archidoc-trash-v1", "archidoc-settings", "archidoc-logo", "archidoc-custom-plans", "archidoc-workflow-tasks", "archidoc-workflow-rules", "archidoc-alert-rules", "archidoc-report-schedule", "archidoc-saved-search", "archidoc-workflow-delegation", "archidoc-workflow-reminders"].forEach((key) => localStorage.removeItem(key));
    } catch { /* stockage indisponible */ }
    window.dispatchEvent(new Event("archidoc-branding-changed"));
    setDocuments(INITIAL_DOCUMENTS);
    setContracts(INITIAL_CONTRACTS);
    setAlerts(INITIAL_ALERTS);
    setAudit(INITIAL_AUDIT);
    setTrash([]);
    setSelectedDocument(null);
    setSelectedContract(null);
    setSettingsResetKey((value) => value + 1);
    notify("Données réinitialisées", "Le jeu de démonstration a été restauré.", "success");
  }, [backendActive, notify]);

  const importDemoData = useCallback(async () => {
    if (!backendActive || !session) return;
    setSeedBusy(true);
    try {
      const counts = await seedBackendDemo(session.user.id);
      const [data, reqs] = await Promise.all([loadBackendData(), fetchWorkflowRequests().catch(() => [] as WorkflowRequest[])]);
      setDocuments(data.documents);
      setContracts(data.contracts);
      setAlerts(data.alerts);
      setAudit(data.audit);
      setWorkflowRequests(reqs);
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
    setDocuments([]);
    setContracts([]);
    setAlerts([]);
    setAudit([]);
    setTrash([]);
    setSelectedDocument(null);
    setSelectedContract(null);
    setDemoMode(!isSupabaseConfigured);
  }, [notify, session]);

  const unreadAlerts = alerts.filter((alert) => !alert.treated).length;
  const canManageTrash = !backendActive || ["admin", "archiviste"].includes(profile?.role ?? "");
  const canEditDocuments = !backendActive || ["admin", "archiviste", "juriste", "responsable", "collaborateur"].includes(profile?.role ?? "");
  const canToggleLegalHold = !backendActive || ["admin", "archiviste", "juriste", "responsable"].includes(profile?.role ?? "");
  const canEditContracts = !backendActive || ["admin", "archiviste", "juriste", "responsable"].includes(profile?.role ?? "");
  const selectedContractFresh = useMemo(() => selectedContract ? contracts.find((c) => c.id === selectedContract.id) ?? selectedContract : null, [contracts, selectedContract]);

  const submitContractForValidation = useCallback(async (contract: Contract) => {
    if (!backendActive || !session) return;
    try {
      const created = await createWorkflowRequest(
        {
          reference: contract.reference,
          title: `Validation — ${contract.title}`,
          department: contract.department,
          contractId: contract.id,
          amount: contract.amount,
          priority: "Haute",
          due: contract.noticeDeadline,
          requesterName: activeUser.name,
          requesterInitials: activeUser.initials,
        },
        session.user.id,
      );
      setWorkflowRequests((prev) => [created, ...prev]);
      if (contract.status !== "En validation") {
        await updateContract({
          ...contract,
          status: "En validation",
          history: [
            { id: uid(), date: new Date().toISOString().slice(0, 10), label: "Soumis au circuit de validation", author: activeUser.name },
            ...contract.history,
          ],
        });
      }
      addAudit("Création", `Demande de validation — ${contract.title}`, contract.reference);
      notify("Demande soumise", `${contract.reference} a été transmis au circuit de validation.`, "success");
    } catch (error) {
      notify("Soumission impossible", errorMessage(error), "error");
    }
  }, [activeUser.initials, activeUser.name, addAudit, backendActive, notify, session, updateContract]);

  const navigate = (next: View) => {
    if (next !== "documents") setDocumentsDepartmentFilter(undefined);
    if (next !== "workflows") setSelectedWorkflowId(null);
    setView(next);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openDepartmentDocuments = (department: Department) => {
    setDocumentsDepartmentFilter(department);
    setView("documents");
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openWorkflowRequest = (workflowId?: string) => {
    setSelectedWorkflowId(workflowId ?? null);
    setView("workflows");
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openNewDocument = useCallback((contractId?: string | null) => {
    // Les boutons sans argument transmettent l'événement de clic au callback.
    // Seul un identifiant explicite doit rattacher la pièce à un contrat.
    setNewDocumentContractId(typeof contractId === "string" && contractId ? contractId : null);
    setNewDocumentOpen(true);
  }, []);

  const closeNewDocument = useCallback(() => {
    setNewDocumentOpen(false);
    setNewDocumentContractId(null);
  }, []);

  if (isSupabaseConfigured && !authReady) {
    return (
      <div className="page-bg flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-500 text-black shadow-xl shadow-brand-600/25"><Database size={26} /></span>
          <Loader2 size={22} className="animate-spin text-brand-700 dark:text-brand-300" />
          <p className="text-xs font-medium text-slate-500">Connexion à l’espace sécurisé…</p>
        </div>
      </div>
    );
  }

  if (isSupabaseConfigured && !demoMode && !session) {
    return <AuthScreen onAuthenticated={() => setDemoMode(false)} onDemo={() => setDemoMode(true)} />;
  }

  if (backendActive && profileChecked && profile?.status === "Désactivé") {
    return (
      <div className="page-bg flex min-h-screen items-center justify-center px-4 py-10 font-sans">
        <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-2xl dark:border-rose-500/25 dark:bg-[#101827]">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><LockKeyhole size={26} /></span>
          <h1 className="mt-5 font-display text-xl font-bold text-slate-900 dark:text-white">Accès désactivé</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Le compte <strong className="text-slate-700 dark:text-slate-200">{profile.email}</strong> a été désactivé par un administrateur. Vos droits d’accès aux archives et contrats sont suspendus.
          </p>
          <Button variant="primary" className="mt-6 w-full" onClick={() => { void handleSignOut(); }}>
            <LogOut size={15} /> Se déconnecter
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-bg min-h-screen font-sans text-slate-800 dark:text-slate-200">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        view={view}
        onNavigate={navigate}
        alertCount={unreadAlerts}
        organizationName={branding.organization}
        city={branding.city}
        logo={branding.logo}
        backendActive={backendActive}
        autoHide={sidebarAutoHide}
        onToggleAutoHide={() => setSidebarAutoHide((value) => !value)}
      />

      <div className={cn("transition-[padding] duration-300", !sidebarAutoHide && "lg:pl-[270px]")}>
        <Header
          view={view}
          dark={dark}
          onToggleTheme={() => setDark((value) => !value)}
          onOpenMenu={() => setSidebarOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onNewDocument={openNewDocument}
          onNewContract={() => setNewContractOpen(true)}
          alerts={alerts}
          contracts={contracts}
          onMarkAllAlerts={markAllAlerts}
          onOpenContract={openContract}
          onNavigate={navigate}
          onToast={notify}
          user={activeUser}
          onOpenProfile={() => setProfileOpen(true)}
          onSignOut={isSupabaseConfigured ? handleSignOut : undefined}
          backendActive={backendActive}
          sidebarAutoHide={sidebarAutoHide}
          canCreateDocument={canEditDocuments}
          canCreateContract={canEditContracts}
        />

        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {backendActive && dataLoading && (
            <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-brand-100 bg-brand-50/70 px-4 py-2.5 text-[11px] font-medium text-brand-800 dark:border-brand-500/20 dark:bg-brand-400/[0.07] dark:text-brand-300">
              <Loader2 size={14} className="animate-spin" /> Synchronisation avec Supabase…
            </div>
          )}

          {backendActive && profile?.role === "admin" && !dataLoading && !seedHidden && documents.length === 0 && contracts.length === 0 && (
            <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50 to-brand-50 p-4 dark:border-brand-500/25 dark:from-brand-400/[0.08] dark:to-brand-500/[0.06] sm:flex-row sm:items-center">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm dark:bg-slate-800 dark:text-brand-300"><Database size={19} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-brand-950 dark:text-brand-100">Votre espace Supabase est prêt</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-brand-800/80 dark:text-brand-300/70">Importez le jeu de démonstration pour retrouver les documents, contrats, alertes et journaux déjà préparés.</p>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="primary" onClick={importDemoData} disabled={seedBusy}>
                  {seedBusy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Importer les données
                </Button>
                <button type="button" onClick={() => setSeedHidden(true)} className="flex h-8 w-8 items-center justify-center rounded-lg text-brand-600 hover:bg-white/70 hover:text-brand-800 dark:hover:bg-slate-800" aria-label="Masquer"><X size={15} /></button>
              </div>
            </div>
          )}

          <div key={`${view}-${settingsResetKey}`} className="animate-fade-in">
            {view === "dashboard" && (
              <Dashboard
                documents={documents}
                contracts={contracts}
                alerts={alerts}
                workflowRequests={workflowRequests}
                onOpenDocument={openDocument}
                onOpenContract={openContract}
                onNavigate={navigate}
                onOpenWorkflow={openWorkflowRequest}
                onSearch={() => setSearchOpen(true)}
                onNewDocument={openNewDocument}
                onNewContract={() => setNewContractOpen(true)}
                onDownloadDocument={downloadDocument}
                onMarkAlert={markAlert}
                demoData={!backendActive}
                userName={activeUser.firstName}
                canCreateDocument={canEditDocuments}
                canCreateContract={canEditContracts}
              />
            )}
            {view === "documents" && <DocumentsView documents={documents} trash={trash} canManageTrash={canManageTrash} canEdit={canEditDocuments} canToggleLegalHold={canToggleLegalHold} demoData={!backendActive} initialDepartment={documentsDepartmentFilter} onOpenDocument={openDocument} onDownloadDocument={downloadDocument} onNewDocument={openNewDocument} onShareDocument={shareDoc} onMoveToTrash={moveDocumentToTrash} onRestoreDocument={restoreFromTrash} onPurgeDocument={purgeDocument} onToggleLegalHold={toggleLegalHold} onToast={notify} />}
            {view === "contracts" && <ContractsView contracts={contracts} canEdit={canEditContracts} onOpenContract={openContract} onNewContract={() => setNewContractOpen(true)} onCreateAlert={createContractAlert} onToast={notify} />}
            {view === "calendar" && <CalendarView contracts={contracts} onOpenContract={openContract} onNewContract={() => setNewContractOpen(true)} onToast={notify} />}
            {view === "alerts" && <AlertsView alerts={alerts} contracts={contracts} onMarkAlert={markAlert} onMarkAllAlerts={markAllAlerts} onOpenContract={openContract} onNavigate={navigate} onToast={notify} />}
            {view === "workflows" && (
              <WorkflowsView
                backendActive={backendActive}
                canValidate={!backendActive || ["admin", "archiviste", "juriste", "responsable", "direction"].includes(profile?.role ?? "")}
                canConfigureRules={!backendActive || ["admin", "juriste", "direction"].includes(profile?.role ?? "")}
                initialSelectedId={selectedWorkflowId}
                userId={session?.user.id}
                userName={activeUser.name}
                userInitials={activeUser.initials}
                documents={documents}
                contracts={contracts}
                onRequestsChange={setWorkflowRequests}
                onOpenDocument={openDocument}
                onOpenContract={openContract}
                onAudit={(action, target, ref) => addAudit(action, target, ref)}
                onToast={notify}
              />
            )}
            {view === "classification" && (
              <ClassificationView
                documents={documents}
                demoData={!backendActive}
                backendActive={backendActive}
                canManagePlans={!backendActive || ["admin", "archiviste"].includes(profile?.role ?? "")}
                userId={session?.user.id}
                onOpenDepartment={openDepartmentDocuments}
                onToast={notify}
              />
            )}
            {view === "reports" && <ReportsView documents={documents} contracts={contracts} audit={audit} alerts={alerts} demoData={!backendActive} onToast={notify} />}
            {view === "audit" && <AuditView entries={audit} demoData={!backendActive} documentCount={documents.length} onToast={notify} />}
            {view === "users" && <UsersView backendActive={backendActive} canManageUsers={profile?.role === "admin"} onToast={notify} />}
            {view === "settings" && <SettingsView key={settingsResetKey} backendActive={backendActive} onToast={notify} onResetData={resetData} />}
          </div>
        </main>
      </div>

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} documents={documents} contracts={contracts} onOpenDocument={openDocument} onOpenContract={openContract} />
      <NewDocumentModal open={newDocumentOpen} onClose={closeNewDocument} onCreate={createDocument} onToast={notify} contractId={newDocumentContractId} currentUserName={activeUser.name} />
      <NewContractModal open={newContractOpen} onClose={() => setNewContractOpen(false)} onCreate={createContract} onToast={notify} currentUserName={activeUser.name} />
      <DocumentDetails
        document={selectedDocument}
        contract={selectedDocument?.contractId ? contracts.find((c) => c.id === selectedDocument.contractId) : undefined}
        auditEntries={audit}
        currentUserName={activeUser.name}
        canEdit={canEditDocuments}
        canToggleLegalHold={canToggleLegalHold}
        onClose={() => setSelectedDocument(null)}
        onDownload={downloadDocument}
        onShare={shareDoc}
        onOpenContract={openContract}
        onToggleLegalHold={toggleLegalHold}
        onUpdateDocument={updateDocument}
        onMoveToTrash={moveDocumentToTrash}
        onUploadVersion={uploadDocumentVersion}
        onDownloadVersion={downloadDocumentVersion}
        onPrint={(doc) => addAudit("Impression", doc.title, doc.reference)}
        onToast={notify}
      />
      <ContractDetails
        contract={selectedContractFresh}
        documents={documents}
        alerts={alerts}
        currentUserName={activeUser.name}
        canEdit={canEditContracts}
        onClose={() => setSelectedContract(null)}
        onOpenDocument={openDocument}
        onUpdateContract={updateContract}
        onSubmitValidation={backendActive ? submitContractForValidation : undefined}
        onMarkAlert={markAlert}
        onCreateAlert={createContractAlert}
        onAddDocument={(contract) => openNewDocument(contract.id)}
        onToast={notify}
      />
      {shareDocument && (
        <ShareDialog
          document={shareDocument}
          backendActive={backendActive}
          canManageShares={!backendActive || ["admin", "archiviste", "juriste", "responsable", "direction"].includes(profile?.role ?? "")}
          userId={session?.user.id}
          onClose={() => setShareDocument(null)}
          onToast={notify}
          onShareAudit={(doc, detail) => addAudit("Partage", detail ?? `Lien de démonstration — ${doc.title}`, doc.reference)}
        />
      )}
      {profileOpen && (
        <ProfileDialog
          user={activeUser}
          userId={session?.user.id}
          department={profile?.department ?? null}
          twoFactor={profile?.twoFactor ?? false}
          backendActive={backendActive}
          recoveryNotice={recoveryNotice}
          onProfileUpdated={(updated) => setProfile((prev) => (prev ? { ...prev, fullName: updated.fullName, initials: updated.initials } : prev))}
          onClose={() => { setProfileOpen(false); setRecoveryNotice(false); }}
          onToast={notify}
        />
      )}
      <Toasts toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((toast) => toast.id !== id))} />
    </div>
  );
}

function ProfileDialog({
  user,
  userId,
  department,
  twoFactor,
  backendActive,
  recoveryNotice,
  onProfileUpdated,
  onClose,
  onToast,
}: {
  user: { name: string; email: string; role: string; initials: string };
  userId?: string;
  department: string | null;
  twoFactor: boolean;
  backendActive: boolean;
  recoveryNotice: boolean;
  onProfileUpdated: (updated: { fullName: string; initials: string }) => void;
  onClose: () => void;
  onToast: (title: string, description?: string, kind?: ToastKind) => void;
}) {
  const [fullName, setFullName] = useState(user.name);
  const [savingName, setSavingName] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const saveName = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!userId || !fullName.trim()) {
      onToast("Nom requis", "Renseignez votre nom complet.", "error");
      return;
    }
    setSavingName(true);
    try {
      const updated = await updateOwnProfile(userId, fullName);
      onProfileUpdated(updated);
      onToast("Profil mis à jour", "Votre nom d’affichage a été enregistré.", "success");
    } catch (error) {
      onToast("Mise à jour impossible", errorMessage(error), "error");
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      onToast("Mot de passe trop court", "Utilisez au moins 8 caractères.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      onToast("Confirmation différente", "Les deux saisies de mot de passe doivent correspondre.", "error");
      return;
    }
    setSaving(true);
    try {
      await updatePassword(newPassword);
      setNewPassword("");
      setConfirmPassword("");
      onToast("Mot de passe mis à jour", "Votre nouveau mot de passe est actif.", "success");
      onClose();
    } catch (error) {
      onToast("Mise à jour impossible", errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Mon profil"
      description={backendActive ? "Informations de votre session et sécurité du compte." : "Profil de démonstration locale."}
      size="md"
      footer={<Button variant="secondary" onClick={onClose}>Fermer</Button>}
    >
      <div className="space-y-5 p-5 sm:p-6">
        {recoveryNotice && (
          <div className="rounded-xl border border-brand-200 bg-brand-50/80 px-3.5 py-2.5 text-[11.5px] font-medium text-brand-900 dark:border-brand-500/25 dark:bg-brand-400/10 dark:text-brand-200">
            Lien de réinitialisation validé : définissez votre nouveau mot de passe ci-dessous.
          </div>
        )}
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
          <Avatar initials={user.initials} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="indigo">{user.role}</Badge>
              <Badge tone="slate">{department ?? "Tous services / non affecté"}</Badge>
              <Badge tone={twoFactor ? "green" : "amber"}>{twoFactor ? "2FA active" : "2FA non configurée"}</Badge>
            </div>
          </div>
        </div>

        {backendActive ? (
          <>
            <form onSubmit={saveName} className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"><UserRound size={15} className="text-brand-700" /> Identité d’affichage</h3>
              <Field label="Nom complet" required>
                <div className="flex gap-2">
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Prénom Nom" />
                  <Button type="submit" size="sm" variant="secondary" disabled={savingName || fullName.trim() === user.name}>
                    {savingName ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Enregistrer
                  </Button>
                </div>
              </Field>
            </form>

            <form onSubmit={savePassword} className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"><KeyRound size={15} className="text-brand-700" /> Changer mon mot de passe</h3>
              <Field label="Nouveau mot de passe" hint="8 caractères minimum">
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
              </Field>
              <Field label="Confirmer le mot de passe">
                <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
              </Field>
              <div className="flex justify-end pt-1">
                <Button type="submit" size="sm" variant="primary" disabled={saving}>
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />} Mettre à jour
                </Button>
              </div>
            </form>
          </>
        ) : (
          <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
            Mode démonstration locale : les habilitations et le changement de mot de passe sont disponibles lorsque le backend Supabase est actif.
          </p>
        )}
      </div>
    </Modal>
  );
}

function ShareDialog({
  document,
  backendActive,
  canManageShares,
  userId,
  onClose,
  onToast,
  onShareAudit,
}: {
  document: ArchiveDocument;
  backendActive: boolean;
  canManageShares: boolean;
  userId?: string;
  onClose: () => void;
  onToast: (title: string, description?: string, kind?: ToastKind) => void;
  onShareAudit: (doc: ArchiveDocument, detail?: string) => void;
}) {
  const [password, setPassword] = useState(true);
  const [download, setDownload] = useState(false);
  const [expiry, setExpiry] = useState("7");
  const [demoLink] = useState(() => `https://archidoc.entreprise.gn/s/${document.id}-${Math.random().toString(36).slice(2, 9)}`);
  const [shares, setShares] = useState<DocumentShare[]>([]);
  const [loadingShares, setLoadingShares] = useState(backendActive);
  const [creatingShare, setCreatingShare] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [latestSignedUrl, setLatestSignedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!backendActive) return;
    let cancelled = false;
    setLoadingShares(true);
    fetchDocumentShares(document.id)
      .then((rows) => { if (!cancelled) setShares(rows); })
      .catch((error) => { if (!cancelled) onToast("Chargement impossible", errorMessage(error), "error"); })
      .finally(() => { if (!cancelled) setLoadingShares(false); });
    return () => { cancelled = true; };
  }, [backendActive, document.id, onToast]);

  const copyDemo = async () => {
    const copied = await copyText(demoLink);
    onShareAudit(document);
    onToast(
      copied ? "Lien de démonstration copié" : "Copie automatique bloquée",
      copied
        ? "Ce lien ne donne accès à aucun document tant que le service de partage externe n’est pas déployé."
        : "Sélectionnez le lien affiché puis utilisez Ctrl+C. Aucun document n’est exposé par cet aperçu.",
      copied ? "info" : "warning",
    );
  };

  const createRealShare = async () => {
    if (!backendActive || !userId) return;
    setCreatingShare(true);
    try {
      const share = await createDocumentShare({
        documentId: document.id,
        storagePath: document.storagePath,
        expiresDays: Number(expiry) || 7,
        passwordRequired: password,
        allowDownload: download,
        userId,
      });
      setShares((prev) => [share, ...prev]);
      const urlToCopy = share.signedUrl ?? share.token;
      setLatestSignedUrl(share.signedUrl ?? null);
      const copied = await copyText(urlToCopy);
      onShareAudit(document, `Partage temporaire (${expiry} j) — ${document.title}`);
      onToast(
        share.signedUrl ? "Lien sécurisé généré" : "Partage enregistré",
        share.signedUrl
          ? (copied ? "L’URL signée temporaire a été copiée dans le presse-papiers." : "L’URL signée est affichée ci-dessous pour copie manuelle.")
          : "Partage enregistré dans Supabase (ce document n’a pas encore de binaire associé).",
        "success",
      );
    } catch (error) {
      onToast("Partage impossible", errorMessage(error), "error");
    } finally {
      setCreatingShare(false);
    }
  };

  const revoke = async (shareId: string) => {
    setRevokingId(shareId);
    try {
      await revokeDocumentShare(shareId);
      setShares((prev) => prev.map((s) => (s.id === shareId ? { ...s, revoked: true } : s)));
      onShareAudit(document, `Révocation de partage — ${document.title}`);
      onToast("Partage révoqué", "L’enregistrement a été marqué comme révoqué.", "info");
    } catch (error) {
      onToast("Révocation impossible", errorMessage(error), "error");
    } finally {
      setRevokingId(null);
    }
  };

  if (!backendActive) {
    return (
      <Modal
        open
        onClose={onClose}
        title="Aperçu du partage sécurisé"
        description="Configurez les options d’un futur lien temporaire. Le service de partage externe n’est pas encore déployé."
        size="md"
        footer={<><Button variant="secondary" onClick={onClose}>Fermer</Button><Button variant="primary" onClick={copyDemo}><Copy size={15} /> Copier le lien de démonstration</Button></>}
      >
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><Share2 size={19} /></span><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{document.title}</p><p className="mt-0.5 font-mono text-[9.5px] text-slate-400">{document.reference}</p></div><Badge tone="amber" className="ml-auto">{document.confidentiality}</Badge></div>
          <Field label="Lien de démonstration"><div className="flex gap-2"><Input readOnly value={demoLink} className="font-mono !text-[10px]" /><Button variant="secondary" size="icon" onClick={copyDemo} aria-label="Copier le lien de démonstration"><Copy size={15} /></Button></div></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Expiration du lien"><select value={expiry} onChange={(e) => setExpiry(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] dark:border-slate-700 dark:bg-slate-900"><option value="1">24 heures</option><option value="7">7 jours</option><option value="30">30 jours</option></select></Field>
            <Field label="Niveau d’accès"><Input readOnly value={download ? "Lecture + téléchargement" : "Lecture seule"} /></Field>
          </div>
          <div className="rounded-2xl border border-slate-200 px-3 py-2 dark:border-slate-700">
            <Checkbox checked={password} onChange={setPassword} label="Exiger un mot de passe" description="Un code à usage unique sera généré" />
            <Checkbox checked={download} onChange={setDownload} label="Autoriser le téléchargement" description="Sinon, consultation dans la visionneuse uniquement" />
          </div>
          <div className="flex items-start gap-2.5 rounded-xl bg-amber-50/70 p-3.5 text-[10.5px] leading-relaxed text-amber-700 dark:bg-amber-500/[0.06] dark:text-amber-300"><ShieldCheck size={15} className="mt-0.5 shrink-0" /><p>Ce lien est un aperçu non fonctionnel. Après raccordement du service de partage, chaque ouverture pourra être journalisée et le lien révoqué.</p></div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Partage sécurisé"
      description="Générez un partage tracé dans Supabase et, si le binaire est stocké, une URL signée temporaire."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Fermer</Button>
          {canManageShares && (
            <Button variant="primary" disabled={creatingShare} onClick={() => { void createRealShare(); }}>
              {creatingShare ? <Loader2 size={15} className="animate-spin" /> : <Share2 size={15} />}
              {creatingShare ? "Génération…" : "Créer le lien temporaire"}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"><Share2 size={19} /></span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{document.title}</p>
            <p className="mt-0.5 font-mono text-[9.5px] text-slate-400">{document.reference}</p>
          </div>
          <Badge tone="amber" className="ml-auto">{document.confidentiality}</Badge>
        </div>

        {latestSignedUrl && (
          <Field label="Lien signé généré">
            <div className="flex gap-2">
              <Input readOnly value={latestSignedUrl} className="font-mono !text-[10px]" />
              <Button variant="secondary" size="icon" onClick={() => { void copyText(latestSignedUrl); onToast("Lien copié", undefined, "success"); }} aria-label="Copier le lien signé">
                <Copy size={15} />
              </Button>
            </div>
          </Field>
        )}

        {canManageShares ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Expiration du lien">
                <select value={expiry} onChange={(e) => setExpiry(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] dark:border-slate-700 dark:bg-slate-900">
                  <option value="1">24 heures</option>
                  <option value="7">7 jours</option>
                  <option value="30">30 jours</option>
                </select>
              </Field>
              <Field label="Niveau d’accès"><Input readOnly value={download ? "Lecture + téléchargement" : "Consultation signée"} /></Field>
            </div>
            <div className="rounded-2xl border border-slate-200 px-3 py-2 dark:border-slate-700">
              <Checkbox checked={password} onChange={setPassword} label="Exiger un mot de passe" description="Marqueur de politique enregistré sur le partage" />
              <Checkbox checked={download} onChange={setDownload} label="Forcer le téléchargement" description="Sinon, ouverture directe dans le navigateur" />
            </div>
          </>
        ) : (
          <div className="rounded-xl bg-slate-50 px-3.5 py-3 text-[11px] text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
            Consultation seule : votre rôle ne permet pas d’émettre ou révoquer des partages.
          </div>
        )}

        <div>
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Partages enregistrés ({shares.length})</p>
          <div className="mt-2 max-h-44 space-y-2 overflow-y-auto">
            {loadingShares ? (
              <div className="flex items-center gap-2 py-3 text-xs text-slate-400"><Loader2 size={14} className="animate-spin" /> Chargement…</div>
            ) : shares.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-[11px] text-slate-400 dark:border-slate-700">Aucun partage actif pour ce document.</p>
            ) : (
              shares.map((s) => {
                const expired = new Date(s.expiresAt).getTime() < Date.now();
                return (
                  <div key={s.id} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-[11px] dark:border-slate-700">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-[10px] text-slate-600 dark:text-slate-300">Jeton {s.token.slice(0, 12)}…</p>
                      <p className="text-[10px] text-slate-400">Expire le {fmtDate(s.expiresAt.slice(0, 10))} · {s.allowDownload ? "Téléchargement" : "Lecture"}</p>
                    </div>
                    <Badge tone={s.revoked ? "red" : expired ? "slate" : "green"}>{s.revoked ? "Révoqué" : expired ? "Expiré" : "Actif"}</Badge>
                    {canManageShares && !s.revoked && !expired && (
                      <Button size="sm" variant="ghost" disabled={revokingId === s.id} onClick={() => { void revoke(s.id); }}>
                        {revokingId === s.id ? "…" : "Révoquer"}
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}