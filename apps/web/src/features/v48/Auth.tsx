import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "./api";
import type { Session } from "./api";
import { loadSession } from "./auth";
import { ErrorBox, Field } from "./ui";

export function LoginForm({ initialError, onSignedIn }: {
  initialError: string; onSignedIn: (session: Session) => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      await api("/auth/password", {
        method: "POST", body: JSON.stringify({ username, password }),
      });
      setPassword("");
      onSignedIn(await loadSession());
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="v48-login"><div className="login-card">
    <div className="brand-logo">D</div>
    <p className="eyebrow">ERP DOCFLOW · V48</p>
    <h1>Entrar no DocFlow</h1>
    <p>Acesse seus documentos e sua rotina pelo mesmo endereço, no computador e no celular.</p>
    <form className="auth-form" onSubmit={submit}>
      <Field label="Usuário"><input name="username" autoComplete="username"
        autoCapitalize="none" spellCheck={false} required maxLength={128}
        value={username} onChange={e => setUsername(e.target.value)} /></Field>
      <Field label="Senha"><input name="password" type={visible ? "text" : "password"}
        autoComplete="current-password" required maxLength={128}
        value={password} onChange={e => setPassword(e.target.value)} /></Field>
      <button type="button" className="text-button" aria-pressed={visible}
        onClick={() => setVisible(!visible)}>{visible ? "Ocultar senha" : "Mostrar senha"}</button>
      <ErrorBox error={error || initialError} />
      <button disabled={busy} type="submit">{busy ? "Entrando…" : "Entrar"}</button>
    </form>
    <p className="muted auth-help">Esqueceu a senha? Solicite uma redefinição ao responsável pelo ambiente.</p>
    <small>Acesso privado · mantenha a Tailscale conectada</small>
  </div></div>;
}

export function PasswordForm({ session, onChanged }: {
  session: Session; onChanged: (session: Session) => void;
}) {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError("");
    if (newPassword !== confirmation) { setError("As senhas não coincidem."); return; }
    setBusy(true);
    try {
      await api("/auth/password/change", {
        method: "POST", body: JSON.stringify({
          current_password: currentPassword, new_password: newPassword,
        }),
      });
      setCurrent(""); setNew(""); setConfirmation("");
      onChanged(await loadSession());
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <form className="auth-form" onSubmit={submit}>
    <Field label="Usuário"><input name="username" autoComplete="username"
      value={session.username || ""} readOnly /></Field>
    <Field label={session.password_change_required ? "Senha inicial" : "Senha atual"}>
      <input name="current-password" type="password" autoComplete="current-password"
        required maxLength={128} value={currentPassword}
        onChange={e => setCurrent(e.target.value)} />
    </Field>
    <Field label="Nova senha" hint="Use de 15 a 128 caracteres. Uma frase longa é uma boa opção.">
      <input name="new-password" type="password" autoComplete="new-password"
        required minLength={15} maxLength={128} value={newPassword}
        onChange={e => setNew(e.target.value)} />
    </Field>
    <Field label="Confirmar nova senha">
      <input name="confirm-password" type="password" autoComplete="new-password"
        required minLength={15} maxLength={128} value={confirmation}
        onChange={e => setConfirmation(e.target.value)} />
    </Field>
    <ErrorBox error={error} />
    <button disabled={busy} type="submit">{busy ? "Salvando…" : "Salvar minha senha"}</button>
    <p className="muted">A troca encerra as sessões anteriores. Use a nova senha para entrar nos outros dispositivos.</p>
  </form>;
}
