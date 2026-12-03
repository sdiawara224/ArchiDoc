import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import App from "@/App";

function navButton(name: string) {
  return screen.getAllByRole("button", { name: new RegExp(`^${name}`) })[0];
}

describe("ArchiDoc — audit des interactions", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("crée une rubrique personnalisée et affiche le tableau des durées", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Plan de classement"));
    await user.click(screen.getByRole("button", { name: /nouvelle rubrique/i }));

    const dialog = await screen.findByRole("dialog", { name: "Nouvelle rubrique" });
    await user.type(within(dialog).getByLabelText(/Code/), "QHSE");
    await user.type(within(dialog).getByLabelText(/Libellé/), "Qualité et sécurité");
    await user.type(within(dialog).getByLabelText(/Sous-rubriques/), "Audits, Incidents");
    await user.click(within(dialog).getByRole("button", { name: /créer la rubrique/i }));

    await waitFor(() => expect(screen.getByText("Rubrique créée")).toBeInTheDocument());
    expect(screen.getAllByText("Qualité et sécurité").length).toBeGreaterThan(0);
    expect(JSON.parse(localStorage.getItem("archidoc-custom-plans") ?? "[]")[0].code).toBe("QHSE");

    await user.click(screen.getByRole("button", { name: /tableau des durées/i }));
    const table = await screen.findByRole("dialog", { name: "Tableau de gestion des durées" });
    expect(within(table).getByText("QHSE")).toBeInTheDocument();
  });

  it("ajoute et conserve une règle de validation", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Validations"));
    await user.click(screen.getByRole("button", { name: /ajouter une règle/i }));

    const dialog = await screen.findByRole("dialog", { name: "Nouvelle règle de validation" });
    await user.type(within(dialog).getByLabelText(/Seuil ou plage/), "1 à 2 Md GNF");
    await user.type(within(dialog).getByLabelText(/Valideurs requis/), "Direction financière");
    await user.click(within(dialog).getByRole("button", { name: /enregistrer la règle/i }));

    await waitFor(() => expect(screen.getByText("Règle ajoutée")).toBeInTheDocument());
    expect(screen.getByText("1 à 2 Md GNF")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("archidoc-workflow-rules") ?? "[]").at(-1).validators).toBe("Direction financière");
  });

  it("ouvre la création d’une pièce liée depuis un contrat", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Contrats"));
    fireEvent.change(screen.getByPlaceholderText(/référence, objet, tiers/i), { target: { value: "Connectivité fibre" } });
    await user.click(screen.getByRole("button", { name: "Consulter le contrat" }));

    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    await user.click(within(dialog).getByRole("button", { name: /^Documents/ }));
    await user.click(within(dialog).getByRole("button", { name: /ajouter une pièce/i }));

    const upload = await screen.findByRole("dialog", { name: "Verser un document" });
    expect(within(upload).getByText(/rattachée au contrat ouvert/i)).toBeInTheDocument();
  });

  it("crée une alerte depuis la fiche contrat", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Contrats"));
    fireEvent.change(screen.getByPlaceholderText(/référence, objet, tiers/i), { target: { value: "Connectivité fibre" } });
    await user.click(screen.getByRole("button", { name: "Consulter le contrat" }));

    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    await user.click(within(dialog).getByRole("button", { name: /^Synthèse/ }));
    await user.click(within(dialog).getByRole("button", { name: /ajouter une alerte/i }));
    await waitFor(() => expect(screen.getByText("Alerte créée")).toBeInTheDocument());
  });

  it("ouvre un aperçu de partage explicitement non déployé", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Documents"));
    await user.click(screen.getAllByRole("button", { name: "Plus d’actions" })[0]);
    await user.click(screen.getByRole("button", { name: /partager de façon sécurisée/i }));

    const dialog = await screen.findByRole("dialog", { name: "Aperçu du partage sécurisé" });
    expect(within(dialog).getByText(/lien est un aperçu non fonctionnel/i)).toBeInTheDocument();
    await user.click(within(dialog).getAllByRole("button", { name: /copier le lien de démonstration/i })[0]);
    await waitFor(() => expect(screen.getByText("Lien de démonstration copié")).toBeInTheDocument());
  });

  it("enregistre les préférences de rapports sans promettre d’envoi", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Rapports"));
    await user.click(screen.getByRole("button", { name: /enregistrer la programmation/i }));
    await waitFor(() => expect(screen.getByText("Préférences enregistrées")).toBeInTheDocument());
    expect(screen.getByText(/Aucun e-mail n’est envoyé/i)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("archidoc-report-schedule") ?? "{}").weekly).toBe(true);
  });
});
