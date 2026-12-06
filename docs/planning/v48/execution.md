# Execução da v48: restaurar continuidade e entregar gestão integrada

**Direção vigente desta revisão · 06/12/2026 · candidata #131 / PR #132.** O pedido atual cobre planejamento e index. As fatias abaixo são sequência proposta de implementação; não são funcionalidades entregues por esta edição documental. Não reiniciar o produto nem substituir a v47 por uma interface reduzida.

## Primeiro recorte integrado: V48-RC01

A prioridade de produto é demonstrar [Recebidos → O que entendemos → Trabalho sugerido](guided-start.md), usando uma pequena amostra real autorizada e rotinas completas. Esse recorte atravessa R1/R2/R3: preservar originais, usar leitura existente, conferir conta e cobertura, resolver candidatos, apresentar proposta e confirmar um efeito compreensível. Pode começar com um caso elegível; não exige concluir todos os módulos ou montar um cadastro exaustivo antes da primeira devolutiva.

O preparo R0 seleciona a amostra e reserva ocorrências posteriores da mesma rotina para avaliar reutilização. Primeiro devolver organização/propostas parciais; perguntar somente o contexto que bloqueia a decisão. Depois comprovar uma correção com abrangência escolhida e sua utilidade em ocorrência nova. A proposta permanece registro versionado, com dependências e resultado, não texto descartado após um job.

O protótipo é uma fatia funcional integrada à candidata e às rotinas da v47; três momentos de interação não significam eliminar menus, planilha, calendário, classificação, ativos ou bancos. O aceite combina o [protocolo RC01](guided-start.md) e a [matriz de continuidade](v47-continuity.md). Uma demonstração com valores inventados não substitui o aceite real. Não há execução de importação ou implementação deste recorte nesta revisão documental.

## Sequência com resultados verificáveis

| Fatia | Trabalho e dependência | Aceite observável | Rastreabilidade existente |
|---|---|---|---|
| R0 · contrato de continuidade | Conferir funções v47, extratos e planilhas de referência; preparar casos privados e inventário das lacunas | Matriz identifica preservado, parcial, ausente e pendente; cada caso tem fonte e resultado esperado | #131; [matriz v47](v47-continuity.md) |
| R1 · estrutura e jornada | Recuperar Indexador, plano do contador, aliases, contexto de entrada, navegação e tarefas; firmar contrato mínimo de operação/item e efeitos | Usuário parte de documento, contrato, lançamento manual ou banco; não recadastra contexto; categoria não é conta contábil | #131 + #125/#128 |
| R2 · extrato confiável | Preview de importação, conta, identificadores, saldo inicial/final, continuidade, sobreposição e correções | Importar novamente não duplica; uma linha legítima repetida não desaparece; lacuna de cobertura visível; saldo confere ou tem divergência explícita | #127; [bancos](banking-integration.md) |
| R3 · conciliação e proposta assistida | Resolver referências e sugerir relações com contexto ERP; alocação N:N, parcial, tarifas, juros, descontos e transferência; não depende de VLM | Uma ficha mostra candidato e efeito; confirmar resolve o trabalho e atualiza saldos; ambiguidade permanece pendente; estorno e concorrência não duplicam efeito | #125/#126/#127 |
| R4 · reconhecimento e patrimônio | Competência, apropriações, bens, melhorias, financiamentos e eventos; saldos de abertura e políticas aprovadas | Compra de ativo e principal de financiamento não viram despesa por serem pagamentos; histórico de posição fecha com eventos e fontes | #127/#128; [núcleo](economic-core.md) |
| R5 · gestão e conhecimento | Consultas únicas para caixa, resultado, posições, tarefas, projeções e perguntas; busca documental com permissão | Mesmo filtro e corte dão mesmo número no painel e no chat; resultado parcial tem cobertura; cada valor abre registros e fontes | #128; [RAG/BI](analytics-rag.md) |
| R6 · conexão bancária e automação graduais | Depois do contrato de importação: descobrir cobertura dos bancos usados, adapter somente leitura, sync, autorização, custos e estabilidade | Conectar não significa estar atualizado; interrupção e revogação não apagam histórico; arquivo continua disponível; teste real por conta e período | #127, fatia específica antes do código |

R1 e R2 podem avançar em paralelo após contratos mínimos; sugestões R3 precisam de referências suficientes e extratos conferidos para o efeito proposto. Referências ausentes podem ser propostas na própria ficha, sem exigir configuração integral antecipada. IA documental melhora essa cadeia, sem impedir entrada manual ou bancária. R4/R5 evoluem em recortes úteis; não exigem implementar escrituração completa para oferecer caixa e pendências. Cada fatia mantém navegação e relatórios existentes; nova arquitetura só substitui trecho após equivalência demonstrada.

