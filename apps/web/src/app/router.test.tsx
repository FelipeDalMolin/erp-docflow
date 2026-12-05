import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "./router";
import { minor } from "../features/v48/api";

const state = {
  role: "admin",
  capabilities: { native: true },
  documents: [],
  parties: [],
  assets: [],
  contracts: [],
  categories: [],
  accounts: [],
  forecasts: [],
  tasks: [],
  obligations: [],
  settlements: [],
  transfers: [],
  closings: [],
  charges: [],
  splits: [],
  movements: [],
  imports: [],
  jobs: [],
  audit: [],
};
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string) => ({
      ok: true,
      json: async () =>
        input.includes("/me")
          ? {
              id: "u",
              name: "Operator",
              csrf: "test",
              companies: [{ id: "c", name: "Scope" }],
            }
          : input.includes("/state")
            ? state
            : input.includes("/reports")
              ? {
                  facts: [],
                  accounts: [],
                  totals: {
                    cash: { inflow_minor: 0, outflow_minor: 0, net_minor: 0 },
                    recognition: {
                      inflow_minor: 0,
                      outflow_minor: 0,
                      net_minor: 0,
                    },
                  },
                }
              : { commit: "test" },
    })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function renderRoute(path = "/") {
  render(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: [path] })}
    />,
  );
}
describe("v48 persistent application navigation", () => {
  it("opens the working ERP with accessible landmarks", async () => {
    renderRoute();
    expect(
      await screen.findByRole("heading", {
        name: "Seu trabalho, a partir das fontes",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Menu principal" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    expect(
      screen.getByRole("link", { name: "Ir para o conteúdo" }),
    ).toHaveAttribute("href", "#main");
  });
  it("navigates to banking without creating a payment", async () => {
    const user = userEvent.setup();
    renderRoute();
    await screen.findByRole("main");
    await user.click(
      screen.getByRole("link", { name: /Bancos e conciliação/ }),
    );
    expect(
      await screen.findByRole("heading", { name: "Bancos e conciliação" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Importar extrato" }),
    ).toBeDisabled();
    expect(
      vi
        .mocked(fetch)
        .mock.calls.every(
          ([, options]) => !options?.method || options.method === "GET",
        ),
    ).toBe(true);
  });
  it("keeps document review separate from financial recognition", async () => {
    renderRoute("/inbox");
    expect(
      await screen.findByRole("heading", { name: "Caixa de entrada" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "+ Enviar documentos" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Confirmar liquidação" }),
    ).not.toBeInTheDocument();
  });
  it("keeps inflows and outflows independently collapsible", async () => {
    renderRoute("/reports");
    await screen.findByRole("heading", { name: "Caixa e resultado" });
    const summaries = await screen.findAllByText(/^(Entradas|Saídas)$/);
    expect(summaries.filter((s) => s.closest("details"))).toHaveLength(2);
  });
  it("shows a recoverable unknown route", async () => {
    renderRoute("/missing");
    expect(
      await screen.findByRole("heading", { name: "Página não encontrada" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Voltar à visão geral" }),
    ).toBeInTheDocument();
  });
});
describe("Brazilian integer money input", () => {
  it.each([
    ["1.234,56", 123456],
    ["0,01", 1],
    ["-0,01", -1],
    ["12", 1200],
  ])("parses %s exactly", (text, expected) =>
    expect(minor(text)).toBe(expected),
  );
  it.each(["1.23", "1,234", "NaN", "1e6", "1,2,3"])(
    "rejects ambiguous %s",
    (value) => expect(() => minor(value)).toThrow(),
  );
});
