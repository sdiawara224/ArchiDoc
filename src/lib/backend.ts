import type { Session } from "@supabase/supabase-js";
import { requireSupabase } from "./supabase";
import { sha256File, uid } from "./crypto";
import {
  INITIAL_ALERTS,
  INITIAL_AUDIT,
  INITIAL_CONTRACTS,
  INITIAL_DOCUMENTS,
  AUTO_ALERT_PREFIX,
  type AlertItem,
  type ArchiveDocument,
  type AuditEntry,
  type ClassificationPlanEntry,
  type Contract,
  type Department,
  type DocumentShare,
  type DocumentVersion,
  type WorkflowRequest,
  type WorkflowRule,
} from "./archidoc";

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  role: string;
  department: Department | null;
  initials: string;
  color: string;
  twoFactor: boolean;
  status: string;
}

export interface BackendData {
  documents: ArchiveDocument[];
  contracts: Contract[];
  alerts: AlertItem[];
  audit: AuditEntry[];
}

interface DocumentVersionRow {
  id: string;
  version: number;
  storage_path: string | null;
  size: number | string;
  hash: string;
  note: string;
  created_at: string;
  creator?: { full_name: string } | { full_name: string }[] | null;
}

interface DocumentRow {
  id: string;
  reference: string;
  title: string;
  type: ArchiveDocument["type"];
  department: Department;
  doc_date: string;
  author: string;
  party: string;
  confidentiality: ArchiveDocument["confidentiality"];
  retention: string;
  lifecycle: ArchiveDocument["lifecycle"];
  size: number | string;
  format: ArchiveDocument["format"];
  version: number;
  hash: string;
  tags: string[] | null;
  paper_location: string | null;
  contract_id: string | null;
  ocr: boolean;
  storage_path: string | null;
  legal_hold: boolean;
  versions?: DocumentVersionRow[] | null;
}

interface ContractRow {
  id: string;
  reference: string;
  title: string;
  category: Contract["category"];
  party: string;
  department: Department;
  manager: string;
  amount: number | string;
  currency: Contract["currency"];
  payment_terms: string;
  signed_at: string | null;
  starts_at: string;
  duration_months: number;
  end_date: string;
  renewal: Contract["renewal"];
  notice_days: number;
  notice_deadline: string;
  status: Contract["status"];
  confidentiality: Contract["confidentiality"];
  penalties: string | null;
  guarantees: string | null;
  avenants: number;
  obligations?: { id: string; label: string; due_date: string; done: boolean }[] | null;
  history?: { id: string; entry_date: string; label: string; author: string }[] | null;
}

interface AlertRow {
  id: string;
  contract_id: string;
  kind: AlertItem["kind"];
  due_date: string;
  message: string;
  priority: AlertItem["priority"];
  treated: boolean;
  channels: AlertItem["channels"] | null;
}

interface AuditRow {
  id: number;
  occurred_at: string;
  user_name: string;
  role: string;
  action: AuditEntry["action"];
  target: string;
  target_ref: string;
  ip: string;
  result: AuditEntry["result"];
}

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  department: Department | null;
  initials: string;
  color: string;
  two_factor: boolean;
  status: string;
}

function message(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error && "message" in error) return String((error as { message: unknown }).message);
  return "Erreur inconnue";
}

function creatorName(creator: DocumentVersionRow["creator"], fallback: string): string {
  if (!creator) return fallback;
  const record = Array.isArray(creator) ? creator[0] : creator;
  return record?.full_name || fallback;
}

function mapDocumentVersion(row: DocumentVersionRow, fallbackAuthor: string): DocumentVersion {
  return {
    id: row.id,
    version: row.version,
    date: row.created_at.slice(0, 10),
    author: creatorName(row.creator, fallbackAuthor),
    size: Number(row.size),
    hash: row.hash,
    note: row.note || "Versement enregistré",
    storagePath: row.storage_path ?? undefined,
  };
}

function inferFormat(filename: string, fallback: ArchiveDocument["format"]): ArchiveDocument["format"] {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "PDF";
  if (ext === "doc" || ext === "docx") return "DOCX";
  if (ext === "xls" || ext === "xlsx" || ext === "csv") return "XLSX";
  if (ext === "png") return "PNG";
  if (ext === "jpg" || ext === "jpeg") return "JPG";
  if (ext === "webp") return "WEBP";
  if (ext === "eml") return "EML";
  if (ext === "dwg" || ext === "dxf") return "DWG";
  return fallback;
}

