import { PdfViewer } from "./PdfViewer";
import { useApp } from "./context";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, day, literal, minor, query } from "./api";
import type { Row } from "./api";
import { Badge, Empty, ErrorBox, Field, Modal, Toolbar } from "./ui";
import { ObligationForm } from "./Finance";

const kinds: Record<string, string> = {
  unknown: "Não definido",
  invoice: "Nota / fatura",
  bill: "Cobrança / boleto",
  bank_receipt: "Comprovante bancário",
  contract: "Contrato",
  statement: "Extrato",
  other: "Outro",
};

export function Upload({ onClose }: { onClose: () => void }) {
  const { company, reload, notify } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const files = new FormData(e.currentTarget).getAll("files") as File[];
    let count = 0;
    try {
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        await api("/documents" + query(company), {
          method: "POST",
          body: form,
        });
        count++;
      }
      await reload();
      notify(`${count} documento(s) recebido(s) para revisão.`);
      onClose();
    } catch (e) {
      setError(`${count} recebido(s). ${(e as Error).message}`);
      await reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Enviar documentos" onClose={onClose}>
      <form className="v48-form" onSubmit={send}>
        <p>
          Os originais serão preservados. A leitura prepara sugestões para sua
          conferência.
        </p>
        <ErrorBox error={error} />
        <Field label="Arquivos PDF, PNG ou JPEG" hint="Até 20 MiB por arquivo.">
          <input
            name="files"
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            required
            multiple
          />
        </Field>
        <button disabled={busy}>
          {busy ? "Enviando…" : "Receber e preparar leitura"}
        </button>
      </form>
    </Modal>
  );
}

export function Documents({ inbox = false }: { inbox?: boolean }) {
  const { state, navigate } = useApp();
  const [search, setSearch] = useState("");
  const [upload, setUpload] = useState(false);
  const docs = state.documents.filter(
    (d) =>
      (!inbox || ["pending", "deferred"].includes(d.review_state)) &&
      d.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  return (
    <>
      <Toolbar
        title={inbox ? "Caixa de entrada" : "Documentos"}
        description={
          inbox
            ? "Revise o que chegou e confirme cada informação antes de usá-la no ERP."
            : "Acervo único: originais, interpretações e decisões com sua origem."
        }
      >
        <button onClick={() => setUpload(true)}>+ Enviar documentos</button>
      </Toolbar>
      <div className="v48-panel">
        <div className="panel-toolbar">
          <h2>{docs.length} documentos</h2>
          <input
            aria-label="Buscar documentos"
            placeholder="Buscar pelo nome…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {docs.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Documento</th>
                  <th>Revisão</th>
                  <th>Leitura</th>
                  <th>Recebido</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <button
                        className="document-name text-button"
                        onClick={() => navigate("/documents/" + d.id)}
                      >
                        {d.title}
                      </button>
                      <small>
                        {Math.ceil(d.byte_size / 1024)} KB ·{" "}
                        {d.source_kind === "generated"
                          ? "Criado no ERP"
                          : d.source_kind === "import"
                            ? "Acervo Movimento"
                            : "Enviado"}
                        {d.duplicate_count > 0 &&
                          ` · ${d.duplicate_count} ocorrência(s) com conteúdo igual`}
                      </small>
                    </td>
                    <td>
                      <Badge value={d.review_state} />
                    </td>
                    <td>
                      <Badge value={d.processing_state || "queued"} />
                    </td>
                    <td>{day(d.created_at)}</td>
                    <td>
                      <button
                        className="secondary small"
                        onClick={() => navigate("/documents/" + d.id)}
                      >
                        Revisar →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Nenhum documento nesta seleção">
            Envie um arquivo ou ajuste a busca.
          </Empty>
        )}
      </div>
      {upload && <Upload onClose={() => setUpload(false)} />}
    </>
  );
}

