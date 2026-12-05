import { useApp } from "./context";
import { useState } from "react";
import { api, day, money, query } from "./api";
import type { Row } from "./api";
import { Badge, Empty, ErrorBox, Modal, Source, Toolbar } from "./ui";
import { EntityForm } from "./Registry";

export function Planning() {
  const { company, state, reload, notify } = useApp();
  const [kind, setKind] = useState("");
  const [convert, setConvert] = useState<Row | null>(null);
  const [error, setError] = useState("");
  async function recognize() {
    try {
      await api("/forecasts/" + convert!.id + "/convert" + query(company), {
        method: "POST",
      });
      await reload();
      setConvert(null);
      notify("Previsão convertida em obrigação, uma única vez.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function status(t: Row) {
    try {
      await api("/tasks/" + t.id + "/status" + query(company), {
        method: "POST",
        body: JSON.stringify({
          status: t.status === "done" ? "open" : "done",
          expected_version: t.version,
        }),
      });
      await reload();
      notify("Tarefa atualizada.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <Toolbar
        title="Planejamento e trabalho"
        description="Separe estimativas, compromissos reconhecidos e tarefas operacionais."
      >
        <button className="secondary" onClick={() => setKind("tasks")}>
          + Tarefa
        </button>
        <button onClick={() => setKind("forecasts")}>+ Previsão</button>
      </Toolbar>
      <ErrorBox error={error} />
      <div className="v48-panel">
        <div className="panel-toolbar">
          <h2>Previsões</h2>
          <span className="muted">Sem efeito no realizado</span>
        </div>
        {state.forecasts.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Data esperada</th>
                  <th>Natureza</th>
                  <th>Valor</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.forecasts.map((f) => (
                  <tr key={f.id}>
                    <td>
                      {f.title}
                      <small>{f.notes}</small>
                    </td>
                    <td>{day(f.expected_on)}</td>
                    <td>
                      <Badge value={f.direction} />
                    </td>
                    <td className="numeric">{money(f.amount_minor)}</td>
                    <td>
                      {f.converted_obligation_id ? (
                        "Convertida em obrigação"
                      ) : (
                        <button
                          className="secondary small"
                          onClick={() => {
                            setError("");
                            setConvert(f);
                          }}
                        >
                          Reconhecer compromisso
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Nenhuma previsão registrada">
            Registre expectativas sem misturá-las com valores já reconhecidos.
          </Empty>
        )}
      </div>
      <div className="v48-panel">
        <div className="panel-toolbar">
          <h2>Tarefas</h2>
        </div>
        {state.tasks.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Trabalho</th>
                  <th>Prazo</th>
                  <th>Fonte</th>
                  <th>Situação</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.tasks.map((t) => (
                  <tr key={t.id}>
                    <td>
                      {t.title}
                      <small>{t.notes}</small>
                    </td>
                    <td>{day(t.due_on)}</td>
                    <td>
                      <Source id={t.document_id} />
                    </td>
                    <td>
                      <Badge value={t.status} />
                    </td>
                    <td>
                      <button className="text-button" onClick={() => status(t)}>
                        {t.status === "done" ? "Reabrir" : "Concluir"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Nenhuma tarefa registrada">
            Uma tarefa concluída não reconhece despesas nem confirma pagamentos.
          </Empty>
        )}
      </div>
      {kind && <EntityForm kind={kind} onClose={() => setKind("")} />}
      {convert && (
        <Modal
          title="Reconhecer previsão como compromisso"
          onClose={() => setConvert(null)}
        >
          <ErrorBox error={error} />
          <p>
            {convert.title} · {money(convert.amount_minor)} ·{" "}
            {day(convert.expected_on)}
          </p>
          <p>
            Será criada uma obrigação com uma parcela. Esta ação não registra
            pagamento.
          </p>
          <button onClick={recognize}>Confirmar reconhecimento</button>
        </Modal>
      )}
    </>
  );
}