function mapDocument(row: DocumentRow): ArchiveDocument {
  const versions = (row.versions ?? [])
    .map((item) => mapDocumentVersion(item, row.author))
    .sort((a, b) => b.version - a.version);
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    type: row.type,
    department: row.department,
    date: row.doc_date,
    author: row.author,
    party: row.party,
    confidentiality: row.confidentiality,
    retention: row.retention,
    lifecycle: row.lifecycle,
    size: Number(row.size),
    format: row.format,
    version: row.version,
    hash: row.hash,
    tags: row.tags ?? [],
    paperLocation: row.paper_location ?? undefined,
    contractId: row.contract_id ?? undefined,
    ocr: row.ocr,
    storagePath: row.storage_path ?? undefined,
    legalHold: row.legal_hold,
    versions: versions.length > 0 ? versions : undefined,
  };
}

function mapContract(row: ContractRow): Contract {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    category: row.category,
    party: row.party,
    department: row.department,
    manager: row.manager,
    amount: Number(row.amount),
    currency: row.currency,
    paymentTerms: row.payment_terms,
    signedAt: row.signed_at ?? "",
    startsAt: row.starts_at,
    durationMonths: row.duration_months,
    endDate: row.end_date,
    renewal: row.renewal,
    noticeDays: row.notice_days,
    noticeDeadline: row.notice_deadline,
    status: row.status,
    confidentiality: row.confidentiality,
    penalties: row.penalties ?? undefined,
    guarantees: row.guarantees ?? undefined,
    obligations: (row.obligations ?? []).map((item) => ({
      id: item.id,
      label: item.label,
      dueDate: item.due_date,
      done: item.done,
    })),
    avenants: row.avenants,
    history: (row.history ?? [])
      .map((item) => ({ id: item.id, date: item.entry_date, label: item.label, author: item.author }))
      .sort((a, b) => b.date.localeCompare(a.date)),
  };
}

function mapAlert(row: AlertRow): AlertItem {
  return {
    id: row.id,
    contractId: row.contract_id,
    kind: row.kind,
    dueDate: row.due_date,
    message: row.message,
    priority: row.priority,
    treated: row.treated,
    channels: row.channels ?? ["Application"],
  };
}

function mapAudit(row: AuditRow): AuditEntry {
  return {
    id: String(row.id),
    date: row.occurred_at,
    user: row.user_name,
    role: row.role,
    action: row.action,
    target: row.target,
    targetRef: row.target_ref,
    ip: row.ip,
    result: row.result,
  };
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    department: row.department,
    initials: row.initials,
    color: row.color,
    twoFactor: row.two_factor,
    status: row.status,
  };
}

export async function getSession(): Promise<Session | null> {
  const { data, error } = await requireSupabase().auth.getSession();
  if (error) throw new Error(message(error));
  return data.session;
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await requireSupabase().auth.signInWithPassword({ email, password });
  if (error) throw new Error(message(error));
}

export async function signUp(email: string, password: string, fullName: string): Promise<"signed-in" | "confirm-email"> {
  const { data, error } = await requireSupabase().auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) throw new Error(message(error));
  return data.session ? "signed-in" : "confirm-email";
}

export async function signOut(): Promise<void> {
  const { error } = await requireSupabase().auth.signOut();
  if (error) throw new Error(message(error));
}

export async function resetPassword(email: string): Promise<void> {
  const redirectTo = typeof window !== "undefined" ? window.location.origin : undefined;
  const { error } = await requireSupabase().auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined);
  if (error) throw new Error(message(error));
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await requireSupabase().auth.updateUser({ password });
  if (error) throw new Error(message(error));
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await requireSupabase().from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw new Error(message(error));
  return data ? mapProfile(data as ProfileRow) : null;
}