export function DocumentDetail({ id }: { id: string }) {
  const { company, state, reload, notify, navigate } = useApp();
  const [doc, setDoc] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [fields, setFields] = useState<Row>({});
  const [basis, setBasis] = useState<Row>({});
  const [evidenceJob, setEvidenceJob] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recognize, setRecognize] = useState(false);
  const [link, setLink] = useState(false);
  const [targetKind, setTargetKind] = useState("party_id");
  async function refresh() {
    const d = await api("/documents/" + id + query(company));
    setDoc(d);
    return d;
  }
  useEffect(() => {
    let live = true;
    api("/documents/" + id + query(company))
      .then((d) => {
        if (!live) return;
        setDoc(d);
        setFields(d.reviews[0]?.fields || {});
        setBasis({});
        setEvidenceJob(null);
        setDirty(false);
        setSelected(d.jobs.find((j: Row) => j.result?.pages)?.id || "");
      })
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [id, company]);
  useEffect(() => {
    const timer = setInterval(() => {
      api("/documents/" + id + query(company))
        .then(setDoc)
        .catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [id, company]);
  const job = doc?.jobs.find((j: Row) => j.id === selected);
  const result = job?.result;
  const accepted = doc?.reviews.find((r: Row) => r.decision === "accepted");
  function edit(name: string, value: unknown) {
    setFields((v) => ({ ...v, [name]: value }));
    setBasis((v) => ({
      ...v,
      [name]: { basis: "manual", page: null, quote: "" },
    }));
    setDirty(true);
  }
  function suggestions() {
    const next: Row = { ...fields };
    const refs: Row = {};
    for (const [name, s] of Object.entries(result?.suggestions || {}) as [
      string,
      Row,
    ][]) {
      if (s.value != null && !s.conflict) {
        next[name] = s.value;
        refs[name] =
          s.evidence?.basis === "source"
            ? s.evidence
            : { basis: "manual", page: null, quote: "" };
      }
    }
    setFields(next);
    setBasis(refs);
    setEvidenceJob(job.id);
    setDirty(true);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setError("");
    setBusy(true);
    try {
      await api("/documents/" + id + "/review" + query(company), {
        method: "POST",
        body: JSON.stringify({
          expected_version: doc!.version,
          decision: data.get("decision"),
          note: data.get("note"),
          processing_job_id: evidenceJob,
          fields: {
            document_kind: fields.document_kind || "unknown",
            amount_minor: fields.amount_minor ?? null,
            issued_on: fields.issued_on || null,
            due_on: fields.due_on || null,
            counterparty: fields.counterparty || "",
            description: fields.description || "",
            evidence: basis,
          },
        }),
      });
      await refresh();
      await reload();
      setDirty(false);
      notify("Revisão registrada. Nenhum efeito financeiro foi aplicado.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function process(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try {
      await api("/documents/" + id + "/process" + query(company), {
        method: "POST",
        body: JSON.stringify({
          provider: data.get("provider"),
          page: Number(data.get("page")),
        }),
      });
      await refresh();
      await reload();
      notify("Leitura adicionada à fila. Sua revisão permanece preservada.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function generate() {
    try {
      const created = await api("/documents/generate" + query(company), {
        method: "POST",
        body: JSON.stringify({
          review_id: accepted.id,
          title: "Conferência documental",
        }),
      });
      await reload();
      navigate("/documents/" + created.id);
      notify("PDF criado no acervo, vinculado à revisão de origem.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function saveLink(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try {
      await api("/documents/" + id + "/links" + query(company), {
        method: "POST",
        body: JSON.stringify({
          [targetKind]: data.get("target"),
          evidence: { basis: "manual", page: null, quote: "" },
          note: data.get("note"),
        }),
      });
      await refresh();
      setLink(false);
      notify("Vínculo confirmado.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (!doc)
    return (
      <>
        <ErrorBox error={error} />
        <p>Carregando documento…</p>
      </>
    );
  const targets: Record<string, Row[]> = {
    party_id: state.parties,
    asset_id: state.assets,
    contract_id: state.contracts,
    obligation_id: state.obligations,
  };
  const original = "/api/v48/documents/" + id + "/original" + query(company);
  return (
    <>
      <button
        className="text-button back"
        onClick={() => navigate("/documents")}
      >
        ← Voltar ao acervo
      </button>
      <Toolbar
        title={doc.title}
        description="Confira a fonte, revise as sugestões e escolha o próximo passo."
      >
        <a className="button secondary" href={original + "&download=true"}>
          Baixar original
        </a>
      </Toolbar>
      <ErrorBox error={error} />
      <div className="review-status">
        <Badge value={doc.review_state} />
        <span>
          Revisão {doc.version - 1} · original verificado ·{" "}
          {Math.ceil(doc.byte_size / 1024)} KB
        </span>
        {dirty && <span className="unsaved">Alterações não salvas</span>}
      </div>
      <div className="review-grid">
        <section className="v48-panel original-panel">
          <div className="panel-toolbar">
            <h2>Documento original</h2>
            <a
              className="text-button"
              href={original}
              target="_blank"
              rel="noreferrer"
            >
              Abrir em nova aba ↗
            </a>
          </div>
          {doc.mime === "application/pdf" ? (
            <PdfViewer key={id} url={original} />
          ) : (
            <img
              className="original-image"
              alt="Documento original"
              src={original}
            />
          )}
          <details className="integrity">
            <summary>Origem e integridade</summary>
            <p>Documento {doc.id}</p>
            <p>
              SHA-256 <code>{doc.sha256}</code>
            </p>
            <p>Origem: {doc.source_kind}. O original permanece imutável.</p>
          </details>
        </section>
        <section className="v48-panel">
          <div className="panel-toolbar">
            <h2>Conferência</h2>
            <span className="muted">Decisão humana</span>
          </div>
          <form className="v48-form padded" onSubmit={save}>
            <p className="notice">
              Uma revisão aceita descreve o documento. Reconhecer uma obrigação
              ou liquidar uma parcela exige outra ação explícita.
            </p>
            <Field label="Tipo de documento">
              <select
                value={fields.document_kind || "unknown"}
                onChange={(e) => edit("document_kind", e.target.value)}
              >
                {Object.entries(kinds).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="form-grid">
              <Field label="Valor principal (R$)">
                <input
                  key={fields.amount_minor ?? "empty"}
                  defaultValue={literal(fields.amount_minor)}
                  placeholder="0,00"
                  inputMode="decimal"
                  onBlur={(e) => {
                    try {
                      edit(
                        "amount_minor",
                        e.target.value ? minor(e.target.value) : null,
                      );
                      setError("");
                    } catch (ex) {
                      setError((ex as Error).message);
                    }
                  }}
                />
              </Field>
              <Field label="Contraparte mencionada">
                <input
                  value={fields.counterparty || ""}
                  maxLength={300}
                  onChange={(e) => edit("counterparty", e.target.value)}
                />
              </Field>
              <Field label="Emissão">
                <input
                  type="date"
                  value={fields.issued_on || ""}
                  onChange={(e) => edit("issued_on", e.target.value)}
                />
              </Field>
              <Field label="Vencimento">
                <input
                  type="date"
                  value={fields.due_on || ""}
                  onChange={(e) => edit("due_on", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Descrição conferida">
              <textarea
                maxLength={3000}
                value={fields.description || ""}
                onChange={(e) => edit("description", e.target.value)}
              />
            </Field>
            <Field label="Decisão">
              <select name="decision" defaultValue="accepted">
                <option value="accepted">Aceitar a revisão</option>
                <option value="deferred">
                  Adiar para completar informações
                </option>
                <option value="rejected">Rejeitar interpretação</option>
              </select>
            </Field>
            <Field label="Justificativa / observação">
              <textarea
                name="note"
                required
                maxLength={300}
                placeholder="O que foi conferido e o que ainda depende de confirmação"
              />
            </Field>
            <button disabled={busy}>
              {busy ? "Salvando…" : "Registrar revisão"}
            </button>
          </form>
        </section>
      </div>
      <div className="two-columns">
        <section className="v48-panel padded">
          <h2>Leitura documental</h2>
          <p>
            Texto nativo lê as páginas disponíveis. OCR e modelos visuais
            analisam a página selecionada. Os modelos visuais são experimentais
            e podem errar valores e datas.
          </p>
          <form className="inline-form" onSubmit={process}>
            <Field label="Método">
              <select name="provider">
                <option value="native">Texto nativo</option>
                {state.capabilities.ocr && (
                  <option value="ocr">OCR local</option>
                )}
                {state.capabilities.vlm2b && (
                  <option value="vlm2b">Visual local 2B · experimental</option>
                )}
                {state.capabilities.vlm4b && (
                  <option value="vlm4b">Visual local 4B · experimental</option>
                )}
              </select>
            </Field>
            <Field label="Página">
              <input
                name="page"
                type="number"
                min="1"
                max="10000"
                defaultValue="1"
              />
            </Field>
            <button className="secondary">Preparar leitura</button>
          </form>
          <Field label="Interpretação para consultar">
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="">Selecione uma leitura</option>
              {doc.jobs.map((j: Row) => (
                <option key={j.id} value={j.id}>
                  {j.provider} · página {j.page} · {j.state} ·{" "}
                  {day(j.created_at)}
                </option>
              ))}
            </select>
          </Field>
          {job && (
            <>
              <p>
                <Badge value={job.state} />
                {job.error_code && <span> · {job.error_code}</span>}
              </p>
              {result && (
                <>
                  <p className="muted">
                    {result.coverage?.pages_processed} de{" "}
                    {result.coverage?.pages_total} página(s) processada(s).
                    Resultado sujeito à conferência.
                  </p>
                  {Object.keys(result.suggestions || {}).length > 0 ? (
                    <>
                      <button className="secondary" onClick={suggestions}>
                        Usar sugestões no formulário
                      </button>
                      <dl className="suggestions">
                        {Object.entries(result.suggestions).map(
                          ([name, s]: [string, any]) => (
                            <div key={name}>
                              <dt>{name}</dt>
                              <dd>
                                {s.conflict
                                  ? "Valores conflitantes: confira o original"
                                  : String(s.literal ?? s.value ?? "Ausente")}
                                {s.evidence?.quote && (
                                  <blockquote>
                                    Página {s.evidence.page}: {s.evidence.quote}
                                  </blockquote>
                                )}
                              </dd>
                            </div>
                          ),
                        )}
                      </dl>
                    </>
                  ) : (
                    <p>
                      Nenhum campo sugerido com segurança. Preencha a revisão a
                      partir do original.
                    </p>
                  )}
                  {result.warnings?.map((w: string, i: number) => (
                    <p className="notice" key={i}>
                      {w}
                    </p>
                  ))}
                  {result.pages?.map((p: Row) => (
                    <details key={p.page}>
                      <summary>Texto da página {p.page}</summary>
                      <pre className="source-text">
                        {p.text || "Sem texto extraído. Tente OCR."}
                      </pre>
                    </details>
                  ))}
                </>
              )}
            </>
          )}
        </section>
        <section className="v48-panel padded">
          <h2>Relações e próximos passos</h2>
          <p>
            Vincule a fonte aos cadastros existentes. Cada efeito financeiro tem
            confirmação própria.
          </p>
          <div className="stack-actions">
            <button className="secondary" onClick={() => setLink(true)}>
              Vincular a entidade
            </button>
            <button
              disabled={!accepted || doc.review_state !== "accepted"}
              onClick={() => setRecognize(true)}
            >
              Reconhecer obrigação a partir da revisão
            </button>
            <button
              className="secondary"
              disabled={!accepted || doc.review_state !== "accepted"}
              onClick={generate}
            >
              Criar PDF de conferência
            </button>
          </div>
          {doc.links.map((l: Row) => (
            <div className="history-item" key={l.id}>
              <strong>{l.target_name}</strong>
              <p>{l.note}</p>
            </div>
          ))}
          <h3>Histórico de decisões</h3>
          {doc.reviews.length ? (
            doc.reviews.map((r: Row) => (
              <div className="history-item" key={r.id}>
                <Badge value={r.decision} />
                <small>
                  {r.actor_name} ·{" "}
                  {new Date(r.created_at).toLocaleString("pt-BR")}
                </small>
                <p>{r.note}</p>
              </div>
            ))
          ) : (
            <p className="muted">Nenhuma revisão registrada.</p>
          )}
        </section>
      </div>
      {recognize && (
        <ObligationForm source={accepted} onClose={() => setRecognize(false)} />
      )}
      {link && (
        <Modal title="Vincular documento" onClose={() => setLink(false)}>
          <form className="v48-form" onSubmit={saveLink}>
            <ErrorBox error={error} />
            <Field label="Tipo de entidade">
              <select
                value={targetKind}
                onChange={(e) => setTargetKind(e.target.value)}
              >
                <option value="party_id">Pessoa / organização</option>
                <option value="asset_id">Ativo</option>
                <option value="contract_id">Contrato</option>
                <option value="obligation_id">Obrigação</option>
              </select>
            </Field>
            <Field label="Registro existente">
              <select name="target" required>
                <option value="">Selecione…</option>
                {targets[targetKind].map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name || t.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Fundamento do vínculo">
              <input name="note" required maxLength={300} />
            </Field>
            <button>Confirmar vínculo</button>
          </form>
        </Modal>
      )}
    </>
  );
}
