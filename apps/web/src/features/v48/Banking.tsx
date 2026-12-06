import { useApp } from "./context";
import { useState } from "react";
import type { FormEvent } from "react";
import { api, day, money, query } from "./api";
import type { Row } from "./api";
import { Badge, Empty, ErrorBox, Field, Modal, Toolbar } from "./ui";
import { EntityForm } from "./Registry";
import { SettlementForm } from "./Finance";

export function Banking() {
  const { state, company, reload, notify } = useApp();
  const [account, setAccount] = useState(false);
  const [upload, setUpload] = useState(false);
  const [preview, setPreview] = useState<Row | null>(null);
  const [settle, setSettle] = useState<Row | null>(null);
  const [transfer, setTransfer] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const eligible = state.movements.filter(
    (m) =>
      m.available_minor > 0 &&
      !state.transfers.some((t) => t.debit_id === m.id || t.credit_id === m.id),
  );
  const movements = filter === "pending" ? eligible : state.movements;
  async function importFile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const form = new FormData();
    form.append("file", f.get("file")!);
    try {
      const r = await api(
        "/imports/preview" +
          query(company, { account_id: String(f.get("account")) }),
        { method: "POST", body: form },
      );
      const p = await api("/imports/" + r.id + query(company));
      setUpload(false);
      setPreview(p);
      await reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      await api("/imports/" + preview!.id + "/confirm" + query(company), {
        method: "POST",
        body: JSON.stringify({
          allow_exclusions: f.get("exclusions") === "on",
        }),
      });
      await reload();
      setPreview(null);
      notify("Extrato confirmado. Movimentos disponíveis para conciliação.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function saveTransfer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api("/transfers" + query(company), {
        method: "POST",
        body: JSON.stringify({
          debit_id: f.get("debit"),
          credit_id: f.get("credit"),
          note: f.get("note"),
        }),
      });
      await reload();
      setTransfer(false);
      notify("Transferência entre contas confirmada.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <Toolbar
        title="Bancos e conciliação"
        description="Comece pelo extrato. Destine valores às parcelas e confira diferenças antes de confirmar."
      >
        <button className="secondary" onClick={() => setAccount(true)}>
          + Conta
        </button>
        <button
          disabled={!state.accounts.length}
          onClick={() => {
            setError("");
            setUpload(true);
          }}
        >
          Importar extrato
        </button>
      </Toolbar>
      <ErrorBox error={error} />
      <div className="metric-grid">
        {state.accounts.length ? (
          state.accounts.map((a) => (
            <div className="metric" key={a.id}>
              <span>{a.name}</span>
              <strong>{a.bank_code || "Conta bancária"}</strong>
              <small>
                {a.opening_on
                  ? `Saldo inicial informado: ${money(a.opening_balance_minor)} em ${day(a.opening_on)}`
                  : "Saldo inicial não informado"}
              </small>
            </div>
          ))
        ) : (
          <div className="notice">
            Cadastre a conta de origem antes de importar o extrato.
          </div>
        )}
      </div>
      <div className="v48-panel">
        <div className="panel-toolbar">
          <h2>Movimentos · {movements.length}</h2>
          <div className="inline-actions">
            <select
              aria-label="Filtrar movimentos"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Todos</option>
              <option value="pending">Pendentes de conciliação</option>
            </select>
            <button
              className="secondary small"
              onClick={() => {
                setError("");
                setTransfer(true);
              }}
            >
              Conciliar transferência
            </button>
          </div>
        </div>
        {movements.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Data / conta</th>
                  <th>Histórico</th>
                  <th>Movimento</th>
                  <th>Disponível</th>
                  <th>Conferência</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td>
                      {day(m.happened_on)}
                      <small>
                        {
                          state.accounts.find((a) => a.id === m.account_id)
                            ?.name
                        }
                      </small>
                    </td>
                    <td>
                      {m.description}
                      <small>
                        Linha {m.row_number} · {m.identity_basis}
                      </small>
                    </td>
                    <td
                      className={
                        "numeric " + (m.amount_minor > 0 ? "inflow" : "outflow")
                      }
                    >
                      {money(m.amount_minor)}
                    </td>
                    <td className="numeric">{money(m.available_minor)}</td>
                    <td>
                      {state.transfers.some(
                        (t) => t.debit_id === m.id || t.credit_id === m.id,
                      ) ? (
                        "Transferência interna"
                      ) : m.available_minor === 0 ? (
                        "Conciliado"
                      ) : (
                        <button
                          className="secondary small"
                          onClick={() => setSettle(m)}
                        >
                          Destinar / liquidar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Nenhum movimento nesta seleção">
            CSV brasileiro ou OFX são conferidos antes da confirmação.
            Documentos PDF entram pelo acervo documental.
          </Empty>
        )}
      </div>
      <div className="v48-panel">
        <div className="panel-toolbar">
          <h2>Importações</h2>
        </div>
        {state.imports.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Arquivo</th>
                  <th>Linhas / exclusões</th>
                  <th>Estado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.imports.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.filename}
                      <small>
                        {day(i.created_at)} ·{" "}
                        <a
                          className="text-button"
                          href={
                            "/api/v48/imports/" +
                            i.id +
                            "/original" +
                            query(company)
                          }
                        >
                          Baixar fonte
                        </a>
                      </small>
                    </td>
                    <td>
                      {i.row_count} / {i.error_count}
                    </td>
                    <td>
                      <Badge value={i.status} />
                    </td>
                    <td>
                      <button
                        className="text-button"
                        onClick={async () => {
                          try {
                            setError("");
                            setPreview(
                              await api("/imports/" + i.id + query(company)),
                            );
                          } catch (e) {
                            setError((e as Error).message);
                          }
                        }}
                      >
                        Conferir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Nenhum extrato importado" />
        )}
      </div>
      {account && (
        <EntityForm kind="accounts" onClose={() => setAccount(false)} />
      )}{" "}
      {settle && (
        <SettlementForm
          initialMovement={settle}
          onClose={() => setSettle(null)}
        />
      )}
      {upload && (
        <Modal
          title="Preparar importação de extrato"
          onClose={() => setUpload(false)}
        >
          <form className="v48-form" onSubmit={importFile}>
            <ErrorBox error={error} />
            <Field label="Conta de origem">
              <select name="account" required>
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="CSV brasileiro ou OFX"
              hint="CSV com Data, Histórico/Descrição e Valor ou Débito/Crédito; Saldo e identificador são preservados quando disponíveis."
            >
              <input name="file" type="file" accept=".csv,.ofx" required />
            </Field>
            <button disabled={busy}>
              {busy ? "Preparando…" : "Conferir antes de importar"}
            </button>
          </form>
        </Modal>
      )}
      {preview && (
        <Modal
          title="Conferência do extrato"
          onClose={() => setPreview(null)}
          wide
        >
          <form className="v48-form" onSubmit={confirm}>
            <ErrorBox error={error} />
            <p>
              {preview.filename} · <Badge value={preview.status} />
            </p>
            <p>
              Identificadores repetidos são conferidos novamente na confirmação.
              Uma importação registra movimentos de caixa, sem baixar parcelas
              automaticamente.
            </p>
            {preview.errors.length > 0 && (
              <div className="notice">
                <strong>
                  {preview.errors.length} linha(s) não aproveitadas
                </strong>
                <pre className="source-text">
                  {JSON.stringify(preview.errors, null, 2)}
                </pre>
                <label>
                  <input name="exclusions" type="checkbox" /> Confirmo a
                  exclusão dessas linhas nesta importação.
                </label>
              </div>
            )}
            <div className="table-wrap limited">
              <table>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Histórico</th>
                    <th>Valor</th>
                    <th>Conferência</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r: Row, i: number) => (
                    <tr key={i}>
                      <td>{day(r.happened_on)}</td>
                      <td>{r.description}</td>
                      <td className="numeric">{money(r.amount_minor)}</td>
                      <td>
                        {r.conflict
                          ? "Conflito de identificador"
                          : r.duplicate
                            ? "Já importado"
                            : "Novo"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.status === "preview" && (
              <button disabled={busy}>
                {busy ? "Confirmando…" : "Confirmar movimentos válidos"}
              </button>
            )}
          </form>
        </Modal>
      )}
      {transfer && (
        <Modal
          title="Conciliar transferência entre contas"
          onClose={() => setTransfer(false)}
        >
          <form className="v48-form" onSubmit={saveTransfer}>
            <ErrorBox error={error} />
            <p>
              Selecione saída e entrada de mesmo valor, em contas diferentes. A
              transferência não compõe receitas e despesas.
            </p>
            {[
              ["debit", "Saída", false],
              ["credit", "Entrada", true],
            ].map(([name, label, positive]) => (
              <Field key={String(name)} label={String(label)}>
                <select name={String(name)} required>
                  <option value="">Selecione…</option>
                  {eligible
                    .filter((m) => m.amount_minor > 0 === positive)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {day(m.happened_on)} · {m.description} ·{" "}
                        {money(m.amount_minor)}
                      </option>
                    ))}
                </select>
              </Field>
            ))}
            <Field label="Fundamento">
              <input name="note" required maxLength={300} />
            </Field>
            <button>Confirmar transferência</button>
          </form>
        </Modal>
      )}
    </>
  );
}
