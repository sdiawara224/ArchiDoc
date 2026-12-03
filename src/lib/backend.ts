import type { Session } from "@supabase/supabase-js";
import { requireSupabase } from "./supabase";
import { uid } from "./crypto";
import {
  INITIAL_ALERTS,
  INITIAL_AUDIT,
  INITIAL_CONTRACTS,
  INITIAL_DOCUMENTS,
  AUTO_ALERT_PREFIX,
  type AlertItem,
  type ArchiveDocument,
  type AuditEntry,
  type Contract,
  type Department,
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

function mapDocument(row: DocumentRow): ArchiveDocument {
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

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await requireSupabase().from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw new Error(message(error));
  return data ? mapProfile(data as ProfileRow) : null;
}

export async function loadBackendData(): Promise<BackendData> {
  const db = requireSupabase();
  const [documentsResult, contractsResult, alertsResult, auditResult] = await Promise.all([
    db.from("documents").select("*").is("deleted_at", null).order("doc_date", { ascending: false }),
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

  return { ...doc, storagePath: storagePath ?? undefined };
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
  const { error } = await requireSupabase().from("alerts").update({ treated }).eq("id", id);
  if (error) throw new Error(message(error));
}

export async function persistAllAlertsTreated(): Promise<void> {
  const { error } = await requireSupabase().from("alerts").update({ treated: true }).eq("treated", false);
  if (error) throw new Error(message(error));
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
    .select("*")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });
  if (error) throw new Error(message(error));
  return ((data ?? []) as DocumentRow[]).map(mapDocument);
}

export async function trashDocument(id: string): Promise<void> {
  const { error } = await requireSupabase()
    .from("documents")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(message(error));
}

export async function restoreDocument(id: string): Promise<void> {
  const { error } = await requireSupabase()
    .from("documents")
    .update({ deleted_at: null })
    .eq("id", id);
  if (error) throw new Error(message(error));
}

export async function setDocumentLegalHold(id: string, legalHold: boolean): Promise<void> {
  const { error } = await requireSupabase()
    .from("documents")
    .update({ legal_hold: legalHold })
    .eq("id", id);
  if (error) throw new Error(message(error));
}

export async function deleteDocumentPermanently(id: string, storagePath?: string): Promise<void> {
  const db = requireSupabase();
  // La policy de stockage vérifie que la fiche document existe encore :
  // le binaire doit donc être supprimé avant la ligne SQL.
  if (storagePath) {
    const removed = await db.storage.from("archives").remove([storagePath]);
    if (removed.error) throw new Error(message(removed.error));
  }
  const { error } = await db.from("documents").delete().eq("id", id);
  if (error) throw new Error(message(error));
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
  const { error } = await requireSupabase().from("profiles").update(patch).eq("id", id);
  if (error) throw new Error(message(error));
}