export async function loadBackendData(): Promise<BackendData> {
  const db = requireSupabase();
  const [documentsResult, contractsResult, alertsResult, auditResult] = await Promise.all([
    db.from("documents").select("*, versions:document_versions(*, creator:profiles(full_name))").is("deleted_at", null).order("doc_date", { ascending: false }),
    db.from("contracts").select("*, obligations:contract_obligations(*), history:contract_history(*)").order("created_at", { ascending: false }),
    db.from("alerts").select("*").order("due_date", { ascending: true }),
    db.from("audit_log").select("*").order("occurred_at", { ascending: false }).limit(250),
  ]);
  if (documentsResult.error) throw new Error(message(documentsResult.error));
  if (contractsResult.error) throw new Error(message(contractsResult.error));
  if (alertsResult.error) throw new Error(message(alertsResult.error));
  if (auditResult.error) throw new Error(message(auditResult.error));
  return {
    documents: ((documentsResult.data ?? []) as DocumentRow[]).map(mapDocument),
    contracts: ((contractsResult.data ?? []) as ContractRow[]).map(mapContract),
    alerts: ((alertsResult.data ?? []) as AlertRow[]).map(mapAlert),
    audit: ((auditResult.data ?? []) as AuditRow[]).map(mapAudit),
  };
}

export async function persistDocument(doc: ArchiveDocument, userId: string, file?: File): Promise<ArchiveDocument> {
  const db = requireSupabase();
  let storagePath = doc.storagePath ?? null;

  if (file) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_");
    storagePath = `${userId}/${doc.id}/${Date.now()}-${safeName}`;
    const upload = await db.storage.from("archives").upload(storagePath, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
    if (upload.error) throw new Error(message(upload.error));
  }

  const row = {
    id: doc.id,
    reference: doc.reference,
    title: doc.title,
    type: doc.type,
    department: doc.department,
    doc_date: doc.date,
    author: doc.author,
    party: doc.party,
    confidentiality: doc.confidentiality,
    retention: doc.retention,
    lifecycle: doc.lifecycle,
    size: doc.size,
    format: doc.format,
    version: doc.version,
    hash: doc.hash,
    tags: doc.tags,
    paper_location: doc.paperLocation ?? null,
    contract_id: doc.contractId ?? null,
    ocr: doc.ocr ?? false,
    storage_path: storagePath,
    legal_hold: doc.legalHold ?? false,
    created_by: userId,
  };

  const { error } = await db.from("documents").insert(row);
  if (error) {
    if (file && storagePath) await db.storage.from("archives").remove([storagePath]);
    throw new Error(message(error));
  }

  if (file && storagePath) {
    const version = await db.from("document_versions").insert({
      document_id: doc.id,
      version: doc.version,
      storage_path: storagePath,
      size: doc.size,
      hash: doc.hash,
      note: "Versement initial",
      created_by: userId,
    });
    if (version.error) {
      // La suppression directe est réservée à la corbeille. Le rollback passe
      // par une fonction SQL étroite : créateur, document récent, sans version.
      const rollback = await db.rpc("rollback_failed_document", { p_document_id: doc.id });
      if (rollback.error) throw new Error(message(rollback.error));
      const removed = await db.storage.from("archives").remove([storagePath]);
      if (removed.error) throw new Error(message(removed.error));
      throw new Error(message(version.error));
    }
  }

  return {
    ...doc,
    storagePath: storagePath ?? undefined,
    versions: [
      {
        id: `${doc.id}-v${doc.version}`,
        version: doc.version,
        date: doc.date,
        author: doc.author,
        size: doc.size,
        hash: doc.hash,
        note: "Versement initial",
        storagePath: storagePath ?? undefined,
      },
    ],
  };
}

