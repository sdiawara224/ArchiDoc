import { beforeEach, describe, expect, it, vi } from "vitest";
import { INITIAL_CONTRACTS, INITIAL_DOCUMENTS, type Contract } from "@/lib/archidoc";

const mocks = vi.hoisted(() => {
  const state = {
    contractUpsert: vi.fn(),
    obligationDelete: vi.fn(),
    obligationDeleteEq: vi.fn(),
    obligationInsert: vi.fn(),
    historyUpsert: vi.fn(),
    documentInsert: vi.fn(),
    documentUpdate: vi.fn(),
    documentDelete: vi.fn(),
    versionInsert: vi.fn(),
    versionInsertSelect: vi.fn(),
    alertUpdate: vi.fn(),
    shareInsertSelect: vi.fn(),
    shareUpdateSelect: vi.fn(),
    workflowInsertSelect: vi.fn(),
    workflowUpdateSelect: vi.fn(),
    planInsertSelect: vi.fn(),
    profileUpdateSelect: vi.fn(),
    createSignedUrl: vi.fn(),
    rpc: vi.fn(),
    upload: vi.fn(),
    remove: vi.fn(),
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const from = vi.fn((table: string): any => {
    if (table === "contracts") return { upsert: state.contractUpsert };
    if (table === "contract_obligations") {
      return {
        delete: () => {
          state.obligationDelete();
          return { eq: state.obligationDeleteEq };
        },
        insert: state.obligationInsert,
      };
    }
    if (table === "contract_history") return { upsert: state.historyUpsert };
    if (table === "documents") {
      return {
        insert: state.documentInsert,
        update: () => ({ eq: () => ({ select: () => ({ maybeSingle: state.documentUpdate }) }) }),
        delete: () => ({ eq: () => ({ select: () => ({ maybeSingle: state.documentDelete }) }) }),
      };
    }
    if (table === "document_versions") {
      return {
        insert: (payload: unknown) => {
          state.versionInsert(payload);
          return { select: () => ({ maybeSingle: state.versionInsertSelect }) };
        },
      };
    }
    if (table === "alerts") {
      return {
        update: () => ({ eq: () => ({ select: () => ({ maybeSingle: state.alertUpdate }) }) }),
      };
    }
    if (table === "shares") {
      return {
        insert: () => ({ select: () => ({ maybeSingle: state.shareInsertSelect }) }),
        update: () => ({ eq: () => ({ select: () => ({ maybeSingle: state.shareUpdateSelect }) }) }),
      };
    }
    if (table === "workflow_requests") {
      return {
        insert: () => ({ select: () => ({ maybeSingle: state.workflowInsertSelect }) }),
        update: () => ({ eq: () => ({ select: () => ({ maybeSingle: state.workflowUpdateSelect }) }) }),
      };
    }
    if (table === "classification_plans") {
      return {
        insert: () => ({ select: () => ({ maybeSingle: state.planInsertSelect }) }),
      };
    }
    if (table === "profiles") {
      return {
        update: () => ({ eq: () => ({ select: () => ({ maybeSingle: state.profileUpdateSelect }) }) }),
      };
    }
    throw new Error(`Table inattendue : ${table}`);
  });
  const storage = { from: () => ({ upload: state.upload, remove: state.remove, createSignedUrl: state.createSignedUrl }) };
  return { ...state, from, storage };
});

vi.mock("@/lib/supabase", () => ({
  requireSupabase: () => ({ from: mocks.from, rpc: mocks.rpc, storage: mocks.storage }),
}));

import {
  createClassificationPlan,
  createDocumentShare,
  createWorkflowRequest,
  decideWorkflowRequest,
  deleteDocumentPermanently,
  persistAlertTreatment,
  persistContract,
  persistDocument,
  persistDocumentVersion,
  revokeDocumentShare,
  trashDocument,
  updateDocumentMetadata,
  updateOwnProfile,
} from "@/lib/backend";

function contractWith(obligations: Contract["obligations"]): Contract {
  return {
    ...INITIAL_CONTRACTS[0],
    id: "contract-test",
    obligations,
    history: [],
  };
}

describe("persistance Supabase des contrats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.contractUpsert.mockResolvedValue({ error: null });
    mocks.obligationDeleteEq.mockResolvedValue({ error: null });
    mocks.obligationInsert.mockResolvedValue({ error: null });
    mocks.historyUpsert.mockResolvedValue({ error: null });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.remove.mockResolvedValue({ error: null });
    mocks.documentInsert.mockResolvedValue({ error: null });
    mocks.documentUpdate.mockResolvedValue({ data: { id: "doc-1" }, error: null });
    mocks.documentDelete.mockResolvedValue({ data: { id: "doc-1" }, error: null });
    mocks.versionInsertSelect.mockResolvedValue({ data: { id: "ver-2" }, error: null });
    mocks.alertUpdate.mockResolvedValue({ data: { id: "alt-1" }, error: null });
  });

  it("supprime les obligations retirées même lorsque la liste devient vide", async () => {
    await persistContract(contractWith([]), "user-test");

    expect(mocks.obligationDelete).toHaveBeenCalledTimes(1);
    expect(mocks.obligationDeleteEq).toHaveBeenCalledWith("contract_id", "contract-test");
    expect(mocks.obligationInsert).not.toHaveBeenCalled();
  });

  it("remplace les obligations restantes avec leurs échéances et leur état", async () => {
    const obligations = [
      { id: "obl-1", label: "Attestation d’assurance", dueDate: "2027-01-15", done: false },
      { id: "obl-2", label: "Rapport annuel", dueDate: "2027-02-01", done: true },
    ];
    await persistContract(contractWith(obligations), "user-test");

    expect(mocks.obligationDeleteEq).toHaveBeenCalledWith("contract_id", "contract-test");
    expect(mocks.obligationInsert).toHaveBeenCalledWith([
      { id: "obl-1", contract_id: "contract-test", label: "Attestation d’assurance", due_date: "2027-01-15", done: false },
      { id: "obl-2", contract_id: "contract-test", label: "Rapport annuel", due_date: "2027-02-01", done: true },
    ]);
  });

  it("annule un versement via la RPC de rollback si la version échoue", async () => {
    mocks.versionInsert.mockImplementation(() => undefined);
    // Pour persistDocument, insert().error est lu directement sur le retour de insert().
    mocks.from.mockImplementationOnce(() => ({ insert: mocks.documentInsert }));
    mocks.from.mockImplementationOnce(() => ({
      insert: () => Promise.resolve({ error: { message: "insertion de version refusée" } }),
    }));
    mocks.rpc.mockResolvedValue({ error: null });
    const doc = { ...INITIAL_DOCUMENTS[0], id: "doc-upload", storagePath: undefined };
    const file = new File(["contenu"], "piece.pdf", { type: "application/pdf" });

    await expect(persistDocument(doc, "user-test", file)).rejects.toThrow("insertion de version refusée");

    expect(mocks.rpc).toHaveBeenCalledWith("rollback_failed_document", { p_document_id: "doc-upload" });
    expect(mocks.remove).toHaveBeenCalledWith([expect.stringContaining("user-test/doc-upload/")]);
  });

  it("enregistre une nouvelle version documentaire avec empreinte SHA-256", async () => {
    const doc = { ...INITIAL_DOCUMENTS[0], id: "doc-v", version: 1, storagePath: "user-test/doc-v/v1.pdf" };
    const file = new File(["nouvelle version"], "contrat-v2.pdf", { type: "application/pdf" });

    const updated = await persistDocumentVersion(doc, file, "Annexe actualisée", "user-test", "Admin Test");

    expect(updated.version).toBe(2);
    expect(updated.versions?.[0].note).toBe("Annexe actualisée");
    expect(updated.versions?.[0].hash).toMatch(/^[a-f0-9]{64}$/);
    expect(mocks.versionInsert).toHaveBeenCalledWith(expect.objectContaining({
      document_id: "doc-v",
      version: 2,
      note: "Annexe actualisée",
    }));
  });

  it("refuse silencieusement impossible : signale quand RLS bloque une mise à jour", async () => {
    mocks.documentUpdate.mockResolvedValue({ data: null, error: null });
    mocks.alertUpdate.mockResolvedValue({ data: null, error: null });

    await expect(trashDocument("doc-locked")).rejects.toThrow(/habilitations/i);
    await expect(persistAlertTreatment("alt-locked", true)).rejects.toThrow(/habilitations/i);
  });

  it("purge les binaires du document et de toutes ses versions avant la ligne SQL", async () => {
    await deleteDocumentPermanently("doc-1", "u/doc-1/v2.pdf", ["u/doc-1/v1.pdf", "u/doc-1/v2.pdf"]);

    expect(mocks.remove).toHaveBeenCalledWith(["u/doc-1/v2.pdf", "u/doc-1/v1.pdf"]);
    expect(mocks.documentDelete).toHaveBeenCalledTimes(1);
  });

  it("crée un partage sécurisé avec URL signée et le révoque proprement", async () => {
    mocks.shareInsertSelect.mockResolvedValue({
      data: {
        id: "shr-1",
        document_id: "doc-1",
        token: "tok123",
        expires_at: "2026-12-10T00:00:00Z",
        password_required: true,
        allow_download: false,
        revoked: false,
        created_at: "2026-12-02T00:00:00Z",
      },
      error: null,
    });
    mocks.createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://storage.example/signed-doc" }, error: null });
    mocks.shareUpdateSelect.mockResolvedValue({ data: { id: "shr-1" }, error: null });

    const share = await createDocumentShare({
      documentId: "doc-1",
      storagePath: "u/doc-1/file.pdf",
      expiresDays: 7,
      passwordRequired: true,
      allowDownload: false,
      userId: "user-1",
    });

    expect(share.signedUrl).toBe("https://storage.example/signed-doc");
    await expect(revokeDocumentShare("shr-1")).resolves.toBeUndefined();
  });

  it("crée et tranche une demande de workflow ainsi qu’une rubrique de classement", async () => {
    mocks.workflowInsertSelect.mockResolvedValue({
      data: {
        id: "wf-1",
        reference: "VAL-2026-0001",
        title: "Visa contrat",
        requester_name: "Admin",
        requester_initials: "AD",
        requester_color: "from-brand-400 to-brand-500",
        department: "Juridique",
        document_id: null,
        contract_id: "ctr-1",
        amount: 50000000,
        current_step: 4,
        step_label: "Validation",
        priority: "Haute",
        due_date: "2026-12-05",
        status: "En attente",
        last_comment: null,
        comments_count: 0,
        decided_at: null,
      },
      error: null,
    });
    mocks.workflowUpdateSelect.mockResolvedValue({
      data: {
        id: "wf-1",
        reference: "VAL-2026-0001",
        title: "Visa contrat",
        requester_name: "Admin",
        requester_initials: "AD",
        requester_color: "from-brand-400 to-brand-500",
        department: "Juridique",
        document_id: null,
        contract_id: "ctr-1",
        amount: 50000000,
        current_step: 5,
        step_label: "Signature / exécutoire",
        priority: "Haute",
        due_date: "2026-12-05",
        status: "Validée",
        last_comment: "Bon pour signature",
        comments_count: 1,
        decided_at: "2026-12-02T12:00:00Z",
      },
      error: null,
    });
    mocks.planInsertSelect.mockResolvedValue({
      data: { code: "QHSE", label: "Qualité", retention: "10 ans", children: ["Audits"] },
      error: null,
    });

    const created = await createWorkflowRequest(
      {
        reference: "VAL-2026-0001",
        title: "Visa contrat",
        department: "Juridique",
        contractId: "ctr-1",
        amount: 50000000,
        priority: "Haute",
        due: "2026-12-05",
        requesterName: "Admin",
        requesterInitials: "AD",
      },
      "user-1",
    );
    expect(created.status).toBe("En attente");

    const decided = await decideWorkflowRequest("wf-1", "approve", "Bon pour signature", "user-1", 0);
    expect(decided.status).toBe("Validée");
    expect(decided.currentStep).toBe(5);

    const plan = await createClassificationPlan({ code: "QHSE", label: "Qualité", retention: "10 ans", children: ["Audits"] }, "user-1");
    expect(plan.code).toBe("QHSE");
  });

  it("met à jour les métadonnées d’un document et le nom de profil propre", async () => {
    mocks.documentUpdate.mockResolvedValue({ data: { id: "doc-1" }, error: null });
    mocks.profileUpdateSelect.mockResolvedValue({ data: { id: "user-1" }, error: null });

    await expect(updateDocumentMetadata("doc-1", { title: "Titre révisé", lifecycle: "Archive intermédiaire" })).resolves.toBeUndefined();
    const updated = await updateOwnProfile("user-1", "Aissatou Diallo");
    expect(updated).toEqual({ fullName: "Aissatou Diallo", initials: "AD" });

    mocks.documentUpdate.mockResolvedValue({ data: null, error: null });
    await expect(updateDocumentMetadata("doc-locked", { title: "Refusé" })).rejects.toThrow(/habilitations/i);
  });
});
