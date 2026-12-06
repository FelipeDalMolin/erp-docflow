# Funções rastreáveis aos módulos e fluxos

**Desenho revisado em 06/12/2026, #131.** Os identificadores V48-01–24 e F01–F06 foram preservados. A [cobertura implementada e seus limites](../../implementation/v48-application.md) descreve o candidato; as metas abaixo não significam aceite integral dos módulos. A revisão coloca [operações e itens econômicos](economic-core.md), obrigações, tarefas e gestão no centro, com documentos e extratos como entradas e evidências.

## Requisito central V48-RC01 e rastreabilidade

[Início assistido](guided-start.md) é uma capacidade transversal às funções existentes, não um módulo isolado nem a exclusão das outras jornadas.

| Dimensão do requisito | Funções que a sustentam | Resultado verificável |
|---|---|---|
| RC01.1 · Receber exemplos sem pré-classificação | 01, 03, 05, 13 | Originais e contexto de acesso preservados; arquivos estruturados e visuais tratados por capacidade; cobertura da amostra explícita |
| RC01.2 · Devolver entendimento revisável | 02, 06, 07, 08, 09, 17 | Participantes/papéis, contas, contratos, classificações e alcance identificados como informado, observado ou confirmado |
| RC01.3 · Entregar trabalho por operação | 06, 07, 11, 14, 15, 19 | Proposta com fontes, destino existente/novo, perguntas e efeito; diferença ainda inexplicada não vira ajuste automático |
| RC01.4 · Fazer perguntas progressivas | 06, 19, 23 | Uma questão comum expõe casos afetados; resposta é aplicada somente no escopo conferido; não interrompe casos independentes |
| RC01.5 · Reaproveitar decisões com condições | 06, 07, 09, 17, 23 | Exemplo/regra tem escopo, versão, vigência e revogação; alteração do contexto suspende reutilização; sem efeito financeiro silencioso |
| RC01.6 · Demonstrar utilidade e correção | 19, 20, 23, 24 | Tempo até primeira proposta útil, revisão/redigitação, qualidade independente e casos posteriores; sucesso de OCR e taxa de aceite isolados não encerram o requisito |

Os códigos RC01.1–6 agrupam capacidades; RC01-A–J em [início assistido](guided-start.md) identificam suas provas de aceite. Correspondência: RC01.1 → A; RC01.2 → B/I; RC01.3 → C/G; RC01.4 → D; RC01.5 → F/I; RC01.6 → E/H/J.

## Catálogo funcional preservado e aprofundado

| ID | Funcionalidade e módulo | Entidade central | Fluxo e resultado esperado |
|---|---|---|---|
| V48-01 | Selecionar empresa e aplicar acesso — C0/M1 | Membership / Company | Todas as jornadas revalidam escopo no servidor, inclusive busca, RAG, consulta e retorno de navegação |
| V48-02 | Cadastrar contraparte e papel — M1 | Party / PartyRole | F01/F03/F04: resolver nome/identificador em referências reais; propor cadastro mínimo na ficha sem fusão automática |
| V48-03 | Enviar e recuperar original — M2 | IntakeOccurrence / DocumentVersion | F01: preservar bytes/hash, origem e contexto; repetição não duplica operação ou dívida |
| V48-04 | Gerar documento a partir de dados aceitos — M2 | GeneratedDocument / DocumentEnvelope | F01/F04: Criar converge no acervo, com template e origem; gerar demonstrativo não prova pagamento nem envio |
| V48-05 | Processar por capacidade e orçamento — M3 | ProcessingJob / ProviderExecution | F01: parser/texto/OCR/VLM elegível, cobertura e métricas; o operador escolhe a finalidade, não o modelo na rotina |
| V48-06 | Conferir campos e vínculos — M4 | ReviewDecision / AcceptedSnapshot | F01: ficha preenchida, fontes, conflitos e efeitos; confirmação pode coordenar comandos de domínio explicitados |
| V48-07 | Explicar uma relação — M4 | EntityLink / EvidenceRef | F01/F06: fonte, regra, candidatos, vigência e histórico; vínculo não é baixa ou classificação aceita |
| V48-08 | Manter ficha de ativo — M5 | Asset / AssetIdentifier | F01/F03: contexto de documentos, contratos, tarefas e eventos; evolução de valor depende de eventos/regras patrimoniais validados |
| V48-09 | Registrar contrato/aditivo — M6 | ContractVersion | F03: partes, condições, versão aceita e impacto sobre agenda/ocorrências; preservar histórico |
| V48-10 | Programar recorrência — M6 | BillingSchedule | F03: proposta por período/regra, revisão e geração única; aditivo não reescreve ocorrência realizada |
| V48-11 | Reconhecer obrigação e parcelas — M7 | Obligation / Charge; contexto proposto EconomicOperation / EconomicItem | F01/F04: composição, natureza, origem e vencimento; reconhecimento econômico tem regra temporal própria |
| V48-12 | Ratear valor — M7 | AllocationSplit | F04/F05: soma exata, dimensões e residual explícitos; não repetir total do movimento em cada categoria |
| V48-13 | Importar extrato com preview — M8 | ImportBatch / BankMovement | F02: conta, origem bruta, IDs, duplicatas, exceções, saldos e cobertura; confirmação idempotente do lote válido |
| V48-14 | Confirmar parcial ou agrupamento — M7 | SettlementAllocation | F02/F05: fontes/destinos N:N, saldo por corte e concorrência; não inventar rateio par a par |
| V48-15 | Conciliar e transferir — M8 | ReconciliationMatch / TransferPair | F02/F05: correspondências tipadas, diferenças e duas pernas; transferência não infla receita/despesa |
| V48-16 | Reverter ou corrigir — M7/M8 | Settlement do tipo REVERSAL / versão de match | F05/F06: preservar histórico, recalcular disponibilidade e indicar impacto; cancelar destinação não apaga extrato |
| V48-17 | Publicar classificação e mapa — M9 | AccountingMapping | F04/F06: categorias/Indexador, mapa de relatório e plano de contas importado têm versões/autoridades distintas; preservar referências v47 |
| V48-18 | Planejar e converter previsão — M10 | ForecastEntry | F03/F04: previsto separado de compromisso e realizado, fonte/cobertura e conversão única; recorrência histórica permanece revisável |
| V48-19 | Acompanhar tarefa e pendência — M10 | Activity / Task | F01–F06: responsável, prazo, contexto e próxima ação; atividade pode existir sem documento/valor e sua conclusão não baixa obrigação |
| V48-20 | Consultar caixa e competência — M11 | ReportRun; ManagerialFact no desenho | F01–F06: mesma consulta para painel/planilha/chat, com grão, fórmula, corte, cobertura e fonte; relatórios atuais não são DRE completa |
| V48-21 | Fechar e reabrir período — M9 | PeriodClose | F06: checklist econômico/bancário, exceções e snapshot versionado; reabertura não apaga o emitido |
| V48-22 | Gerar pacote contábil — M9 | AccountingDeliveryPackage | F06: manifesto/hashes, critérios e versão de fechamento; transmissão e validação contábil são ações separadas |
| V48-23 | Reprocessar com comparação — M3/M4 | ProcessingAttempt / ReviewCase | F06: nova interpretação e diferenças, sem reescrever aceites ou efeitos existentes |
| V48-24 | Operar fila, falhas e recursos — C0/M3 | Job / ResourcePolicy | F01/F06: admissão, recuperação e budgets; diagnóstico técnico separado da próxima ação do operador |

