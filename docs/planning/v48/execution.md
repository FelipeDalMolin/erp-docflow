# Execução da v48 e evidências

**Envelope [#121](https://github.com/FelipeDalMolin/erp-docflow/issues/121), aprovado para o escopo explicitamente solicitado em 05/12/2026.** Revisão/merge humanos continuam necessários. O estado corrente pertence às Issues; este documento registra a preparação da frente #122.

| Frente | Issue / dependência | Estado inicial e entrega |
|---|---|---|
| W0 | [#122](https://github.com/FelipeDalMolin/erp-docflow/issues/122) | Documentação elegível; desenho saneado e draft PR |
| W1 | [#104](https://github.com/FelipeDalMolin/erp-docflow/issues/104), [#40](https://github.com/FelipeDalMolin/erp-docflow/issues/40), [#41](https://github.com/FelipeDalMolin/erp-docflow/issues/41), [#42](https://github.com/FelipeDalMolin/erp-docflow/issues/42) | Fundação original/upload/leitura; dependências vigentes, sem Issue duplicada |
| W2 | [#125](https://github.com/FelipeDalMolin/erp-docflow/issues/125) | Revisão e referências; desenho elegível, produto depende de W1 |
| W3 | [#123](https://github.com/FelipeDalMolin/erp-docflow/issues/123) | Spike independente de recursos, limites e medição |
| W4 | [#126](https://github.com/FelipeDalMolin/erp-docflow/issues/126) | Descoberta documental elegível; integração depende de W1/W2/W3 |
| W5 | [#127](https://github.com/FelipeDalMolin/erp-docflow/issues/127) | Financeiro/banking refinados; confirmar contratos e fatia antes do código |
| W6 | [#124](https://github.com/FelipeDalMolin/erp-docflow/issues/124) | Laboratório privado do artefato disponível, explicitando sua maturidade |
| W7 | [#128](https://github.com/FelipeDalMolin/erp-docflow/issues/128) | Patrimônio/contratos/classificação/planejamento/relatórios em fatias próprias |

## Identidade da execução

- Host: `docflow-host`, acesso SSH sob usuário `ops`.
- Origem oficial: `https://github.com/FelipeDalMolin/erp-docflow.git`.
- Base conferida: `1739ffbc4da7f3dbf9e55b5c66eabc091a4c0fef`.
- Clone de desenvolvimento: `/home/ops/Documents/Codex/erp-docflow-dev`.
- W0: `/home/ops/Documents/Codex/erp-docflow-worktrees/v48-design`, branch `docs/issue-122-v48-design`.
- W3: `/home/ops/Documents/Codex/erp-docflow-worktrees/v48-resource-lab`, branch `spike/issue-123-v48-resource-lab`.
- O checkout canônico e suas permissões não foram alterados. Nenhuma worktree controla shared-dev.
- O chat atual está no Windows; esses caminhos Linux não são attachments locais nem pastas sincronizadas.

## O que a autorização resolve e o que permanece pendente

A instrução atual cobre criação do clone gravável, trabalho documental, experimentos independentes e disponibilização de laboratório privado. Não declara concluídos os gates históricos da #104. A #40 não será iniciada, duplicada ou contornada com outro backend apresentado como equivalente. Decisões E1–E6 são propostas revisáveis; documentação candidata não muda contratos aceitos.

W0/W3 partem da main em branches independentes. Não há autorização de branches empilhadas neste envelope. Nenhum draft PR significa merge, release ou implantação do ERP.

## Laboratório e dados

O laboratório deve usar artefato durável próprio, porta livre em loopback, URL via túnel SSH e identificação por hash/SHA. Se só houver o índice, ele será identificado como portal de planejamento. Não se promete upload/review persistente sem os serviços correspondentes.

Dados reais ficam em diretório privado, fora de Git e do diretório servido, com perfil específico, hashes de origem e cópia/restore verificáveis. O perfil v1alpha sintético permanece intacto. O processamento local não publica conteúdo; OpenAI/outro provider externo continua bloqueado.

## Política de recursos e prova

O [JSON candidato](resource-policy-candidate.json) documenta orçamento, não configura o produto. W3 deve comprovar `memory.max`, `memory.high`, `memory.swap.max`, `cpu.max`, processos abrangidos, pico, eventos de OOM e encerramento de subprocessos. Uso apenas de RSS do processo pai não é suficiente.

Um slot global do laboratório impede concorrência dos jobs pesados desse executor. Isso não limita processos iniciados por outros programas do host; o relatório deve declarar essa fronteira. A admissão verifica memória disponível e reserva; a contenção no kernel continua necessária porque disponibilidade pode mudar depois da verificação.

O ensaio terá execução sintética de pressão/timeout primeiro, depois amostras reais autorizadas. Não se provoca OOM do host: o ensaio de falha usa grupo pequeno com limite explícito. A medida deve distinguir memória do cgroup (inclui cache cobrado), RSS/PSS e tamanho dos pesos.

Referências: [cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html), [systemd resource control](https://www.freedesktop.org/software/systemd/man/latest/systemd.resource-control.html).

## Continuidade reproduzível

Consultar #121 e a Issue da frente, conferir main/origem e status da worktree, executar apenas dentro do escopo/dependências e anexar evidência ao PR. Para produto, resolver #104/#40–42 e registrar condições verificadas antes do código. Para o laboratório, conferir a unidade/artefato efetivamente criados na #124 antes de usar start/stop; worktree não é endereço de acesso.

Registro inicial: worktrees criadas, main canônica limpa e health do runtime legado conferidos; prova curta confirmou execução de unidade systemd de usuário com limites solicitados. A implementação e os resultados detalhados de W3/W6 terão registros próprios. **Outcome desta consolidação: CONTINUE**, para as frentes independentes do envelope.
