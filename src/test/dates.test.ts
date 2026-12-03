import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  buildAutomaticAlerts,
  dateOffset,
  daysUntil,
  nextContractMilestone,
  subtractDays,
  type Contract,
} from "@/lib/archidoc";
import { INITIAL_CONTRACTS } from "@/lib/archidoc";

describe("calculs de dates contractuelles", () => {
  it("conserve le dernier jour du mois lors d’un ajout de mois", () => {
    expect(addMonths("2026-01-01", 12)).toBe("2026-12-31");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-27");
    expect(addMonths("2024-02-29", 12)).toBe("2025-02-27");
  });

  it("franchit les mois et les années lors des soustractions de jours", () => {
    expect(subtractDays("2026-03-01", 1)).toBe("2026-02-28");
    expect(subtractDays("2024-03-01", 1)).toBe("2024-02-29");
    expect(subtractDays("2026-01-01", 1)).toBe("2025-12-31");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("calcule les écarts en jours sur des dates ISO", () => {
    expect(daysUntil(dateOffset(0))).toBe(0);
    expect(daysUntil(dateOffset(1))).toBe(1);
    expect(daysUntil(dateOffset(-1))).toBe(-1);
  });

  it("retient le prochain jalon futur, sinon le plus récent", () => {
    const upcoming = nextContractMilestone({
      noticeDeadline: dateOffset(10),
      endDate: dateOffset(30),
    });
    expect(upcoming).toMatchObject({ kind: "Préavis", days: 10 });

    const past = nextContractMilestone({
      noticeDeadline: dateOffset(-20),
      endDate: dateOffset(-5),
    });
    expect(past).toMatchObject({ kind: "Fin de contrat", days: -5 });
  });
});

describe("génération des rappels automatiques", () => {
  const contract: Contract = {
    ...INITIAL_CONTRACTS[0],
    id: "contract-alertes",
    noticeDeadline: dateOffset(100),
    endDate: dateOffset(130),
  };

  it("utilise les délais et canaux configurés", () => {
    const alerts = buildAutomaticAlerts(contract, {
      delays: [45, 10],
      channels: ["Application", "SMS"],
    });

    expect(alerts.map((alert) => alert.dueDate)).toEqual([
      subtractDays(contract.noticeDeadline, 45),
      subtractDays(contract.noticeDeadline, 10),
    ]);
    expect(alerts.map((alert) => alert.message)).toEqual([
      expect.stringContaining("J-45"),
      expect.stringContaining("J-10"),
    ]);
    expect(alerts.every((alert) => alert.channels.join("+") === "Application+SMS")).toBe(true);
  });

  it("crée une alerte sur le prochain jalon si tous les rappels sont passés", () => {
    const alerts = buildAutomaticAlerts(
      { ...contract, noticeDeadline: dateOffset(5), endDate: dateOffset(20) },
      { delays: [45, 10], channels: ["Application"] },
    );

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      dueDate: dateOffset(5),
      kind: "Préavis",
      priority: "Critique",
      channels: ["Application"],
    });
  });
});