## Casos que impedem aceite prematuro

- Fatura real → proposta preenchida com empresa/contraparte/ativo quando comprovados → obrigação existente ou nova sem duplicação → pagamento localizado no banco → liquidação parcial ou integral → consulta rastreável.
- Extrato real → conta e intervalo → conferência de saldo → movimento ainda sem documento → tarefa responsável ou registro econômico → classificação/ligação posterior, sem duplicar caixa.
- Transferência entre contas próprias → duas pernas → movimento em cada conta e exclusão do resultado, com tratamento explícito quando a outra perna não chegou.
- Aquisição de bem → itens e financiamento quando houver → posição do ativo e dívida → pagamentos separados do reconhecimento e da depreciação.
- Revisão ou estorno após fechamento → bloqueio/fluxo autorizado de ajuste, mantendo a versão que foi entregue à contabilidade.

Os casos operacionais usam o acervo real autorizado e gabarito conferido. Testes técnicos podem usar fixtures sem substituí-los. Documento sem exemplo elegível significa lacuna de cobertura; não fabricar um caso de sucesso. Registrar tempo/trocas de tela, campos redigitados, sugestões corretas/abstenções, saldos antes/depois e reabertura em outra sessão. O aceite envolve facilidade operacional e integridade, não quantidade de páginas novas.

## Diretórios e versão em execução

| Raiz no docflow-host | Papel e limite |
|---|---|
| `/srv/apps/docflow-sites/dist` | v47 estável publicada, preservada |
| `/srv/apps/erp-docflow` | main canônica; distinta da candidata e de shared-dev |
| `/home/ops/Documents/Codex/erp-docflow-dev` | clone de desenvolvimento e Git comum às worktrees |
| `/home/ops/Documents/Codex/erp-docflow-worktrees/v48-design` | desenho inicial #122 |
| `/home/ops/Documents/Codex/erp-docflow-worktrees/v48-resource-lab` | ensaios #123 |
| `/home/ops/Documents/Codex/erp-docflow-worktrees/v48-app` | código e esta revisão na branch `feature/issue-131-v48-app` |
| `/home/ops/Documents/Codex/v48-app-private/releases/<SHA>` | release imutável que executa a candidata; commit novo não a substitui automaticamente |
| `/home/ops/Documents/Codex/v48-app-private` | banco, objetos, processamento, backups e ambiente privados; fora do Git |
| `/home/ops/Documents/Codex/v48-private` | corpus e modelos dos ensaios; portal documental separado |
| `/home/ops/Documents/Codex/2026-12-02/https-chatgpt-com-share-6b107c47-1a84/outputs/fase-0-v48/index.html` | índice original do planejamento, gerado dos capítulos e anexos |

Os diretórios Linux não estão sincronizados automaticamente com o Windows. A cópia portátil do índice deve carregar os mesmos capítulos e referências com hash conferido. Código, dados, planejamento e aplicação têm identidades distintas. O registro de publicação do dossiê deve informar seu próprio hash e a release da aplicação observada.

Baseline desta revisão: candidata servida `019d4069d47156df68debc2f6c6b0179fe05b975`, main `1739ffbc4da7f3dbf9e55b5c66eabc091a4c0fef`. O endereço fixo da candidata usa login normal na tailnet; o índice não muda autenticação, ACL ou serviços do ERP. A revisão mantém providers externos desabilitados e não opera shared-dev.

## Como continuar a implementação

Pedido reutilizável: “Na worktree v48-app e na #131, execute a fatia R<n> do planejamento revisado. Preserve v47/shared-dev e as funções da matriz de continuidade. Antes de editar, confira branch, contratos e dependências. Implemente a jornada inteira da fatia, valide com os casos reais autorizados e testes de integridade, registre lacunas e prepare release identificada para avaliação. Não considere planejamento, CI ou merge como prova de publicação.”

A fatia concreta detalha migração reversível/backup, idempotência, permissões, contratos afetados e critérios. Reutilizar as Issues existentes; criar outra apenas para escopo realmente novo e definido. Revisão/merge humanos continuam distintos da autorização de trabalho na candidata.

## Histórico do envelope de 05/12/2026

O registro abaixo explica a abertura original das frentes. Sua descrição de laboratório por túnel e ausência de aplicação é histórica; o estado posterior da #131 e a sequência acima prevalecem nesta candidata.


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