export async function persistDocumentVersion(
  doc: ArchiveDocument,
  file: File,
  note: string,
  userId: string,
  authorName: string,
): Promise<ArchiveDocument> {
  const db = requireSupabase();
  const nextVersion = doc.version + 1;
  const hash = await sha256File(file);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_");
  const storagePath = `${userId}/${doc.id}/${Date.now()}-v${nextVersion}-${safeName}`;
  const format = inferFormat(file.name, doc.format);
  const today = new Date().toISOString().slice(0, 10);
  const cleanNote = note.trim() || `Nouvelle version v${nextVersion}`;

  const upload = await db.storage.from("archives").upload(storagePath, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });
  if (upload.error) throw new Error(message(upload.error));

  const versionRow = await db
    .from("document_versions")
    .insert({
      document_id: doc.id,
      version: nextVersion,
      storage_path: storagePath,
      size: file.size,
      hash,
      note: cleanNote,
      created_by: userId,
    })
    .select("id")
    .maybeSingle();

  if (versionRow.error || !versionRow.data) {
    await db.storage.from("archives").remove([storagePath]);
    throw new Error(versionRow.error ? message(versionRow.error) : "Action refusée selon vos habilitations.");
  }

  const updated = await db
    .from("documents")
    .update({
      version: nextVersion,
      size: file.size,
      hash,
      storage_path: storagePath,
      format,
      doc_date: today,
    })
    .eq("id", doc.id)
    .select("id")
    .maybeSingle();

  if (updated.error || !updated.data) {
    await db.from("document_versions").delete().eq("id", versionRow.data.id);
    await db.storage.from("archives").remove([storagePath]);
    throw new Error(updated.error ? message(updated.error) : "Mise à jour du document refusée selon vos habilitations.");
  }

  const entry: DocumentVersion = {
    id: versionRow.data.id,
    version: nextVersion,
    date: today,
    author: authorName,
    size: file.size,
    hash,
    note: cleanNote,
    storagePath,
  };
  const existingVersions: DocumentVersion[] = doc.versions && doc.versions.length > 0
    ? doc.versions
    : [{
        id: `${doc.id}-v${doc.version}`,
        version: doc.version,
        date: doc.date,
        author: doc.author,
        size: doc.size,
        hash: doc.hash,
        note: "Versement initial",
        storagePath: doc.storagePath,
      }];

  return {
    ...doc,
    version: nextVersion,
    size: file.size,
    hash,
    storagePath,
    format,
    date: today,
    versions: [entry, ...existingVersions],
  };
}

export async function persistContract(contract: Contract, userId: string): Promise<void> {
  const db = requireSupabase();
  const row = {
    id: contract.id,
    reference: contract.reference,
    title: contract.title,
    category: contract.category,
    party: contract.party,
    department: contract.department,
    manager: contract.manager,
    amount: contract.amount,
    currency: contract.currency,
    payment_terms: contract.paymentTerms,
    signed_at: contract.signedAt || null,
    starts_at: contract.startsAt,
    duration_months: contract.durationMonths,
    end_date: contract.endDate,
    renewal: contract.renewal,
    notice_days: contract.noticeDays,
    notice_deadline: contract.noticeDeadline,
    status: contract.status,
    confidentiality: contract.confidentiality,
    penalties: contract.penalties ?? null,
    guarantees: contract.guarantees ?? null,
    avenants: contract.avenants,
    created_by: userId,
  };

  const saved = await db.from("contracts").upsert(row, { onConflict: "id" });
  if (saved.error) throw new Error(message(saved.error));

  // La liste applicative fait foi : même vide, elle doit supprimer les
  // obligations retirées du contrat. Sinon une suppression côté interface
  // laissait d'anciennes échéances actives dans Supabase.
  const removed = await db.from("contract_obligations").delete().eq("contract_id", contract.id);
  if (removed.error) throw new Error(message(removed.error));
  if (contract.obligations.length > 0) {
    const obligations = await db.from("contract_obligations").insert(
      contract.obligations.map((item) => ({
        id: item.id,
        contract_id: contract.id,
        label: item.label,
        due_date: item.dueDate,
        done: item.done,
      })),
    );
    if (obligations.error) throw new Error(message(obligations.error));
  }

  if (contract.history.length > 0) {
    const history = await db.from("contract_history").upsert(
      contract.history.map((item) => ({
        id: item.id,
        contract_id: contract.id,
        entry_date: item.date,
        label: item.label,
        author: item.author,
      })),
      { onConflict: "id", ignoreDuplicates: true },
    );
    if (history.error) throw new Error(message(history.error));
  }
}

export async function createAlert(alert: AlertItem): Promise<void> {
  const { error } = await requireSupabase().from("alerts").insert({
    id: alert.id,
    contract_id: alert.contractId,
    kind: alert.kind,
    due_date: alert.dueDate,
    message: alert.message,
    priority: alert.priority,
    treated: alert.treated,
    channels: alert.channels,
  });
  if (error) throw new Error(message(error));
}

export async function deleteAutomaticAlerts(contractId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from("alerts")
    .delete()
    .eq("contract_id", contractId)
    .like("message", `${AUTO_ALERT_PREFIX}%`);
  if (error) throw new Error(message(error));
}

