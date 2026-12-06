import { useApp } from "./context";
import { useState } from "react";
import type { FormEvent } from "react";
import { api, day, literal, minor, money, query, today } from "./api";
import type { Row } from "./api";
import { Badge, Empty, ErrorBox, Field, Modal, Source, Toolbar } from "./ui";

export function ObligationForm({
  onClose,
  source,
}: {
  onClose: () => void;
  source?: Row;
}) {
  const { state, company, reload, notify } = useApp();
  const [charges, setCharges] = useState([
    {
      amount: literal(source?.fields?.amount_minor),
      due: source?.fields?.due_on || today(),
    },
  ]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      const payload = {
        title: String(f.get("title")),
        direction: String(f.get("direction")),
        competence: String(f.get("competence")),
        party_id: f.get("party_id") || null,
        asset_id: f.get("asset_id") || null,
        contract_id: f.get("contract_id") || null,
        source_document_id: source?.document_id || null,
        source_review_id: source?.id || null,
        charges: charges.map((x) => ({
          amount_minor: minor(x.amount),
          due_on: x.due,
        })),
      };
      await api("/obligations" + query(company), {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await reload();
      notify("Obrigação reconhecida. Nenhum pagamento foi criado.");
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Reconhecer obrigação" onClose={onClose}>
      <form className="v48-form" onSubmit={save}>
        <ErrorBox error={error} />
        {source && (
          <p className="form-note">
            Origem: revisão documental aceita. O reconhecimento cria um
            compromisso, sem baixar seu saldo.
          </p>
        )}
        <Field label="Descrição">
          <input
            name="title"
            required
            maxLength={300}
            defaultValue={
              source?.fields?.description || source?.fields?.counterparty || ""
            }
            autoFocus
          />
        </Field>
        <div className="form-grid">
          <Field label="Natureza">
            <select name="direction">
              <option value="payable">A pagar</option>
              <option value="receivable">A receber</option>
            </select>
          </Field>
          <Field label="Competência">
            <input
              name="competence"
              type="date"
              required
              defaultValue={source?.fields?.issued_on || today()}
            />
          </Field>
        </div>
        <Field label="Contraparte">
          <select name="party_id">
            <option value="">Não informada</option>
            {state.parties.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="form-grid">
          <Field label="Ativo">
            <select name="asset_id">
              <option value="">Não informado</option>
              {state.assets.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Contrato">
            <select name="contract_id">
              <option value="">Não informado</option>
              {state.contracts.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <h3>Parcelas</h3>
        {charges.map((row, i) => (
          <div className="form-grid charge-editor" key={i}>
            <Field label={`Parcela ${i + 1} · valor (R$)`}>
              <input
                required
                inputMode="decimal"
                value={row.amount}
                onChange={(e) =>
                  setCharges(
                    charges.map((x, n) =>
                      n === i ? { ...x, amount: e.target.value } : x,
                    ),
                  )
                }
              />
            </Field>
            <Field label="Vencimento">
              <input
                required
                type="date"
                value={row.due}
                onChange={(e) =>
                  setCharges(
                    charges.map((x, n) =>
                      n === i ? { ...x, due: e.target.value } : x,
                    ),
                  )
                }
              />
            </Field>
            {charges.length > 1 && (
              <button
                type="button"
                className="text-button"
                onClick={() => setCharges(charges.filter((_, n) => n !== i))}
              >
                Remover parcela {i + 1}
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          className="secondary"
          onClick={() => setCharges([...charges, { amount: "", due: today() }])}
        >
          + Parcela
        </button>
        <div className="form-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button disabled={busy}>
            {busy ? "Reconhecendo…" : "Reconhecer compromisso"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function SettlementForm({
  onClose,
  initialCharge,
  initialMovement,
  initialMovements,
}: {
  onClose: () => void;
  initialCharge?: Row;
  initialMovement?: Row;
  initialMovements?: Row[];
}) {
  const { state, company, reload, notify } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [direction, setDirection] = useState(
    initialCharge?.direction ||
      ((initialMovement || initialMovements?.[0])?.amount_minor > 0 ? "receivable" : "payable"),
  );
  const [method, setMethod] = useState(initialMovement ? "bank" : "bank");
  const [allocations, setAllocations] = useState([
    {
      charge: initialCharge?.id || "",
      amount: literal(initialCharge?.balance_minor),
    },
  ]);
  const [movements, setMovements] = useState<string[]>(
    initialMovements?.map(m => m.id) || (initialMovement ? [initialMovement.id] : []),
  );
  const eligible = state.charges.filter(
    (x) => x.direction === direction && x.balance_minor > 0,
  );
  const candidates = state.movements.filter(
    (x) =>
      x.amount_minor > 0 === (direction === "receivable") &&
      x.available_minor > 0 &&
      !state.transfers.some((t) => t.debit_id === x.id || t.credit_id === x.id),
  );
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      await api("/settlements" + query(company), {
        method: "POST",
        body: JSON.stringify({
          direction,
          happened_on: String(f.get("happened_on")),
          method,
          note: String(f.get("note")),
          allocations: allocations.map((x) => ({
            charge_id: x.charge,
            amount_minor: minor(x.amount),
          })),
          movement_ids: method === "bank" ? movements : [],
        }),
      });
      await reload();
      notify("Liquidação e alocações confirmadas.");
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Confirmar liquidação e destinação" onClose={onClose} wide>
      <form className="v48-form" onSubmit={save}>
        <ErrorBox error={error} />
        <p className="form-note">
          Esta ação altera o saldo das parcelas selecionadas. O valor bancário e
          o saldo são conferidos novamente no servidor.
        </p>
        <div className="form-grid">
          <Field label="Natureza">
            <select
              value={direction}
              onChange={(e) => {
                setDirection(e.target.value);
                setAllocations([{ charge: "", amount: "" }]);
                setMovements([]);
              }}
            >
              <option value="payable">Pagamento</option>
              <option value="receivable">Recebimento</option>
            </select>
          </Field>
          <Field label="Meio">
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="bank">Movimento do extrato</option>
              <option value="cash">Caixa informado manualmente</option>
              <option value="compensation">Compensação sem caixa</option>
            </select>
          </Field>
        </div>
        <Field label="Data da liquidação">
          <input
            name="happened_on"
            type="date"
            required
            defaultValue={initialMovement?.happened_on || today()}
          />
        </Field>
        {method === "bank" && (
          <Field label="Movimentos bancários do grupo">
            <div className="choice-list">
              {candidates.length ? (
                candidates.map((m) => (
                  <label key={m.id}>
                    <input
                      type="checkbox"
                      checked={movements.includes(m.id)}
                      onChange={(e) =>
                        setMovements(
                          e.target.checked
                            ? [...movements, m.id]
                            : movements.filter((x) => x !== m.id),
                        )
                      }
                    />
                    <span>
                      {day(m.happened_on)} · {m.description}
                      <small>Disponível: {money(m.available_minor)}</small>
                    </span>
                  </label>
                ))
              ) : (
                <p className="muted">
                  Importe um extrato para selecionar os movimentos.
                </p>
              )}
            </div>
          </Field>
        )}
        <h3>Destinação às parcelas</h3>
        {allocations.map((row, i) => (
          <div className="form-grid" key={i}>
            <Field label={`Parcela ${i + 1}`}>
              <select
                required
                value={row.charge}
                onChange={(e) => {
                  const ch = eligible.find((x) => x.id === e.target.value);
                  setAllocations(
                    allocations.map((x, n) =>
                      n === i
                        ? {
                            charge: e.target.value,
                            amount: literal(ch?.balance_minor),
                          }
                        : x,
                    ),
                  );
                }}
              >
                <option value="">Selecione…</option>
                {eligible.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.title} · {day(ch.due_on)} · saldo{" "}
                    {money(ch.balance_minor)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Valor alocado (R$)">
              <input
                required
                inputMode="decimal"
                value={row.amount}
                onChange={(e) =>
                  setAllocations(
                    allocations.map((x, n) =>
                      n === i ? { ...x, amount: e.target.value } : x,
                    ),
                  )
                }
              />
            </Field>
            {allocations.length > 1 && (
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  setAllocations(allocations.filter((_, n) => n !== i))
                }
              >
                Remover destinação
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          className="secondary"
          onClick={() =>
            setAllocations([...allocations, { charge: "", amount: "" }])
          }
        >
          + Outra parcela
        </button>
        <Field label="Fundamento da confirmação">
          <input
            name="note"
            required
            maxLength={300}
            placeholder="Descreva a conferência realizada"
          />
        </Field>
        <div className="form-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button disabled={busy}>
            {busy ? "Confirmando…" : "Confirmar liquidação"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SplitForm({ charge, onClose }: { charge: Row; onClose: () => void }) {
  const { state, company, reload, notify } = useApp();
  const existing = state.splits.filter((s) => s.charge_id === charge.id);
  const [items, setItems] = useState(
    existing.length
      ? existing.map((s) => ({
          category: s.category_id,
          amount: literal(s.amount_minor),
        }))
      : [{ category: "", amount: literal(charge.amount_minor) }],
  );
  const [error, setError] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/charges/${charge.id}/split${query(company)}`, {
        method: "POST",
        body: JSON.stringify({
          expected_version: charge.version,
          items: items.map((x) => ({
            category_id: x.category,
            amount_minor: minor(x.amount),
          })),
        }),
      });
      await reload();
      notify("Rateio registrado com soma exata.");
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Modal title="Classificar e ratear parcela" onClose={onClose}>
      <form className="v48-form" onSubmit={save}>
        <ErrorBox error={error} />
        <p>
          {charge.title} · principal {money(charge.amount_minor)}
        </p>
        {items.map((x, i) => (
          <div className="form-grid" key={i}>
            <Field label="Classificação">
              <select
                required
                value={x.category}
                onChange={(e) =>
                  setItems(
                    items.map((r, n) =>
                      n === i ? { ...r, category: e.target.value } : r,
                    ),
                  )
                }
              >
                <option value="">Selecione…</option>
                {state.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Valor (R$)">
              <input
                required
                inputMode="decimal"
                value={x.amount}
                onChange={(e) =>
                  setItems(
                    items.map((r, n) =>
                      n === i ? { ...r, amount: e.target.value } : r,
                    ),
                  )
                }
              />
            </Field>
            {items.length > 1 && (
              <button
                type="button"
                className="text-button"
                onClick={() => setItems(items.filter((_, n) => n !== i))}
              >
                Remover
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          className="secondary"
          onClick={() => setItems([...items, { category: "", amount: "" }])}
        >
          + Rateio
        </button>
        <p className="form-note">
          A soma precisa corresponder ao principal, sem arredondamento por ponto
          flutuante.
        </p>
        <button>Confirmar classificação</button>
      </form>
    </Modal>
  );
}

export function Obligations() {
  const { state, company, reload, notify } = useApp();
  const [create, setCreate] = useState(false);
  const [settle, setSettle] = useState<Row | null>(null);
  const [split, setSplit] = useState<Row | null>(null);
  const [reverse, setReverse] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("open");
  const charges = state.charges.filter(
    (c) =>
      filter === "all" ||
      (filter === "open" ? c.balance_minor > 0 : c.balance_minor === 0),
  );
  async function reverseSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reverse) return;
    const f = new FormData(e.currentTarget);
    try {
      await api(`/settlements/${reverse.id}/reverse${query(company)}`, {
        method: "POST",
        body: JSON.stringify({
          happened_on: String(f.get("date")),
          reason: String(f.get("reason")),
        }),
      });
      await reload();
      notify("Reversão registrada; histórico preservado.");
      setReverse(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <Toolbar
        title="Obrigações"
        description="Compromissos, parcelas e liquidações com origem rastreável."
      >
        <button onClick={() => setCreate(true)}>+ Reconhecer obrigação</button>
      </Toolbar>
      <div className="metric-grid">
        <div className="metric">
          <span>A pagar · saldo confirmado</span>
          <strong className="outflow">
            {money(
              state.charges
                .filter((x) => x.direction === "payable")
                .reduce((s, x) => s + x.balance_minor, 0),
            )}
          </strong>
        </div>
        <div className="metric">
          <span>A receber · saldo confirmado</span>
          <strong className="inflow">
            {money(
              state.charges
                .filter((x) => x.direction === "receivable")
                .reduce((s, x) => s + x.balance_minor, 0),
            )}
          </strong>
        </div>
        <div className="metric">
          <span>Parcelas em aberto</span>
          <strong>
            {state.charges.filter((x) => x.balance_minor > 0).length}
          </strong>
        </div>
      </div>
      <div className="v48-panel">
        <div className="panel-toolbar">
          <h2>Parcelas</h2>
          <select
            aria-label="Situação das parcelas"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="open">Em aberto</option>
            <option value="paid">Liquidadas</option>
            <option value="all">Todas</option>
          </select>
        </div>
        {charges.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Compromisso</th>
                  <th>Vencimento</th>
                  <th>Principal</th>
                  <th>Saldo</th>
                  <th>Origem e ações</th>
                </tr>
              </thead>
              <tbody>
                {charges.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.title}</strong>
                      <small>
                        Parcela {c.sequence} · <Badge value={c.direction} />
                      </small>
                    </td>
                    <td>{day(c.due_on)}</td>
                    <td className="numeric">{money(c.amount_minor)}</td>
                    <td
                      className={`numeric ${c.direction === "payable" ? "outflow" : "inflow"}`}
                    >
                      {money(c.balance_minor)}
                    </td>
                    <td>
                      <div className="inline-actions">
                        <Source id={c.source_document_id} />
                        <button
                          className="text-button"
                          onClick={() => setSplit(c)}
                        >
                          Classificar
                        </button>
                        {c.balance_minor > 0 && (
                          <button
                            className="secondary small"
                            onClick={() => setSettle(c)}
                          >
                            Liquidar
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
          <Empty title="Nenhuma parcela nesta situação">
            Reconheça uma obrigação manualmente ou a partir de uma revisão
            aceita.
          </Empty>
        )}
      </div>
      <div className="v48-panel">
        <div className="panel-toolbar">
          <h2>Histórico de liquidações</h2>
        </div>
        {state.settlements.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Meio / fundamento</th>
                  <th>Valor</th>
                  <th>Histórico</th>
                </tr>
              </thead>
              <tbody>
                {state.settlements.map((s) => (
                  <tr key={s.id}>
                    <td>{day(s.happened_on)}</td>
                    <td>
                      <Badge value={s.method} />
                      <small>{s.note}</small>
                    </td>
                    <td className="numeric">{money(s.amount_minor)}</td>
                    <td>
                      {s.method === "reversal" ? (
                        "Registro de reversão"
                      ) : state.settlements.some(
                          (r) => r.reversal_of === s.id,
                        ) ? (
                        <Badge value="rejected" />
                      ) : (
                        <button
                          className="text-button"
                          onClick={() => {
                            setError("");
                            setReverse(s);
                          }}
                        >
                          Reverter
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Nenhuma liquidação confirmada">
            Revisar ou importar documentos não produz baixas.
          </Empty>
        )}
      </div>
      {create && <ObligationForm onClose={() => setCreate(false)} />}{" "}
      {settle && (
        <SettlementForm
          initialCharge={settle}
          onClose={() => setSettle(null)}
        />
      )}{" "}
      {split && <SplitForm charge={split} onClose={() => setSplit(null)} />}
      {reverse && (
        <Modal title="Reverter liquidação" onClose={() => setReverse(null)}>
          <form className="v48-form" onSubmit={reverseSave}>
            <ErrorBox error={error} />
            <p>
              Valor original: {money(reverse.amount_minor)}. A reversão libera
              as alocações, preservando todos os registros.
            </p>
            <Field label="Data da reversão">
              <input name="date" required type="date" defaultValue={today()} />
            </Field>
            <Field label="Motivo">
              <input name="reason" required maxLength={300} />
            </Field>
            <button>Registrar reversão</button>
          </form>
        </Modal>
      )}
    </>
  );
}