## Resultados que atravessam várias funções

| Resultado de negócio | Funções articuladas | Aceite observável |
|---|---|---|
| Cuidar da rotina e dos prazos | 01, 09, 10, 18, 19 | Home/calendário/atividades usam os mesmos registros, responsável e próxima ação; previsão, tarefa e obrigação não se confundem |
| Conferir uma cobrança sem redigitar tudo | 02–07, 09, 11, 19 | Proposta preenchida por leitura e contexto, evidências e efeitos; caso simples termina na ficha e volta ao recorte de origem |
| Começar pelo extrato e identificar destinação | 11–16, 19, 20 | Lote validado, cobertura explícita, candidatos e diferenças; parcial/agrupado/transferência/tarifa com efeito adequado |
| Evitar repetição por arquivo ou pagamento | 03, 07, 11, 13–16, 23 | Mesmo arquivo/comando não duplica; evidência posterior se vincula à operação; reprocessamento não altera aceito |
| Entender disponibilidade e resultado | 12, 17, 18, 20, 21 | Caixa, compromissos, previsão e reconhecimento separados; mapa/versão/cobertura explicam o número |
| Acompanhar ativos e contratos | 07–12, 17, 19, 20 | Ficha mostra origens, ocorrências, tarefas e efeitos; prontidão patrimonial depende de abertura/eventos/regras, não apenas cadastro |
| Consultar com assistência de IA | 01, 05–07, 19, 20, 23, 24 | IA propõe, RAG recupera contexto permitido e BI calcula; resposta abre a mesma consulta e fonte da tela |

## Continuidade obrigatória da v47

A revisão conserva as quatro visões do Fluxo, Entradas/Saídas independentes, saldo ao fundo e slider, fontes e somas coerentes. Mantém calendário e período livre; classificação de itens sem repetir movimentos; `nextAction`; Enviar/Criar contextuais; retorno com empresa, conta, período, filtros e seleção; previsões revisáveis; plano de contas importado/versionado e referências do Indexador. Ausência de saldo é desconhecida, nunca zero.

A [operação assistida](assisted-operation.md) mapeia essas rotinas às fontes v47 e explicita o teste pela rotina real. Recuperar layout ou cadastrar um campo `account_code` não equivale a recuperar o plano de contas, a jornada ou o relatório. Importar CSV/OFX não equivale a ter integração bancária contínua. [Integração bancária](banking-integration.md) define as entregas necessárias.

## Limites e ordem de evolução

As 24 funções descrevem compromissos funcionais, não 24 telas nem uma promessa de implementá-las integralmente em um lote. O candidato tem persistência e caminhos úteis, mas ainda faltam partes de resolução contextual, proposta preenchida, classificação/plano versionado, cobertura contínua, resultado por itens e RAG. O desenho amplia essas funções de modo rastreável, sem apagar os requisitos anteriores.

Priorizar a jornada completa do trabalho: primeiro rotina/pendência e proposta com contexto; em paralelo, extrato validado, destinação e cobertura; depois reconhecimento econômico e consultas consistentes; evolução patrimonial e indicadores conforme a base permita. IA documental e RAG entram nas etapas onde reduzem esforço com prova de qualidade. Cada fatia precisa demonstrar antes/depois nos casos reais privados, sem alterar a v47 ou shared-dev para obter a evidência.

[Fichas dos módulos](modules.md) · [Fluxos](flows.md) · [Núcleo econômico](economic-core.md) · [BI e RAG](analytics-rag.md) · [Plano de execução](execution.md).