export async function persistAlertTreatment(id: string, treated: boolean): Promise<void> {
  const { data, error } = await requireSupabase().from("alerts").update({ treated }).eq("id", id).select("id").maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Action refusée ou alerte introuvable selon vos habilitations.");
}

export async function persistAllAlertsTreated(): Promise<number> {
  const { data, error } = await requireSupabase().from("alerts").update({ treated: true }).eq("treated", false).select("id");
  if (error) throw new Error(message(error));
  return (data ?? []).length;
}

export async function appendAudit(entry: AuditEntry, userId: string): Promise<void> {
  const { error } = await requireSupabase().from("audit_log").insert({
    user_id: userId,
    user_name: entry.user,
    role: entry.role,
    action: entry.action,
    target: entry.target,
    target_ref: entry.targetRef,
    ip: entry.ip,
    result: entry.result,
  });
  if (error) throw new Error(message(error));
}

export async function signedDownloadUrl(storagePath: string): Promise<string> {
  const { data, error } = await requireSupabase().storage.from("archives").createSignedUrl(storagePath, 120);
  if (error) throw new Error(message(error));
  return data.signedUrl;
}

export async function seedBackendDemo(userId: string): Promise<{ documents: number; contracts: number; alerts: number }> {
  const db = requireSupabase();
  const contractIds = new Map<string, string>();
  INITIAL_CONTRACTS.forEach((contract) => contractIds.set(contract.id, uid()));

  const contractRows = INITIAL_CONTRACTS.map((contract) => ({
    id: contractIds.get(contract.id)!,
    reference: contract.reference,
    title: contract.title,
    category: contract.category,
    party: contract.party,
    department: contract.department,
    manager: contract.manager,
    amount: contract.amount,
    currency: contract.currency,
    payment_terms: contract.paymentTerms,
    signed_at: contract.signedAt || null,
    starts_at: contract.startsAt,
    duration_months: contract.durationMonths,
    end_date: contract.endDate,
    renewal: contract.renewal,
    notice_days: contract.noticeDays,
    notice_deadline: contract.noticeDeadline,
    status: contract.status,
    confidentiality: contract.confidentiality,
    penalties: contract.penalties ?? null,
    guarantees: contract.guarantees ?? null,
    avenants: contract.avenants,
    created_by: userId,
  }));

  const insertedContracts = await db.from("contracts").insert(contractRows);
  if (insertedContracts.error) throw new Error(message(insertedContracts.error));

  const obligations = INITIAL_CONTRACTS.flatMap((contract) =>
    contract.obligations.map((item) => ({
      id: uid(),
      contract_id: contractIds.get(contract.id)!,
      label: item.label,
      due_date: item.dueDate,
      done: item.done,
    })),
  );
  if (obligations.length > 0) {
    const result = await db.from("contract_obligations").insert(obligations);
    if (result.error) throw new Error(message(result.error));
  }

  const history = INITIAL_CONTRACTS.flatMap((contract) =>
    contract.history.map((item) => ({
      id: uid(),
      contract_id: contractIds.get(contract.id)!,
      entry_date: item.date,
      label: item.label,
      author: item.author,
    })),
  );
  if (history.length > 0) {
    const result = await db.from("contract_history").insert(history);
    if (result.error) throw new Error(message(result.error));
  }

  const documentRows = INITIAL_DOCUMENTS.map((doc) => ({
    id: uid(),
    reference: doc.reference,
    title: doc.title,
    type: doc.type,
    department: doc.department,
    doc_date: doc.date,
    author: doc.author,
    party: doc.party,
    confidentiality: doc.confidentiality,
    retention: doc.retention,
    lifecycle: doc.lifecycle,
    size: doc.size,
    format: doc.format,
    version: doc.version,
    hash: doc.hash,
    tags: doc.tags,
    paper_location: doc.paperLocation ?? null,
    contract_id: doc.contractId ? contractIds.get(doc.contractId) ?? null : null,
    ocr: doc.ocr ?? false,
    storage_path: null,
    legal_hold: doc.legalHold ?? false,
    created_by: userId,
  }));
  const insertedDocuments = await db.from("documents").insert(documentRows);
  if (insertedDocuments.error) throw new Error(message(insertedDocuments.error));

  const alertRows = INITIAL_ALERTS.map((alert) => ({
    id: uid(),
    contract_id: contractIds.get(alert.contractId)!,
    kind: alert.kind,
    due_date: alert.dueDate,
    message: alert.message,
    priority: alert.priority,
    treated: alert.treated,
    channels: alert.channels,
  }));
  const insertedAlerts = await db.from("alerts").insert(alertRows);
  if (insertedAlerts.error) throw new Error(message(insertedAlerts.error));

  const auditRows = INITIAL_AUDIT.map((entry) => ({
    occurred_at: entry.date,
    user_id: null,
    user_name: entry.user,
    role: entry.role,
    action: entry.action,
    target: entry.target,
    target_ref: entry.targetRef,
    ip: entry.ip,
    result: entry.result,
  }));
  const insertedAudit = await db.from("audit_log").insert(auditRows);
  if (insertedAudit.error) throw new Error(message(insertedAudit.error));

  return { documents: documentRows.length, contracts: contractRows.length, alerts: alertRows.length };
}
export async function fetchTrashedDocuments(): Promise<ArchiveDocument[]> {
  const { data, error } = await requireSupabase()
    .from("documents")
    .select("*, versions:document_versions(*, creator:profiles(full_name))")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });
  if (error) throw new Error(message(error));
  return ((data ?? []) as DocumentRow[]).map(mapDocument);
}

