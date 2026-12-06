import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginForm, PasswordForm } from "./Auth";
import { api } from "./api";
import { loadSession } from "./auth";

vi.mock("./api", () => ({ api: vi.fn(), setCsrf: vi.fn() }));
vi.mock("./auth", () => ({ loadSession: vi.fn() }));
const session = { id: "u", name: "Operator", username: "operador",
  csrf: "token", companies: [{ id: "c", name: "Scope" }], password_change_required: false };
beforeEach(() => { vi.resetAllMocks(); vi.mocked(loadSession).mockResolvedValue(session); });
afterEach(cleanup);

describe("fixed address login", () => {
  it("submits credentials and returns the authenticated session", async () => {
    const user = userEvent.setup(); const signedIn = vi.fn();
    render(<LoginForm initialError="" onSignedIn={signedIn} />);
    expect(screen.getByLabelText("Usuário")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Senha")).toHaveAttribute("autocomplete", "current-password");
    await user.type(screen.getByLabelText("Usuário"), "operador");
    await user.type(screen.getByLabelText("Senha"), "my long private passphrase");
    await user.click(screen.getByRole("button", { name: /^Entrar$/ }));
    expect(api).toHaveBeenCalledWith("/auth/password", expect.objectContaining({
      method: "POST", body: JSON.stringify({ username: "operador", password: "my long private passphrase" }),
    }));
    expect(signedIn).toHaveBeenCalledWith(session);
    expect(screen.getByLabelText("Senha")).toHaveValue("");
  });
  it("shows credential failure and allows another attempt", async () => {
    vi.mocked(api).mockRejectedValueOnce(new Error("Usuário ou senha inválidos."));
    const user = userEvent.setup(); const signedIn = vi.fn();
    render(<LoginForm initialError="" onSignedIn={signedIn} />);
    await user.type(screen.getByLabelText("Usuário"), "operador");
    await user.type(screen.getByLabelText("Senha"), "wrong");
    await user.click(screen.getByRole("button", { name: /^Entrar$/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Usuário ou senha inválidos.");
    expect(signedIn).not.toHaveBeenCalled();
    vi.mocked(api).mockResolvedValueOnce({ ok: true });
    await user.clear(screen.getByLabelText("Senha"));
    await user.type(screen.getByLabelText("Senha"), "my long private passphrase");
    await user.click(screen.getByRole("button", { name: /^Entrar$/ }));
    expect(signedIn).toHaveBeenCalledWith(session);
  });
  it("keeps an expired link message alongside normal login", () => {
    render(<LoginForm initialError="Link expirado. Entre com usuário e senha." onSignedIn={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Link expirado");
    expect(screen.getByRole("button", { name: /^Entrar$/ })).toBeEnabled();
    expect(screen.queryByText(/túnel SSH/)).not.toBeInTheDocument();
  });
});
describe("personal password", () => {
  it("checks confirmation before sending and then rotates the session", async () => {
    const user = userEvent.setup(); const changed = vi.fn();
    render(<PasswordForm session={{ ...session, password_change_required: true }} onChanged={changed} />);
    await user.type(screen.getByLabelText("Senha inicial"), "initial private credential");
    await user.type(screen.getByLabelText(/^Nova senha/), "a new private passphrase");
    await user.type(screen.getByLabelText("Confirmar nova senha"), "a different passphrase");
    await user.click(screen.getByRole("button", { name: "Salvar minha senha" }));
    expect(screen.getByRole("alert")).toHaveTextContent("As senhas não coincidem");
    expect(api).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText("Confirmar nova senha"));
    await user.type(screen.getByLabelText("Confirmar nova senha"), "a new private passphrase");
    await user.click(screen.getByRole("button", { name: "Salvar minha senha" }));
    expect(api).toHaveBeenCalledWith("/auth/password/change", expect.objectContaining({
      body: JSON.stringify({ current_password: "initial private credential", new_password: "a new private passphrase" }),
    }));
    expect(changed).toHaveBeenCalledWith(session);
  });
});
