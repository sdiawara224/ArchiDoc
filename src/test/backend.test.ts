import { beforeEach, describe, expect, it, vi } from "vitest";
import { INITIAL_CONTRACTS, type Contract } from "@/lib/archidoc";

const mocks = vi.hoisted(() => {
  const state = {
    contractUpsert: vi.fn(),
    obligationDelete: vi.fn(),
    obligationDeleteEq: vi.fn(),
    obligationInsert: vi.fn(),
    historyUpsert: vi.fn(),
    documentInsert: vi.fn(),
    versionInsert: vi.fn(),
    rpc: vi.fn(),
    upload: vi.fn(),
    remove: vi.fn(),
  };
  const from = vi.fn((table: string) => {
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
    if (table === "documents") return { insert: state.documentInsert };
    if (table === "document_versions") return { insert: state.versionInsert };
    throw new Error(`Table inattendue : ${table}`);
  });
  const storage = { from: () => ({ upload: state.upload, remove: state.remove }) };
  return { ...state, from, storage };
});

vi.mock("@/lib/supabase", () => ({
  requireSupabase: () => ({ from: mocks.from, rpc: mocks.rpc, storage: mocks.storage }),
}));

import { persistContract, persistDocument } from "@/lib/backend";
import { INITIAL_DOCUMENTS } from "@/lib/archidoc";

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
    mocks.upload.mockResolvedValue({ error: null });
    mocks.documentInsert.mockResolvedValue({ error: null });
    mocks.versionInsert.mockResolvedValue({ error: { message: "insertion de version refusée" } });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.remove.mockResolvedValue({ error: null });
    const doc = { ...INITIAL_DOCUMENTS[0], id: "doc-upload", storagePath: undefined };
    const file = new File(["contenu"], "piece.pdf", { type: "application/pdf" });

    await expect(persistDocument(doc, "user-test", file)).rejects.toThrow("insertion de version refusée");

    expect(mocks.rpc).toHaveBeenCalledWith("rollback_failed_document", { p_document_id: "doc-upload" });
    expect(mocks.remove).toHaveBeenCalledWith([expect.stringContaining("user-test/doc-upload/")]);
  });
});