export async function trashDocument(id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from("documents")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Action refusée ou document introuvable selon vos habilitations.");
}

export async function restoreDocument(id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from("documents")
    .update({ deleted_at: null })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Restauration refusée ou document introuvable.");
}

export async function setDocumentLegalHold(id: string, legalHold: boolean): Promise<void> {
  const { data, error } = await requireSupabase()
    .from("documents")
    .update({ legal_hold: legalHold })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Action refusée : seul un profil habilité peut modifier le gel juridique.");
}

export async function updateDocumentMetadata(
  id: string,
  changes: Partial<Pick<ArchiveDocument, "title" | "party" | "confidentiality" | "retention" | "lifecycle" | "paperLocation" | "tags">>,
): Promise<void> {
  const patch: Record<string, unknown> = {};
  if (changes.title !== undefined) patch.title = changes.title;
  if (changes.party !== undefined) patch.party = changes.party;
  if (changes.confidentiality !== undefined) patch.confidentiality = changes.confidentiality;
  if (changes.retention !== undefined) patch.retention = changes.retention;
  if (changes.lifecycle !== undefined) patch.lifecycle = changes.lifecycle;
  if (changes.paperLocation !== undefined) patch.paper_location = changes.paperLocation || null;
  if (changes.tags !== undefined) patch.tags = changes.tags;
  if (Object.keys(patch).length === 0) return;

  const { data, error } = await requireSupabase()
    .from("documents")
    .update(patch)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Modification refusée ou document introuvable selon vos habilitations.");
}

export async function deleteDocumentPermanently(id: string, storagePath?: string, extraStoragePaths: string[] = []): Promise<void> {
  const db = requireSupabase();
  // La policy de stockage vérifie que la fiche document existe encore :
  // les binaires (courant et versions) doivent donc être supprimés avant la ligne SQL.
  const paths = Array.from(new Set([storagePath, ...extraStoragePaths].filter((path): path is string => Boolean(path))));
  if (paths.length > 0) {
    const removed = await db.storage.from("archives").remove(paths);
    if (removed.error) throw new Error(message(removed.error));
  }
  const { data, error } = await db.from("documents").delete().eq("id", id).select("id").maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Suppression définitive refusée ou document introuvable.");
}

export async function fetchProfiles(): Promise<Profile[]> {
  const { data, error } = await requireSupabase()
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw new Error(message(error));
  return ((data ?? []) as ProfileRow[]).map(mapProfile);
}

export async function updateProfileAccess(
  id: string,
  changes: { role?: string; department?: Department | null; status?: string; twoFactor?: boolean },
): Promise<void> {
  const patch: Record<string, unknown> = {};
  if (changes.role !== undefined) patch.role = changes.role;
  if (changes.department !== undefined) patch.department = changes.department;
  if (changes.status !== undefined) patch.status = changes.status;
  if (changes.twoFactor !== undefined) patch.two_factor = changes.twoFactor;
  const { data, error } = await requireSupabase().from("profiles").update(patch).eq("id", id).select("id").maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Modification refusée : seul un administrateur peut modifier les habilitations.");
}

