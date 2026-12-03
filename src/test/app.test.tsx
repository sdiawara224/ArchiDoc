import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import App from "@/App";

const pages: { nav: string; heading: string }[] = [
  { nav: "Tableau de bord", heading: "Bonjour" },
  { nav: "Documents", heading: "Documents & archives" },
  { nav: "Contrats", heading: "Portefeuille contractuel" },
  { nav: "Calendrier des échéances", heading: "Calendrier des contrats" },
  { nav: "Alertes", heading: "Alertes & échéances" },
  { nav: "Validations", heading: "Centre de validation" },
  { nav: "Plan de classement", heading: "Plan de classement" },
  { nav: "Rapports", heading: "Rapports" },
  { nav: "Journal d’audit", heading: "Journal d’audit" },
  { nav: "Utilisateurs & rôles", heading: "Utilisateurs & rôles" },
  { nav: "Paramètres", heading: "Paramètres" },
];

describe("ArchiDoc — parcours de toutes les pages", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("rend chaque page sans erreur et affiche son titre", async () => {
    const user = userEvent.setup();
    render(<App />);

    for (const page of pages) {
      const buttons = screen.getAllByRole("button", { name: new RegExp(`^${page.nav}`) });
      await user.click(buttons[0]);
      await waitFor(() => {
        const matches = screen.getAllByText(new RegExp(page.heading, "i"));
        expect(matches.length).toBeGreaterThan(0);
      });
    }
  });

  it("ouvre la recherche globale avec Ctrl+K et trouve un document", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard("{Control>}k{/Control}");
    const inputs = await screen.findAllByPlaceholderText(/rechercher/i);
    await user.type(inputs[0], "contrat");
    await waitFor(() => expect(screen.getAllByText(/contrat/i).length).toBeGreaterThan(0));
  });

  it("crée un contrat et l'affiche dans le registre", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getAllByRole("button", { name: "Contrats" })[0]);
    const newButtons = screen.getAllByRole("button", { name: /nouveau contrat/i });
    await user.click(newButtons[newButtons.length - 1]);
    await user.type(screen.getByPlaceholderText(/contrat de maintenance/i), "Contrat de test automatisé");
    await user.type(screen.getByPlaceholderText(/raison sociale/i), "Tiers Test");
    await user.click(screen.getByRole("button", { name: /créer le brouillon/i }));
    await waitFor(() => expect(screen.getAllByText("Contrat de test automatisé").length).toBeGreaterThan(0));
  });

  it("verse un document et l'affiche dans la liste", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getAllByRole("button", { name: "Documents" })[0]);
    await user.click(screen.getByRole("button", { name: /verser un document/i }));
    const file = new File(["contenu de test"], "document-test.pdf", { type: "application/pdf" });
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(fileInput, file);
    await user.click(screen.getByRole("button", { name: /verser et indexer/i }));
    await waitFor(() => expect(screen.getAllByText(/document test/i).length).toBeGreaterThan(0));
  });
});