import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { AUTO_ALERT_PREFIX, INITIAL_CONTRACTS } from "@/lib/archidoc";

function navButton(name: string) {
  return screen.getAllByRole("button", { name: new RegExp(`^${name}`) })[0];
}

async function createContract(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.click(navButton("Contrats"));
  const buttons = screen.getAllByRole("button", { name: /nouveau contrat/i });
  await user.click(buttons[buttons.length - 1]);
  await user.type(screen.getByPlaceholderText(/contrat de maintenance/i), title);
  await user.type(screen.getByPlaceholderText(/raison sociale/i), "Tiers Audit");
  await user.click(screen.getByRole("button", { name: /créer le brouillon/i }));
  await waitFor(() => expect(screen.getAllByText(title).length).toBeGreaterThan(0));
}

describe("ArchiDoc — régressions de l’audit", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("persiste un document versé sans stocker l’événement du bouton", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Documents"));
    await user.click(screen.getByRole("button", { name: /verser un document/i }));

    const file = new File(["contenu persistant"], "piece-locale.pdf", { type: "application/pdf" });
    await user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, file);
    await user.click(screen.getByRole("button", { name: /verser et indexer/i }));

    await waitFor(() => {
      const documents = JSON.parse(localStorage.getItem("archidoc-documents-v1") ?? "[]") as { title: string; contractId?: string }[];
      const created = documents.find((doc) => doc.title === "piece locale");
      expect(created).toBeDefined();
      expect(created?.contractId).toBeUndefined();
    });
  });

  it("conserve le rattachement explicite d’une pièce à son contrat", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Contrats"));
    fireEvent.change(screen.getByPlaceholderText(/référence, objet, tiers/i), { target: { value: "Connectivité fibre" } });
    await user.click(screen.getByRole("button", { name: "Consulter le contrat" }));
    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    await user.click(within(dialog).getByRole("button", { name: /^Documents/ }));
    await user.click(within(dialog).getByRole("button", { name: /ajouter une pièce/i }));

    const upload = await screen.findByRole("dialog", { name: "Verser un document" });
    const file = new File(["annexe contrat"], "annexe-fibre.pdf", { type: "application/pdf" });
    await user.upload(upload.querySelector('input[type="file"]') as HTMLInputElement, file);
    await user.click(within(upload).getByRole("button", { name: /verser et indexer/i }));

    await waitFor(() => {
      const documents = JSON.parse(localStorage.getItem("archidoc-documents-v1") ?? "[]") as { title: string; contractId?: string }[];
      expect(documents.find((doc) => doc.title === "annexe fibre")?.contractId).toBe("ctr-005");
    });
  });

  it("programme les rappels automatiques à la création du contrat", async () => {
    const user = userEvent.setup();
    render(<App />);
    await createContract(user, "Contrat avec rappels automatiques");

    await waitFor(() => {
      const contracts = JSON.parse(localStorage.getItem("archidoc-contracts-v1") ?? "[]");
      const created = contracts.find((contract: { title: string }) => contract.title === "Contrat avec rappels automatiques");
      const alerts = JSON.parse(localStorage.getItem("archidoc-alerts-v1") ?? "[]");
      const automatic = alerts.filter((alert: { contractId: string; message: string }) => alert.contractId === created.id && alert.message.startsWith(AUTO_ALERT_PREFIX));
      expect(automatic).toHaveLength(4);
    });
  });

  it("affiche les délais et canaux personnalisés dans la fiche contrat", async () => {
    localStorage.setItem("archidoc-alert-rules", JSON.stringify({ delays: [45, 10], channels: { app: true, email: false, sms: true } }));
    const user = userEvent.setup();
    render(<App />);
    await createContract(user, "Contrat règles personnalisées");

    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    await user.click(within(dialog).getByRole("button", { name: /échéances & alertes/i }));

    expect(within(dialog).getByText("2 rappels")).toBeInTheDocument();
    expect(within(dialog).getByText("Rappel à J-45")).toBeInTheDocument();
    expect(within(dialog).getByText("Rappel à J-10")).toBeInTheDocument();
    expect(within(dialog).queryByText("Rappel à J-90")).not.toBeInTheDocument();
    expect(within(dialog).getAllByText(/Application \+ SMS/).length).toBeGreaterThan(0);
  });

  it("reprogramme les rappels après un avenant", async () => {
    const user = userEvent.setup();
    render(<App />);
    await createContract(user, "Contrat à avenant");

    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    const before = JSON.parse(localStorage.getItem("archidoc-alerts-v1") ?? "[]") as { contractId: string; dueDate: string; message: string }[];
    const created = JSON.parse(localStorage.getItem("archidoc-contracts-v1") ?? "[]").find((contract: { title: string }) => contract.title === "Contrat à avenant");
    const oldDates = before.filter((alert) => alert.contractId === created.id).map((alert) => alert.dueDate).sort();

    await user.click(within(dialog).getByRole("button", { name: /créer un avenant/i }));
    const avenant = await screen.findByRole("dialog", { name: "Créer un avenant" });
    fireEvent.change(within(avenant).getByLabelText(/nouvelle date de fin/i), { target: { value: "2028-06-30" } });
    await user.click(within(avenant).getByRole("button", { name: /enregistrer l’avenant/i }));

    await waitFor(() => {
      const alerts = JSON.parse(localStorage.getItem("archidoc-alerts-v1") ?? "[]") as { contractId: string; dueDate: string; message: string }[];
      const automatic = alerts.filter((alert) => alert.contractId === created.id && alert.message.startsWith(AUTO_ALERT_PREFIX));
      expect(automatic.length).toBeGreaterThan(0);
      expect(automatic.map((alert) => alert.dueDate).sort()).not.toEqual(oldDates);
    });
  });

  it("renouvelle un contrat avec une nouvelle période et un historique", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Contrats"));
    await user.click(screen.getAllByRole("button", { name: "Consulter le contrat" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    const initial = [...INITIAL_CONTRACTS].sort((a, b) => a.noticeDeadline.localeCompare(b.noticeDeadline))[0];
    expect(within(dialog).getByText(initial.title)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /marquer renouvelé/i }));

    await waitFor(() => {
      const contracts = JSON.parse(localStorage.getItem("archidoc-contracts-v1") ?? "[]");
      const renewed = contracts.find((contract: { id: string }) => contract.id === initial.id);
      expect(renewed.status).toBe("Actif");
      expect(renewed.endDate).not.toBe(initial.endDate);
      expect(renewed.history[0].label).toMatch(/contrat renouvelé/i);
    });
  });

  it("n’ouvre pas une notification en la marquant traitée", async () => {
    const user = userEvent.setup();
    render(<App />);
    const before = JSON.parse(localStorage.getItem("archidoc-alerts-v1") ?? "[]") as { treated: boolean }[];
    await user.click(screen.getByRole("button", { name: /alertes non traitées/i }));
    const contractTitle = INITIAL_CONTRACTS.find((contract) => contract.id === "ctr-001")?.title ?? "";
    const notification = screen.getAllByRole("button").find((button) => button.textContent?.includes(contractTitle));
    expect(notification).toBeDefined();
    await user.click(notification!);
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Détails" })).toBeInTheDocument());
    const after = JSON.parse(localStorage.getItem("archidoc-alerts-v1") ?? "[]") as { treated: boolean }[];
    expect(after).toEqual(before);
  });

  it("journalise l’impression avec l’utilisateur courant", async () => {
    const user = userEvent.setup();
    const fakeWindow = { document: { write: vi.fn(), close: vi.fn() } };
    vi.spyOn(window, "open").mockReturnValue(fakeWindow as unknown as Window);
    render(<App />);
    await user.click(navButton("Documents"));
    await user.click(screen.getAllByRole("button", { name: "Consulter" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    await user.click(within(dialog).getByRole("button", { name: /imprimer/i }));

    await waitFor(() => {
      const audit = JSON.parse(localStorage.getItem("archidoc-audit-v1") ?? "[]") as { action: string; user: string }[];
      expect(audit.some((entry) => entry.action === "Impression" && entry.user === "Salifou Diawara")).toBe(true);
    });
  });

  it("ne journalise un partage qu’à la copie du lien de démonstration", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Documents"));
    await user.click(screen.getAllByRole("button", { name: "Plus d’actions" })[0]);
    await user.click(screen.getByRole("button", { name: /partager de façon sécurisée/i }));
    const dialog = await screen.findByRole("dialog", { name: "Aperçu du partage sécurisé" });

    const hasShareAudit = () => (JSON.parse(localStorage.getItem("archidoc-audit-v1") ?? "[]") as { target: string }[]).some((entry) => entry.target.includes("Lien de démonstration"));
    expect(hasShareAudit()).toBe(false);
    await user.click(within(dialog).getAllByRole("button", { name: /copier le lien de démonstration/i })[0]);
    await waitFor(() => expect(hasShareAudit()).toBe(true));
  });

  it("permet de resélectionner le même fichier après retrait", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Documents"));
    await user.click(screen.getByRole("button", { name: /verser un document/i }));
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["contenu"], "meme-fichier.pdf", { type: "application/pdf" });
    await user.upload(input, file);
    await user.click(screen.getByRole("button", { name: /retirer le fichier/i }));
    await user.upload(input, file);
    expect(screen.getByText(/prêt à verser/i)).toBeInTheDocument();
  });

  it("exige un commentaire pour renvoyer une validation", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Validations"));
    await user.click(screen.getByRole("button", { name: /demander des modifications/i }));
    await waitFor(() => expect(screen.getByText(/commentaire requis/i)).toBeInTheDocument());
    expect(screen.getByText(/4 demandes en attente/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/commentaire de validation/i), "Merci de corriger l’annexe.");
    await user.click(screen.getByRole("button", { name: /demander des modifications/i }));
    await waitFor(() => expect(screen.getByText(/3 demandes en attente/i)).toBeInTheDocument());
  });

  it("réinitialise aussi les référentiels et préférences locales", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(navButton("Plan de classement"));
    await user.click(screen.getByRole("button", { name: /nouvelle rubrique/i }));
    const planDialog = await screen.findByRole("dialog", { name: "Nouvelle rubrique" });
    await user.type(within(planDialog).getByLabelText(/Code/), "QHSE");
    await user.type(within(planDialog).getByLabelText(/Libellé/), "Qualité et sécurité");
    await user.click(within(planDialog).getByRole("button", { name: /créer la rubrique/i }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem("archidoc-custom-plans") ?? "[]")).toHaveLength(1));

    await user.click(navButton("Validations"));
    await user.click(screen.getByRole("button", { name: /ajouter une règle/i }));
    const ruleDialog = await screen.findByRole("dialog", { name: "Nouvelle règle de validation" });
    await user.type(within(ruleDialog).getByLabelText(/Seuil ou plage/), "1 à 2 Md GNF");
    await user.type(within(ruleDialog).getByLabelText(/Valideurs requis/), "Direction financière");
    await user.click(within(ruleDialog).getByRole("button", { name: /enregistrer la règle/i }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem("archidoc-workflow-rules") ?? "[]")).toHaveLength(5));

    await user.click(navButton("Paramètres"));
    await user.click(screen.getByRole("button", { name: /réinitialiser les données de démonstration/i }));

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("archidoc-custom-plans") ?? "[]")).toHaveLength(0);
      expect(JSON.parse(localStorage.getItem("archidoc-workflow-rules") ?? "[]")).toHaveLength(0);
    });

    await user.click(navButton("Validations"));
    expect(screen.getByText("Moins de 50 M GNF")).toBeInTheDocument();
    expect(screen.getByText("Plus de 2 Md GNF")).toBeInTheDocument();
  });

  it("applique le nom de l’organisation à l’en-tête latéral", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Paramètres"));
    const input = screen.getByLabelText(/nom de l’organisation/i);
    await user.clear(input);
    await user.type(input, "Nimba SA");
    await user.click(screen.getAllByRole("button", { name: /enregistrer les modifications/i })[0]);
    await waitFor(() => expect(screen.getByText(/Nimba SA · Conakry/)).toBeInTheDocument());
  });

  it("dépose une nouvelle version documentaire et conserve son historique", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Documents"));
    await user.click(screen.getAllByRole("button", { name: "Consulter" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    await user.click(within(dialog).getByRole("button", { name: /^Versions/ }));
    await user.click(within(dialog).getByRole("button", { name: /nouvelle version/i }));

    const file = new File(["contenu v2"], "contrat-revise.pdf", { type: "application/pdf" });
    const fileInput = dialog.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(fileInput, file);
    await user.type(within(dialog).getByPlaceholderText(/correction annexe/i), "Mise à jour tarifaire");
    await user.click(within(dialog).getByRole("button", { name: /enregistrer v/i }));

    await waitFor(() => {
      expect(within(dialog).getByText("Mise à jour tarifaire")).toBeInTheDocument();
      const stored = JSON.parse(localStorage.getItem("archidoc-documents-v1") ?? "[]") as { versions?: { note: string }[] }[];
      expect(stored.some((d) => d.versions?.[0]?.note === "Mise à jour tarifaire")).toBe(true);
    });
  });

  it("modifie le statut d’un contrat et ajoute une obligation d’exécution", async () => {
    const user = userEvent.setup();
    render(<App />);
    await createContract(user, "Contrat à piloter");

    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    await user.selectOptions(within(dialog).getByLabelText(/statut du contrat/i), "Actif");
    await waitFor(() => {
      const contracts = JSON.parse(localStorage.getItem("archidoc-contracts-v1") ?? "[]") as { title: string; status: string; signedAt: string }[];
      const target = contracts.find((c) => c.title === "Contrat à piloter");
      expect(target?.status).toBe("Actif");
      expect(target?.signedAt).toBeTruthy();
    });

    await user.click(within(dialog).getByRole("button", { name: /exécution & historique/i }));
    await user.click(within(dialog).getByRole("button", { name: /^Ajouter$/ }));
    await user.type(within(dialog).getByPlaceholderText(/attestation fiscale/i), "Remise du rapport semestriel");
    await user.click(within(dialog).getByRole("button", { name: /ajouter l’obligation/i }));

    await waitFor(() => {
      expect(within(dialog).getByText("Remise du rapport semestriel")).toBeInTheDocument();
      const contracts = JSON.parse(localStorage.getItem("archidoc-contracts-v1") ?? "[]") as { title: string; obligations: { label: string }[] }[];
      const target = contracts.find((c) => c.title === "Contrat à piloter");
      expect(target?.obligations.some((o) => o.label === "Remise du rapport semestriel")).toBe(true);
    });
  });

  it("affiche la fenêtre Mon profil depuis le menu utilisateur", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /menu utilisateur/i }));
    await user.click(screen.getByRole("button", { name: /mon profil/i }));
    const dialog = await screen.findByRole("dialog", { name: "Mon profil" });
    expect(within(dialog).getByText("Salifou Diawara")).toBeInTheDocument();
    expect(within(dialog).getByText("Administrateur système")).toBeInTheDocument();
  });

  it("active et persiste le masque automatique du menu latéral", async () => {
    const user = userEvent.setup();
    render(<App />);
    const aside = screen.getByRole("complementary", { name: "Navigation principale" });
    expect(aside.className).toContain("lg:translate-x-0");

    const toggle = screen.getByRole("switch", { name: /masque auto/i });
    await user.click(toggle);

    expect(localStorage.getItem("archidoc-sidebar-autohide")).toBe("true");
    expect(aside.className).not.toContain("lg:translate-x-0");

    const handle = screen.getByRole("button", { name: /afficher le menu latéral/i });
    await user.click(handle);
    expect(aside.className).toContain("lg:translate-x-0");

    await user.click(screen.getByRole("switch", { name: /masque auto/i }));
    expect(localStorage.getItem("archidoc-sidebar-autohide")).toBe("false");
  });

  it("modifie les métadonnées et le cycle de vie depuis la fiche document", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Documents"));
    await user.click(screen.getAllByRole("button", { name: "Consulter" })[0]);

    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    await user.click(within(dialog).getByRole("button", { name: /^Métadonnées/ }));
    await user.click(within(dialog).getByRole("button", { name: /modifier/i }));

    const titleInput = within(dialog).getByLabelText(/titre/i);
    await user.clear(titleInput);
    await user.type(titleInput, "Contrat cadre actualisé");
    await user.click(within(dialog).getByRole("button", { name: /enregistrer/i }));

    await waitFor(() => expect(within(dialog).getAllByText("Contrat cadre actualisé").length).toBeGreaterThan(0));

    await user.click(within(dialog).getByRole("button", { name: /cycle de vie & audit/i }));
    await user.selectOptions(within(dialog).getByLabelText(/statut du cycle de vie/i), "Archive intermédiaire");

    await waitFor(() => {
      const docs = JSON.parse(localStorage.getItem("archidoc-documents-v1") ?? "[]") as { title: string; lifecycle: string }[];
      const edited = docs.find((d) => d.title === "Contrat cadre actualisé");
      expect(edited?.lifecycle).toBe("Archive intermédiaire");
    });
  });

  it("filtre les documents depuis le plan de classement", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Plan de classement"));
    await user.click(screen.getByRole("button", { name: /voir les documents/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Documents & archives" })).toBeInTheDocument();
      const select = screen.getByLabelText("Filtrer par service") as HTMLSelectElement;
      expect(select.value).toBe("Juridique");
    });
  });

  it("supprime un délai de rappel et reflète les canaux d’alerte configurés", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(navButton("Calendrier"));
    await user.click(screen.getByRole("button", { name: /paramètres des alertes/i }));
    await user.click(screen.getByRole("button", { name: /supprimer le délai j-7/i }));
    await user.click(screen.getByRole("switch", { name: /sms \/ whatsapp/i }));
    await user.click(screen.getByRole("button", { name: /enregistrer les règles/i }));

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem("archidoc-alert-rules") ?? "{}") as { delays?: number[]; channels?: { sms?: boolean } };
      expect(saved.delays).not.toContain(7);
      expect(saved.channels?.sms).toBe(true);
    });

    await user.click(navButton("Alertes"));
    expect(screen.getAllByText("Envoi activé")).toHaveLength(2);
  });

  it("permet la sélection multiple en vue grille des documents", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(navButton("Documents"));
    await user.click(screen.getByRole("button", { name: /vue grille/i }));
    const checkboxes = screen.getAllByRole("checkbox", { name: /sélectionner /i });
    expect(checkboxes.length).toBeGreaterThan(0);
    await user.click(checkboxes[0]);
    expect(screen.getByText(/document sélectionné/i)).toBeInTheDocument();
  });

  it("calcule les indicateurs de recette dans Rapports", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(navButton("Rapports"));
    expect(screen.getByText("Intégrité SHA-256")).toBeInTheDocument();
    expect(screen.getByText("Actions tracées")).toBeInTheDocument();
    expect(screen.getByText("Alertes traitées")).toBeInTheDocument();
  });
});
