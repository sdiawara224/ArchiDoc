import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import App from "@/App";

function navButton(name: string) {
  return screen.getAllByRole("button", { name: new RegExp(`^${name}`) })[0];
}

describe("ArchiDoc — fonctionnalités transverses", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("garde le menu d’actions ouvert lors du défilement d’un panneau interne", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Documents"));

    await user.click(screen.getAllByRole("button", { name: "Plus d’actions" })[0]);
    expect(screen.getByRole("button", { name: /partager de façon sécurisée/i })).toBeInTheDocument();

    const panel = document.querySelector(".overflow-x-auto") ?? document.createElement("div");
    fireEvent.scroll(panel);
    expect(screen.getByRole("button", { name: /partager de façon sécurisée/i })).toBeInTheDocument();
  });

  it("met un document à la corbeille, le restaure et applique un gel juridique", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Documents"));

    const firstTitle = screen.getAllByRole("button", { name: /Contrat|Avenant|Facture|Dossier|Rapport|Courrier|Plan|Procédure/i })[0];
    const titleText = firstTitle.textContent ?? "";
    expect(titleText.length).toBeGreaterThan(0);

    const actionButtons = screen.getAllByRole("button", { name: "Plus d’actions" });
    await user.click(actionButtons[0]);
    await user.click(screen.getByRole("button", { name: /mettre à la corbeille/i }));
    await waitFor(() => expect(screen.getByText(/document mis à la corbeille/i)).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /^Corbeille/ }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Corbeille" })).toBeInTheDocument());
    const restoreButtons = screen.getAllByRole("button", { name: /restaurer/i });
    await user.click(restoreButtons[0]);
    await waitFor(() => expect(screen.getByText(/document restauré/i)).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /^Corbeille/ }));
    const actions = screen.getAllByRole("button", { name: "Plus d’actions" });
    await user.click(actions[0]);
    await user.click(screen.getByRole("button", { name: /appliquer un gel juridique/i }));
    await waitFor(() => expect(screen.getByText(/gel juridique activé/i)).toBeInTheDocument());

    const actionsAfter = screen.getAllByRole("button", { name: "Plus d’actions" });
    await user.click(actionsAfter[0]);
    const blocked = screen.getByRole("button", { name: /corbeille bloquée/i });
    expect(blocked).toBeDisabled();
  });

  it("ouvre un contrat, change d’onglet et met à jour une obligation", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Contrats"));

    const openButtons = screen.getAllByRole("button", { name: "Consulter le contrat" });
    await user.click(openButtons[0]);
    const dialog = await screen.findByRole("dialog", { name: "Détails" });
    expect(within(dialog).getByText(/montant du contrat/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /exécution & historique/i }));
    const checkboxes = within(dialog).getAllByRole("checkbox");
    expect(checkboxes.length).toBeGreaterThan(0);
    const wasChecked = checkboxes[0].getAttribute("aria-checked") === "true";
    await user.click(checkboxes[0]);
    await waitFor(() => expect(checkboxes[0].getAttribute("aria-checked")).toBe(String(!wasChecked)));
  });

  it("navigue au clavier dans la recherche globale et ouvre un résultat", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard("{Control>}k{/Control}");
    const inputs = await screen.findAllByPlaceholderText(/rechercher/i);
    await user.type(inputs[0], "contrat");
    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Détails" })).toBeInTheDocument());
  });

  it("traite une alerte et met à jour le compteur", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Alertes"));
    const markButtons = screen.getAllByRole("button", { name: /marquer comme traitée/i });
    await user.click(markButtons[0]);
    await waitFor(() => expect(screen.getAllByText(/alerte traitée/i).length).toBeGreaterThan(0));
  });

  it("enregistre les paramètres dans le stockage local", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Paramètres"));
    await user.click(screen.getByRole("button", { name: /^Sécurité & accès/ }));
    const toggle = screen.getByRole("switch", { name: /authentification à deux facteurs obligatoire/i });
    const before = toggle.getAttribute("aria-checked");
    await user.click(toggle);
    await user.click(screen.getAllByRole("button", { name: /enregistrer les modifications/i })[0]);
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem("archidoc-settings") ?? "{}");
      expect(String(saved.twoFactor)).toBe(String(before !== "true"));
    });
  });

  it("valide une demande de workflow", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navButton("Validations"));
    await user.click(screen.getByRole("button", { name: /valider et transmettre/i }));
    await waitFor(() => expect(screen.getByText(/validation enregistrée/i)).toBeInTheDocument());
    expect(screen.getByText(/3 demandes en attente/i)).toBeInTheDocument();
  });
});