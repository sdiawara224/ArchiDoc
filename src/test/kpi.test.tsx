import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "@/App";

describe("KPI", () => {
  beforeEach(() => localStorage.clear());
  it("affiche les compteurs de démonstration", () => {
    render(<App />);
    expect(screen.getAllByText("12 847").length).toBeGreaterThan(0);
    expect(screen.getAllByText("86").length).toBeGreaterThan(0);
    expect(screen.getAllByText("7").length).toBeGreaterThan(0);
  });
});
