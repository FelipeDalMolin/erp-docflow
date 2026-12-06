import { useApp } from "./context";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, day, money, query, today } from "./api";
import type { Row } from "./api";
import { Badge, Empty, ErrorBox, Field, Modal, Source, Toolbar } from "./ui";

export function Reports({ closing = false }: { closing?: boolean }) {
  const { company, state, reload, notify } = useApp();
  const [start, setStart] = useState(today().slice(0, 7) + "-01");
  const [end, setEnd] = useState(today());
  const [basis, setBasis] = useState("cash");
  const [report, setReport] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const [create, setCreate] = useState(false);
  const [reopen, setReopen] = useState<Row | null>(null);
  useEffect(() => {
    let current = true;
    api("/reports" + query(company, { start, end }))
      .then((r) => current && setReport(r))
      .catch((e) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [company, start, end, state]);
  async function close(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api("/closings" + query(company), {
        method: "POST",
        body: JSON.stringify({
          period: f.get("month") + "-01",
          note: f.get("note"),
        }),
      });
      await reload();
      setCreate(false);
      notify("Período fechado. Snapshot e pacote de conferência disponíveis.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function open(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api("/closings/" + reopen!.id + "/reopen" + query(company), {
        method: "POST",
        body: JSON.stringify({ happened_on: today(), reason: f.get("reason") }),
      });
      await reload();
      setReopen(null);
      notify("Período reaberto. Snapshot anterior preservado.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const facts =
    report?.facts.filter((f: Row) => f.kind === basis && !f.is_transfer) || [];
  return (
    <>
      <Toolbar
        title={closing ? "Fechamento e entrega" : "Caixa e resultado"}
        description={
          closing
            ? "Feche um período conferido e baixe o pacote gerencial com as fontes dos valores."
            : "Caixa observado e reconhecimento por competência, com entradas e saídas separadas."
        }
      >
        {closing && (
          <button
            onClick={() => {
              setError("");
              setCreate(true);
            }}
          >
            Fechar período
          </button>
        )}
      </Toolbar>
      <ErrorBox error={error} />
      <div className="v48-panel padded">
        <div className="inline-form">
          <Field label="De">
            <input
              type="date"
              required
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </Field>
          <Field label="Até">
            <input
              type="date"
              required
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </Field>
          <Field label="Base de apuração">
            <select value={basis} onChange={(e) => setBasis(e.target.value)}>
              <option value="cash">Caixa observado</option>
              <option value="recognition">
                Reconhecimento por competência
              </option>
            </select>
          </Field>
        </div>
      </div>
      {report && (
        <>
          <div className="metric-grid">
            <div className="metric">
              <span>Entradas</span>
              <strong className="inflow">
                {money(report.totals[basis].inflow_minor)}
              </strong>
            </div>
            <div className="metric">
              <span>Saídas</span>
              <strong className="outflow">
                {money(report.totals[basis].outflow_minor)}
              </strong>
            </div>
            <div className="metric">
              <span>Resultado no período</span>
              <strong>{money(report.totals[basis].net_minor)}</strong>
            </div>
          </div>
          <div className="two-columns">
            {[true, false].map((positive) => (
              <details open className="v48-panel" key={String(positive)}>
                <summary className="financial-summary">
                  <span>{positive ? "Entradas" : "Saídas"}</span>
                  <strong>
                    {money(
                      report.totals[basis][
                        positive ? "inflow_minor" : "outflow_minor"
                      ],
                    )}
                  </strong>
                </summary>
                {facts.filter((f: Row) => f.amount_minor > 0 === positive)
                  .length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Data / origem</th>
                          <th>Valor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {facts
                          .filter((f: Row) => f.amount_minor > 0 === positive)
                          .map((f: Row) => (
                            <tr key={f.id}>
                              <td>
                                {day(f.happened_on)} · {f.description}
                                <small>
                                  <Source id={f.source_document_id} />
                                  {f.movement_id && " · Movimento de extrato"}
                                </small>
                              </td>
                              <td className="numeric">
                                {money(Math.abs(f.amount_minor))}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty title="Sem registros no período" />
                )}
              </details>
            ))}
          </div>
          <div className="v48-panel padded">
            <h2>Saldos informados pelas contas</h2>
            <p>
              O filtro do relatório não recalcula o saldo bancário. Cada valor
              abaixo mostra sua própria data-base.
            </p>
            <div className="metric-grid">
              {report.accounts.map((a: Row) => (
                <div className="metric subtle" key={a.id}>
                  <span>{a.name}</span>
                  <strong>{money(a.reported_balance_minor)}</strong>
                  <small>
                    {a.balance_as_of
                      ? "Informado em " + day(a.balance_as_of)
                      : "Sem saldo de referência"}
                  </small>
                </div>
              ))}
            </div>
            <p className="muted">
              Transferências internas ficam fora do resultado. Apuração
              gerencial, sem escrituração por partidas dobradas.
            </p>
          </div>
        </>
      )}
      {closing && (
        <div className="v48-panel">
          <div className="panel-toolbar">
            <h2>Histórico de fechamentos</h2>
          </div>
          {state.closings.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Período</th>
                    <th>Estado</th>
                    <th>Fundamento</th>
                    <th>Entrega</th>
                  </tr>
                </thead>
                <tbody>
                  {state.closings.map((c) => (
                    <tr key={c.id}>
                      <td>{day(c.period)}</td>
                      <td>
                        <Badge value={c.state} />
                      </td>
                      <td>{c.note}</td>
                      <td>
                        <div className="inline-actions">
                          <a
                            className="button secondary small"
                            href={
                              "/api/v48/closings/" +
                              c.id +
                              "/package" +
                              query(company)
                            }
                          >
                            Baixar pacote ZIP
                          </a>
                          {c.state === "closed" && (
                            <button
                              className="text-button"
                              onClick={() => {
                                setError("");
                                setReopen(c);
                              }}
                            >
                              Reabrir
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Nenhum período fechado">
              Movimentos bancários pendentes impedem o fechamento. O pacote é
              baixado, sem envio automático à contabilidade.
            </Empty>
          )}
        </div>
      )}
      {create && (
        <Modal
          title="Fechar período gerencial"
          onClose={() => setCreate(false)}
        >
          <form className="v48-form" onSubmit={close}>
            <ErrorBox error={error} />
            <p>
              O fechamento exige movimentos bancários conciliados, preserva o
              snapshot e bloqueia alterações financeiras retroativas até
              reabertura explícita.
            </p>
            <Field label="Mês">
              <input
                name="month"
                type="month"
                required
                defaultValue={start.slice(0, 7)}
              />
            </Field>
            <Field label="Conferência realizada">
              <input name="note" required maxLength={300} />
            </Field>
            <button>Concluir fechamento</button>
          </form>
        </Modal>
      )}
      {reopen && (
        <Modal title="Reabrir período" onClose={() => setReopen(null)}>
          <form className="v48-form" onSubmit={open}>
            <ErrorBox error={error} />
            <p>O pacote anterior continuará disponível no histórico.</p>
            <Field label="Motivo">
              <input name="reason" required maxLength={300} />
            </Field>
            <button>Confirmar reabertura</button>
          </form>
        </Modal>
      )}
    </>
  );
}
