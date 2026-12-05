import { useApp } from "./context";
import { useState } from "react";
import { api, day, money, query } from "./api";
import { Badge, Empty, ErrorBox, Source, Toolbar } from "./ui";

export function Overview() {
  const { state, navigate } = useApp();
  const pending = state.documents.filter((d) =>
    ["pending", "deferred"].includes(d.review_state),
  );
  const steps = [
    [
      "01",
      "Revise as fontes",
      `${pending.length} documento(s) aguardando conferência.`,
      "/inbox",
      "Abrir caixa de entrada",
    ],
    [
      "02",
      "Reconheça compromissos",
      `${state.charges.filter((c) => c.balance_minor > 0).length} parcela(s) em aberto.`,
      "/obligations",
      "Ver obrigações",
    ],
    [
      "03",
      "Confira o realizado",
      `${state.movements.filter((m) => m.available_minor > 0 && !state.transfers.some((t) => t.debit_id === m.id || t.credit_id === m.id)).length} movimento(s) para conciliar.`,
      "/banking",
      "Abrir conciliação",
    ],
  ];
  return (
    <>
      <Toolbar
        title="Seu trabalho, a partir das fontes"
        description="Uma visão do acervo, dos compromissos e das próximas decisões."
      />
      <div className="welcome-band">
        <div>
          <span className="eyebrow">AMBIENTE DE AVALIAÇÃO · V48</span>
          <h2>
            Do documento à decisão,
            <br />
            com a origem preservada.
          </h2>
          <p>
            A IA prepara a leitura. Você confirma informações, vínculos e
            efeitos no ERP.
          </p>
        </div>
        <div className="welcome-mark" aria-hidden="true">
          D<span>↗</span>
        </div>
      </div>
      <div className="metric-grid">
        <div className="metric">
          <span>Documentos no acervo</span>
          <strong>{state.documents.length}</strong>
          <small>
            {
              state.documents.filter((d) => d.review_state === "accepted")
                .length
            }{" "}
            com revisão aceita
          </small>
        </div>
        <div className="metric">
          <span>Saldo a pagar</span>
          <strong className="outflow">
            {money(
              state.charges
                .filter((c) => c.direction === "payable")
                .reduce((v, c) => v + c.balance_minor, 0),
            )}
          </strong>
          <small>Compromissos confirmados</small>
        </div>
        <div className="metric">
          <span>Saldo a receber</span>
          <strong className="inflow">
            {money(
              state.charges
                .filter((c) => c.direction === "receivable")
                .reduce((v, c) => v + c.balance_minor, 0),
            )}
          </strong>
          <small>Compromissos confirmados</small>
        </div>
      </div>
      <h2 className="section-title">Próximos passos</h2>
      <div className="step-grid">
        {steps.map(([n, title, description, path, label]) => (
          <section className="v48-panel step" key={n}>
            <span className="step-number">{n}</span>
            <h3>{title}</h3>
            <p>{description}</p>
            <button className="text-button" onClick={() => navigate(path)}>
              {label} →
            </button>
          </section>
        ))}
      </div>
      <div className="v48-panel">
        <div className="panel-toolbar">
          <h2>Últimos documentos</h2>
          <button
            className="text-button"
            onClick={() => navigate("/documents")}
          >
            Ver acervo →
          </button>
        </div>
        {state.documents.slice(0, 5).map((d) => (
          <div className="document-row" key={d.id}>
            <span className="file-mark">PDF</span>
            <div>
              <button
                className="document-name text-button"
                onClick={() => navigate("/documents/" + d.id)}
              >
                {d.title}
              </button>
              <small>{day(d.created_at)}</small>
            </div>
            <Badge value={d.review_state} />
          </div>
        ))}
      </div>
    </>
  );
}

export function Operations({ audit = false }: { audit?: boolean }) {
  const { state, company, reload, notify } = useApp();
  const [error, setError] = useState("");
  async function cancel(id: string) {
    try {
      await api("/jobs/" + id + "/cancel" + query(company), { method: "POST" });
      await reload();
      notify("Cancelamento solicitado.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <Toolbar
        title={audit ? "Histórico de decisões" : "Processamento documental"}
        description={
          audit
            ? "Quem confirmou, qual registro foi afetado e quando."
            : "Acompanhe a fila local, a cobertura da leitura e o consumo medido."
        }
      />
      <ErrorBox error={error} />
      {audit ? (
        <div className="v48-panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Usuário</th>
                  <th>Evento</th>
                  <th>Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {state.audit.map((a) => (
                  <tr key={a.id}>
                    <td>{new Date(a.created_at).toLocaleString("pt-BR")}</td>
                    <td>{a.actor_name}</td>
                    <td>{a.event}</td>
                    <td>
                      <details>
                        <summary>Consultar registro</summary>
                        <pre className="source-text">
                          {JSON.stringify(a.details, null, 2)}
                        </pre>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          <div className="notice">
            Uma leitura pesada por vez. Limites por execução: 2 núcleos de CPU;
            até 4 GiB para texto/OCR ou 12 GiB para modelo visual; sem swap. Os
            providers externos estão desativados neste candidato.
          </div>
          <div className="metric-grid">
            {[
              "queued",
              "running",
              "completed",
              "partial",
              "failed",
              "cancelled",
            ].map((s) => (
              <div className="metric subtle" key={s}>
                <Badge value={s} />
                <strong>
                  {state.jobs.filter((j) => j.state === s).length}
                </strong>
              </div>
            ))}
          </div>
          <div className="v48-panel">
            {state.jobs.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Documento</th>
                      <th>Método</th>
                      <th>Estado</th>
                      <th>Medição</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {state.jobs.map((j) => (
                      <tr key={j.id}>
                        <td>
                          <Source id={j.document_id} />
                          <small>
                            {
                              state.documents.find(
                                (d) => d.id === j.document_id,
                              )?.title
                            }
                          </small>
                        </td>
                        <td>
                          <Badge value={j.provider} />
                          <small>
                            Página {j.page} · tentativa {j.attempts}
                          </small>
                        </td>
                        <td>
                          <Badge value={j.state} />
                          {j.error_code && <small>{j.error_code}</small>}
                        </td>
                        <td>
                          {j.metrics?.memory_peak_bytes
                            ? `${(j.metrics.memory_peak_bytes / 1024 ** 2).toFixed(0)} MiB`
                            : "—"}
                          <small>
                            {j.metrics?.workload_elapsed_seconds != null
                              ? `${Number(j.metrics.workload_elapsed_seconds).toFixed(1)} s`
                              : ""}
                          </small>
                        </td>
                        <td>
                          {["queued", "running"].includes(j.state) && (
                            <button
                              className="text-button"
                              disabled={j.cancel_requested}
                              onClick={() => cancel(j.id)}
                            >
                              {j.cancel_requested ? "Cancelando…" : "Cancelar"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty title="Fila vazia" />
            )}
          </div>
        </>
      )}
    </>
  );
}
