import { useApp } from "./context";
import { useState } from "react";
import type { FormEvent } from "react";
import { api, day, literal, minor, money, query, today } from "./api";
import type { Row } from "./api";
import { Badge, Empty, ErrorBox, Field, Modal, Toolbar } from "./ui";

const names: Record<string, string> = {
  parties: "Pessoa",
  assets: "Ativo",
  contracts: "Contrato",
  categories: "Classificação",
  accounts: "Conta bancária",
  forecasts: "Previsão",
  tasks: "Tarefa",
  companies: "Empresa",
};

export function EntityForm({
  kind,
  onClose,
  existing,
  initial,
}: {
  kind: string;
  onClose: () => void;
  existing?: Row;
  initial?: Row;
}) {
  const { company, state, reload, notify } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(event.currentTarget);
    const val = (key: string) => String(f.get(key) || "");
    try {
      let p: Row = {};
      if (kind === "companies")
        p = { name: val("name"), identifier: val("identifier") || null };
      if (kind === "parties")
        p = {
          name: val("name"),
          kind: val("kind"),
          identifier: val("identifier") || null,
          roles: f.getAll("roles"),
          aliases: val("aliases")
            .split(";")
            .map((x) => x.trim())
            .filter(Boolean),
        };
      if (kind === "assets")
        p = {
          name: val("name"),
          kind: val("kind"),
          identifier: val("identifier") || null,
          address: val("address") || null,
          notes: val("notes"),
        };
      if (kind === "contracts")
        p = {
          title: val("title"),
          party_id: val("party_id") || null,
          asset_id: val("asset_id") || null,
          direction: val("direction"),
          amount_minor: minor(val("amount")),
          starts_on: val("starts_on"),
          ends_on: val("ends_on") || null,
          due_day: Number(val("due_day")),
          notes: val("notes"),
        };
      if (kind === "categories")
        p = {
          family: val("family"),
          name: val("name"),
          direction: val("direction"),
          code: val("code") || null,
          account_code: val("account_code") || null,
          valid_from: val("valid_from"),
        };
      if (kind === "accounts")
        p = {
          name: val("name"),
          bank_code: val("bank_code"),
          opening_balance_minor: val("opening") ? minor(val("opening")) : null,
          opening_on: val("opening_on") || null,
        };
      if (kind === "forecasts")
        p = {
          title: val("title"),
          direction: val("direction"),
          amount_minor: minor(val("amount")),
          expected_on: val("expected_on"),
          notes: val("notes"),
        };
      if (kind === "tasks")
        p = {
          asset_id: val("asset_id") || null,
          charge_id: val("charge_id") || null,
          forecast_id: val("forecast_id") || null,
          account_id: val("account_id") || null,
          title: val("title"),
          due_on: val("due_on") || null,
          document_id: val("document_id") || null,
          contract_id: val("contract_id") || null,
          notes: val("notes"),
        };
      let path = kind === "companies" ? "/companies" : `/register/${kind}`;
      if (existing && kind === "contracts") {
        path = `/contracts/${existing.id}/amend`;
        p.expected_version = existing.version;
        p.reason = val("reason");
      }
      await api(path + query(company), {
        method: "POST",
        body: JSON.stringify(p),
      });
      notify(
        existing ? "Nova versão registrada." : `${names[kind]} cadastrado(a).`,
      );
      await reload();
      onClose();
      if (kind === "companies") window.location.reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function select(name: string, data: Row[], label: string, value?: string) {
    return (
      <Field label={label}>
        <select name={name} defaultValue={value || ""}>
          <option value="">Não informado</option>
          {data.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name || r.title}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  return (
    <Modal
      title={`${existing ? "Aditar" : "Cadastrar"} ${names[kind].toLowerCase()}`}
      onClose={onClose}
    >
      <form onSubmit={save} className="v48-form">
        <ErrorBox error={error} />
        <Field
          label={
            ["contracts", "forecasts", "tasks"].includes(kind)
              ? "Título"
              : "Nome"
          }
        >
          <input
            name={
              ["contracts", "forecasts", "tasks"].includes(kind)
                ? "title"
                : "name"
            }
            required
            maxLength={300}
            defaultValue={existing?.title || existing?.name || initial?.title || ""}
            autoFocus
          />
        </Field>
        {kind === "parties" && (
          <>
            <Field label="Tipo">
              <select name="kind">
                <option value="organization">Pessoa jurídica</option>
                <option value="person">Pessoa física</option>
              </select>
            </Field>
            <Field label="Papéis">
              <span className="checkbox-grid">
                {[
                  ["supplier", "Fornecedor"],
                  ["customer", "Cliente"],
                  ["partner", "Sócio"],
                  ["owner", "Proprietário"],
                  ["tenant", "Locatário"],
                  ["other", "Outro"],
                ].map(([value, label]) => (
                  <label key={value}>
                    <input type="checkbox" name="roles" value={value} />
                    {label}
                  </label>
                ))}
              </span>
            </Field>
            <Field
              label="Outros nomes"
              hint="Separe os aliases por ponto e vírgula."
            >
              <input name="aliases" />
            </Field>
          </>
        )}
        {["parties", "companies", "assets"].includes(kind) && (
          <Field
            label="Identificador"
            hint="Preserve zeros e letras. Nomes iguais não mesclam registros."
          >
            <input name="identifier" maxLength={80} />
          </Field>
        )}
        {kind === "assets" && (
          <>
            <Field label="Tipo de ativo">
              <select name="kind">
                <option value="property">Imóvel</option>
                <option value="vehicle">Veículo</option>
                <option value="equipment">Equipamento</option>
                <option value="other">Outro</option>
              </select>
            </Field>
            <Field label="Endereço ou localização">
              <input name="address" maxLength={500} />
            </Field>
          </>
        )}
        {["contracts", "forecasts", "categories"].includes(kind) && (
          <Field label="Natureza">
            <select
              name="direction"
              defaultValue={existing?.direction || "payable"}
            >
              <option value="payable">Saída / a pagar</option>
              <option value="receivable">Entrada / a receber</option>
              {kind === "categories" && <option value="both">Ambos</option>}
            </select>
          </Field>
        )}
        {["contracts", "forecasts"].includes(kind) && (
          <Field label="Valor (R$)">
            <input
              name="amount"
              inputMode="decimal"
              placeholder="0,00"
              required
              defaultValue={literal(existing?.amount_minor)}
            />
          </Field>
        )}
        {kind === "contracts" && (
          <>
            {select(
              "party_id",
              state.parties,
              "Contraparte",
              existing?.party_id,
            )}
            {select(
              "asset_id",
              state.assets,
              "Ativo relacionado",
              existing?.asset_id,
            )}
            <div className="form-grid">
              <Field label="Início">
                <input
                  type="date"
                  name="starts_on"
                  required
                  defaultValue={existing?.starts_on || today()}
                />
              </Field>
              <Field label="Fim">
                <input
                  type="date"
                  name="ends_on"
                  defaultValue={existing?.ends_on || ""}
                />
              </Field>
            </div>
            <Field
              label="Dia do vencimento mensal"
              hint="Meses curtos usam o último dia disponível."
            >
              <input
                type="number"
                min="1"
                max="31"
                name="due_day"
                required
                defaultValue={existing?.due_day || 10}
              />
            </Field>
            {existing && (
              <Field label="Motivo do aditivo">
                <input name="reason" required maxLength={300} />
              </Field>
            )}
          </>
        )}
        {kind === "categories" && (
          <>
            <Field label="Grupo do plano de contas"><input name="family" maxLength={160}/></Field>
            <div className="form-grid">
              <Field label="Código gerencial">
                <input name="code" />
              </Field>
              <Field label="Conta contábil de referência">
                <input name="account_code" />
              </Field>
            </div>
            <Field label="Válida desde">
              <input
                type="date"
                name="valid_from"
                required
                defaultValue={today()}
              />
            </Field>
            <p className="form-note">
              O mapeamento é informado por você. Não há publicação ou envio a
              software contábil.
            </p>
          </>
        )}
        {kind === "accounts" && (
          <>
            <Field label="Código do banco">
              <input name="bank_code" maxLength={20} />
            </Field>
            <div className="form-grid">
              <Field label="Saldo inicial informado (R$)">
                <input
                  name="opening"
                  inputMode="decimal"
                  placeholder="Desconhecido"
                />
              </Field>
              <Field label="Data-base">
                <input type="date" name="opening_on" />
              </Field>
            </div>
            <p className="form-note">
              Sem saldo e data-base, o saldo permanece desconhecido.
            </p>
          </>
        )}
        {kind === "forecasts" && (
          <Field label="Data prevista">
            <input
              type="date"
              name="expected_on"
              required
              defaultValue={initial?.due_on || today()}
            />
          </Field>
        )}
        {kind === "tasks" && (
          <>
            <Field label="Prazo">
              <input type="date" name="due_on" defaultValue={initial?.due_on || ""} />
            </Field>
            {select("document_id", state.documents, "Documento relacionado", initial?.document_id)}
            {select("contract_id", state.contracts, "Contrato relacionado", initial?.contract_id)}
            {select("asset_id", state.assets, "Ativo relacionado", initial?.asset_id)}
            {select("charge_id", state.charges, "Parcela relacionada", initial?.charge_id)}
            {select("forecast_id", state.forecasts, "Previsão relacionada", initial?.forecast_id)}
            {select("account_id", state.accounts, "Conta relacionada", initial?.account_id)}
          </>
        )}
        {["assets", "contracts", "forecasts", "tasks"].includes(kind) && (
          <Field label="Observações">
            <textarea
              name="notes"
              rows={3}
              maxLength={3000}
              defaultValue={existing?.notes || ""}
            />
          </Field>
        )}
        <div className="form-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button disabled={busy}>
            {busy
              ? "Salvando…"
              : existing
                ? "Registrar aditivo"
                : "Salvar cadastro"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function Registry({ kind }: { kind: string }) {
  const { state, company, reload, notify } = useApp();
  const [detail, setDetail] = useState<Row | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Row | undefined>();
  const [search, setSearch] = useState("");
  const [generate, setGenerate] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const data = (state[kind] || []).filter((r) =>
    JSON.stringify(r).toLowerCase().includes(search.toLowerCase()),
  );
  const titles: Record<string, string> = {
    parties: "Pessoas e organizações",
    assets: "Patrimônio",
    contracts: "Contratos",
    categories: "Classificações",
    accounts: "Contas bancárias",
  };
  async function generatePeriod(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!generate) return;
    const f = new FormData(e.currentTarget);
    try {
      const result = await api(
        `/contracts/${generate.id}/generate${query(company)}`,
        {
          method: "POST",
          body: JSON.stringify({ period: String(f.get("period")) + "-01" }),
        },
      );
      await reload();
      notify(
        result.replayed
          ? "O período já possui uma obrigação."
          : "Obrigação mensal reconhecida.",
      );
      setGenerate(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <Toolbar
        title={titles[kind]}
        description={
          kind === "contracts"
            ? "Condições versionadas e recorrências reconhecidas por período."
            : "Cadastros da empresa, com identidade e origem preservadas."
        }
      >
        <button onClick={() => setCreating(true)}>+ {names[kind]}</button>
      </Toolbar>
      <div className="v48-panel">
        <div className="panel-toolbar">
          <input
            className="search"
            aria-label="Buscar cadastro"
            placeholder="Buscar por nome ou identificador…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span className="muted">{data.length} registros</span>
        </div>
        {data.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nome / título</th>
                  <th>Detalhes</th>
                  <th>Referência</th>
                  {kind === "contracts" && <th>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.name || r.title}</strong>
                      {["parties", "assets", "contracts"].includes(kind) && (
                        <small>
                          <button
                            className="text-button"
                            onClick={async () => {
                              try {
                                setDetail(
                                  await api(
                                    "/entities/" +
                                      kind +
                                      "/" +
                                      r.id +
                                      query(company),
                                  ),
                                );
                              } catch (e) {
                                setError((e as Error).message);
                              }
                            }}
                          >
                            Ficha e fontes ↗
                          </button>
                        </small>
                      )}
                      {r.notes && <small>{r.notes}</small>}
                    </td>
                    <td>
                      {r.kind && <Badge value={r.kind} />}
                      {r.direction && <Badge value={r.direction} />}{" "}
                      {r.roles?.join(", ")}
                    </td>
                    <td>
                      {kind === "contracts" ? (
                        <>
                          {money(r.amount_minor)}
                          <small>
                            Mensal · dia {r.due_day} · v{r.version} · desde{" "}
                            {day(r.starts_on)}
                          </small>
                        </>
                      ) : kind === "categories" ? (
                        <>
                          {r.code || "Sem código"}
                          <small>
                            Conta {r.account_code || "não informada"} · desde{" "}
                            {day(r.valid_from)}
                          </small>
                        </>
                      ) : kind === "accounts" ? (
                        <>
                          {money(r.opening_balance_minor)}
                          <small>Data-base: {day(r.opening_on)}</small>
                        </>
                      ) : (
                        <>
                          {r.identifier || "Não informado"}
                          <small>{r.address}</small>
                        </>
                      )}
                    </td>
                    {kind === "contracts" && (
                      <td>
                        <div className="inline-actions">
                          <button
                            className="secondary small"
                            onClick={() => {
                              setError("");
                              setGenerate(r);
                            }}
                          >
                            Gerar período
                          </button>
                          <button
                            className="text-button"
                            onClick={() => setEditing(r)}
                          >
                            Aditar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Comece pelo primeiro cadastro">
            Os registros ficam na empresa selecionada.
          </Empty>
        )}
      </div>
      {detail && (
        <Modal
          title={detail.entity.name || detail.entity.title}
          onClose={() => setDetail(null)}
          wide
        >
          <h3>Documentos vinculados</h3>
          {detail.sources.length ? (
            detail.sources.map((source: Row) => (
              <div key={source.id} className="history-item">
                <a
                  className="text-button"
                  href={"/documents/" + source.document_id}
                >
                  {source.document_title}
                </a>
                <p>{source.note}</p>
              </div>
            ))
          ) : (
            <p>Nenhum vínculo confirmado nesta empresa.</p>
          )}
          <h3>Obrigações relacionadas</h3>
          {detail.obligations.map((o: Row) => (
            <div className="history-item" key={o.id}>
              {o.title} · {money(o.amount_minor)} · {day(o.competence)}
            </div>
          ))}
          {detail.versions.length > 0 && (
            <>
              <h3>Versões do contrato</h3>
              {detail.versions.map((v: Row) => (
                <div className="history-item" key={v.id}>
                  <strong>Versão {v.version}</strong>
                  <p>{v.reason}</p>
                  <small>
                    {money(v.snapshot.amount_minor)} ·{" "}
                    {day(v.snapshot.starts_on)}
                  </small>
                </div>
              ))}
            </>
          )}
        </Modal>
      )}
      {creating && (
        <EntityForm kind={kind} onClose={() => setCreating(false)} />
      )}
      {editing && (
        <EntityForm
          kind={kind}
          existing={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {generate && (
        <Modal
          title="Reconhecer ocorrência do contrato"
          onClose={() => setGenerate(null)}
        >
          <form className="v48-form" onSubmit={generatePeriod}>
            <ErrorBox error={error} />
            <p>
              {generate.title} · {money(generate.amount_minor)}
            </p>
            <Field label="Período">
              <input
                type="month"
                name="period"
                required
                defaultValue={today().slice(0, 7)}
              />
            </Field>
            <p className="form-note">
              Gera uma obrigação por período. Repetir a solicitação recupera a
              mesma obrigação.
            </p>
            <button>Reconhecer obrigação</button>
          </form>
        </Modal>
      )}
    </>
  );
}