export async function updateOwnProfile(
  id: string,
  fullName: string,
): Promise<{ fullName: string; initials: string }> {
  const trimmed = fullName.trim();
  const parts = trimmed.split(/\s+/).filter(Boolean);
  const initials = ((parts[0]?.[0] ?? "A") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "D")).toUpperCase().slice(0, 2);
  const { data, error } = await requireSupabase()
    .from("profiles")
    .update({ full_name: trimmed, initials })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Mise à jour du profil refusée.");
  return { fullName: trimmed, initials };
}

interface ShareRow {
  id: string;
  document_id: string;
  token: string;
  expires_at: string;
  password_required: boolean;
  allow_download: boolean;
  revoked: boolean;
  created_at: string;
}

function mapShare(row: ShareRow, signedUrl?: string): DocumentShare {
  return {
    id: row.id,
    documentId: row.document_id,
    token: row.token,
    expiresAt: row.expires_at,
    passwordRequired: row.password_required,
    allowDownload: row.allow_download,
    revoked: row.revoked,
    createdAt: row.created_at,
    signedUrl,
  };
}

export async function fetchDocumentShares(documentId: string): Promise<DocumentShare[]> {
  const { data, error } = await requireSupabase()
    .from("shares")
    .select("*")
    .eq("document_id", documentId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw new Error(message(error));
  return ((data ?? []) as ShareRow[]).map((row) => mapShare(row));
}

export async function createDocumentShare(params: {
  documentId: string;
  storagePath?: string;
  expiresDays: number;
  passwordRequired: boolean;
  allowDownload: boolean;
  userId: string;
}): Promise<DocumentShare> {
  const db = requireSupabase();
  const expiresSeconds = Math.max(1, params.expiresDays) * 24 * 60 * 60;
  const expiresAt = new Date(Date.now() + expiresSeconds * 1000).toISOString();

  const { data, error } = await db
    .from("shares")
    .insert({
      document_id: params.documentId,
      expires_at: expiresAt,
      password_required: params.passwordRequired,
      allow_download: params.allowDownload,
      created_by: params.userId,
    })
    .select("*")
    .maybeSingle();

  if (error) throw new Error(message(error));
  if (!data) throw new Error("Création du partage refusée selon vos habilitations.");

  let signedUrl: string | undefined;
  if (params.storagePath) {
    const signed = await db.storage
      .from("archives")
      .createSignedUrl(params.storagePath, expiresSeconds, params.allowDownload ? { download: true } : undefined);
    if (!signed.error && signed.data?.signedUrl) {
      signedUrl = signed.data.signedUrl;
    }
  }

  return mapShare(data as ShareRow, signedUrl);
}

export async function revokeDocumentShare(shareId: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from("shares")
    .update({ revoked: true })
    .eq("id", shareId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Révocation refusée ou partage introuvable selon vos habilitations.");
}

interface WorkflowRequestRow {
  id: string;
  reference: string;
  title: string;
  requester_name: string;
  requester_initials: string;
  requester_color: string;
  department: Department;
  document_id: string | null;
  contract_id: string | null;
  amount: number | string;
  current_step: number;
  step_label: string;
  priority: WorkflowRequest["priority"];
  due_date: string;
  status: WorkflowRequest["status"];
  last_comment: string | null;
  comments_count: number;
  decided_at: string | null;
}

interface WorkflowRuleRow {
  id: string;
  amount_range: string;
  validators: string;
  steps_label: string;
  delay_label: string;
}

interface ClassificationPlanRow {
  code: string;
  label: string;
  retention: string;
  children: string[] | null;
}

function mapWorkflowRequest(row: WorkflowRequestRow): WorkflowRequest {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    requester: row.requester_name,
    initials: row.requester_initials,
    color: row.requester_color,
    department: row.department,
    documentId: row.document_id ?? undefined,
    contractId: row.contract_id ?? undefined,
    amount: Number(row.amount),
    currentStep: row.current_step,
    step: row.step_label,
    priority: row.priority,
    due: row.due_date,
    status: row.status,
    comments: row.comments_count,
    lastComment: row.last_comment ?? undefined,
    decidedAt: row.decided_at ?? undefined,
  };
}

export async function fetchWorkflowRequests(): Promise<WorkflowRequest[]> {
  const { data, error } = await requireSupabase()
    .from("workflow_requests")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(message(error));
  return ((data ?? []) as WorkflowRequestRow[]).map(mapWorkflowRequest);
}

export async function createWorkflowRequest(
  input: {
    reference: string;
    title: string;
    department: Department;
    documentId?: string;
    contractId?: string;
    amount: number;
    priority: WorkflowRequest["priority"];
    due: string;
    requesterName: string;
    requesterInitials: string;
  },
  userId: string,
): Promise<WorkflowRequest> {
  const { data, error } = await requireSupabase()
    .from("workflow_requests")
    .insert({
      reference: input.reference,
      title: input.title,
      requester_id: userId,
      requester_name: input.requesterName,
      requester_initials: input.requesterInitials,
      department: input.department,
      document_id: input.documentId || null,
      contract_id: input.contractId || null,
      amount: input.amount,
      current_step: 4,
      step_label: "Validation",
      priority: input.priority,
      due_date: input.due,
      status: "En attente",
    })
    .select("*")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Création de la demande refusée selon vos habilitations.");
  return mapWorkflowRequest(data as WorkflowRequestRow);
}

export async function decideWorkflowRequest(
  id: string,
  decision: "approve" | "reject",
  comment: string,
  userId: string,
  currentComments: number,
): Promise<WorkflowRequest> {
  const trimmed = comment.trim();
  const patch = {
    status: decision === "approve" ? "Validée" : "Modifications demandées",
    current_step: decision === "approve" ? 5 : 3,
    step_label: decision === "approve" ? "Signature / exécutoire" : "Modifications demandées",
    last_comment: trimmed || null,
    comments_count: trimmed ? currentComments + 1 : currentComments,
    decided_by: userId,
    decided_at: new Date().toISOString(),
  };
  const { data, error } = await requireSupabase()
    .from("workflow_requests")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Décision refusée selon vos habilitations.");
  return mapWorkflowRequest(data as WorkflowRequestRow);
}

export async function fetchWorkflowRules(): Promise<WorkflowRule[]> {
  const { data, error } = await requireSupabase()
    .from("workflow_rules")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw new Error(message(error));
  return ((data ?? []) as WorkflowRuleRow[]).map((row) => ({
    id: row.id,
    range: row.amount_range,
    validators: row.validators,
    steps: row.steps_label,
    delay: row.delay_label,
  }));
}

export async function createWorkflowRule(rule: Omit<WorkflowRule, "id">, userId: string): Promise<WorkflowRule> {
  const { data, error } = await requireSupabase()
    .from("workflow_rules")
    .insert({
      amount_range: rule.range,
      validators: rule.validators,
      steps_label: rule.steps,
      delay_label: rule.delay,
      created_by: userId,
    })
    .select("*")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Ajout de règle refusé selon vos habilitations.");
  const row = data as WorkflowRuleRow;
  return {
    id: row.id,
    range: row.amount_range,
    validators: row.validators,
    steps: row.steps_label,
    delay: row.delay_label,
  };
}

export async function fetchClassificationPlans(): Promise<ClassificationPlanEntry[]> {
  const { data, error } = await requireSupabase()
    .from("classification_plans")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw new Error(message(error));
  return ((data ?? []) as ClassificationPlanRow[]).map((row) => ({
    code: row.code,
    label: row.label,
    retention: row.retention,
    children: row.children ?? [],
  }));
}

export async function createClassificationPlan(
  plan: ClassificationPlanEntry,
  userId: string,
): Promise<ClassificationPlanEntry> {
  const { data, error } = await requireSupabase()
    .from("classification_plans")
    .insert({
      code: plan.code,
      label: plan.label,
      retention: plan.retention,
      children: plan.children,
      created_by: userId,
    })
    .select("*")
    .maybeSingle();
  if (error) throw new Error(message(error));
  if (!data) throw new Error("Création de rubrique refusée selon vos habilitations.");
  const row = data as ClassificationPlanRow;
  return {
    code: row.code,
    label: row.label,
    retention: row.retention,
    children: row.children ?? [],
  };
}
