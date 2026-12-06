# Módulos da v48

O [V48-RC01](guided-start.md) atravessa estes módulos: M4 coordena propostas e perguntas; M1/M2/M3 fornecem contexto e observações; M7/M8/M9 validam efeitos; M10 apresenta próximas ações e M11 consulta a base. Os três momentos de entrada assistida não criam outro ERP nem eliminam rotinas da v47.


> **Aplicação candidata disponível na #131:** consulte a [cobertura implementada e seus limites](../../implementation/v48-application.md). Este documento permanece o desenho de referência; não representa aceite integral dos módulos.

**Desenho proposto revisto em 06/12/2026 sob a #131.** Preserva os identificadores M1–M11 e evolui #122/#121; as extensões econômicas abaixo não foram implementadas por esta revisão.


O [núcleo econômico e gerencial](economic-core.md) organiza o produto: operações, compromissos, caixa, resultado, patrimônio e trabalho a realizar. Módulo é uma fronteira de responsabilidade no monólito; não exige microserviço nem uma tela por entidade. Uma ficha pode reunir documentos, fatos, parcelas e extrato, com uma confirmação coordenada e donos claros para cada gravação. C0 fornece a fundação técnica.

```mermaid
flowchart TB
  M10["M10 Rotinas, tarefas e previsoes"] --> M7["M7 Operacoes, fatos e financeiro"]
  M1["M1 Pessoas e empresas"] --> M7
  M6["M6 Contratos e condicoes"] --> M7
  M5["M5 Ativos e evolucao"] <--> M7
  M8["M8 Extratos, saldos e conciliacao"] <--> M7
  M2["M2 Acervo unico"] --> M3["M3 IA documental"]
  M3 --> M4["M4 Propostas, evidencias e revisao"]
  M4 --> M7
  M9["M9 Classificacao, politicas e fechamento"] <--> M7
  M7 --> M11["M11 Caixa, resultado, patrimonio e BI"]
  M10 --> M11
  M2 --> M11
```

As setas mostram dependência de informação ou casos de uso, não autorização de escrita na tabela do outro módulo. M7 conserva os fatos; M5 governa eventos do ativo; M6 as condições contratuais; M8 a observação bancária; M9 as políticas e o fechamento; M10 a intenção e as tarefas; M11 as projeções. M2–M4 ajudam a produzir evidência e propostas. Todos compartilham [C0](core.md).

### M1 · Organização e contrapartes

Distinguir quem administra, quem participa e em qual empresa a operação ocorre.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Empresas administradas, estabelecimentos, pessoas físicas/jurídicas, papéis comerciais, identificadores, aliases e vigências. Resolver duplicatas por revisão, sem fundir homônimos automaticamente. |
| Entidades | Company, Party, Establishment, PartyRole, ExternalIdentifier; WorkspaceCompany e Membership em C0. Titular de conta, contraparte e beneficiário são papéis distintos. |
| Relacionamentos | Uma Company referencia uma Party jurídica; uma Party tem vários estabelecimentos e papéis. Um mesmo fornecedor pode participar de várias empresas no mesmo tenant; acesso depende da empresa da operação. |
| Comandos e eventos | Cadastrar/alterar contraparte; atribuir papel; publicar alias; associar estabelecimento. Evento: CounterpartyRegistered ou ReferenceVersionPublished. |
| Fluxo | Nome/CNPJ observado → busca por identificador e vigência → candidato ou conflito → decisão no cadastro. Um papel citado no PDF não altera o cadastro. |
| Telas | Empresas e contrapartes; seleção de escopo na navegação; ficha de identidade e histórico. |
| Papel da IA | Recebe candidatos permitidos e propõe papel/identidade. Não cria ou mescla cadastros. |
| Aceite mínimo | Mesmo nome com IDs diferentes permanece distinto; empresa não autorizada não aparece na busca. |

### M2 · Documentos e entrada

Manter uma única autoridade sobre o acervo e seus originais.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Enviar, receber, reconhecer repetição, preservar original, abrir/baixar versão, relacionar sucessores e derivados, gerar documentos por template e indexar texto autorizado. Canais adicionais evoluem por adapter. |
| Entidades | IntakeOccurrence, DocumentEnvelope, DocumentVersion, FileObject; GeneratedDocument como origem de geração, não segundo acervo. |
| Relacionamentos | Uma ocorrência concluída materializa o conjunto previsto; envelope possui versões, e versão referencia original e derivados. Documento pode apoiar vários objetos por vínculos tipados e evidenciados. |
| Comandos e eventos | ReceberDocumento, SolicitarNovaVersao, GerarDocumento, AutorizarCompartilhamentoDocumental. Eventos: DocumentMaterialized e DocumentVersionAdded. |
| Fluxo | Enviar ou Criar → verificar bytes/escopo → materializar → disponibilizar original → enfileirar processamento. Falha de armazenamento nunca aparece como recebimento concluído. |
| Telas | Entrada de documentos, acervo e visualizador com versões. A Caixa de entrada operacional combina pendências de revisão/negócio; não é um segundo acervo. |
| Papel da IA | Consome uma versão autorizada. Novo OCR ou extração é artefato, não novo original. |
| Aceite mínimo | Outro usuário autorizado recupera o mesmo SHA-256; repetição da requisição não cria novo efeito. |

### M3 · Processamento e IA documental

Transformar fonte autorizada em observações e propostas reproduzíveis.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Inspeção, texto nativo, avaliação de qualidade, OCR, extração textual/visual, classificação, construção de contexto, validação técnica e medição de recursos. Roteamento depende de finalidade, capacidade e política. |
| Entidades | ProcessingJob, ProcessingAttempt, ProviderInvocation, ProviderExecution, DocumentProbe, NativeTextAssessment, RecognitionArtifact, ExtractionResult, ClassificationResult, ValidationResult e RoutingDecision. |
| Relacionamentos | Job pertence à versão e ao perfil; tem tentativas. Tentativa registra chamadas físicas; cada chamada pode produzir execuções por capacidade. Resultados referenciam execução e EvidenceRef. |
| Comandos e eventos | SolicitarProcessamento, CancelarJob, ReprocessarComPerfil. Eventos: ProcessingCompleted, ProcessingPartial ou ProcessingFailed. |
| Fluxo | Fila → admissão de recursos → leitura → contexto mínimo → provider elegível → normalização/validação → observações e proposta contextual quando elegível. Ausência de contexto, falha ou abstenção informa o que falta e a próxima ação. |
| Telas | Estado resumido na ficha; processamento técnico, custo, cobertura e erro em detalhe secundário. Operador não precisa visitar uma página de jobs para completar a rotina. |
| Papel da IA | É o módulo executor. Adapter OpenAI/local retorna o mesmo contrato de domínio; não recebe comando financeiro. |
| Aceite mínimo | Página/campo omitido aparece como cobertura parcial; nenhuma saída do modelo grava obrigação ou permissão. |

### M4 · Revisão, evidências e vínculos

Converter propostas em conhecimento aceito para uma finalidade explícita.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Conferir campo e fonte, corrigir, resolver ambiguidade, aceitar/rejeitar/adiar, confirmar vínculo e comparar releituras. Preservar motivo, autor e versão do conhecimento. |
| Entidades | ReviewCase, ReviewDecision, AcceptedSnapshot, EntityLink e EvidenceRef. ContextPackage é entrada de execução transitória e versionada; não um cadastro universal. |
| Relacionamentos | Caso revisa versão/resultados; decisões são históricas. Snapshot aceito reúne campos para uma finalidade. EntityLink relaciona documento/snapshot a alvo permitido, com estado e evidência. |
| Comandos e eventos | ConferirCampo, ConfirmarVinculo, AceitarSnapshot, SolicitarComplemento. Evento: DocumentReviewAccepted; efeitos financeiros são validados por M7. Um caso de uso pode coordenar ambos em uma confirmação, explicitando as consequências. |
| Fluxo | Fonte e proposta com contexto/efeitos → decisão → snapshot/vínculos e comandos elegíveis dos donos. Se fonte/cadastro mudou, mostrar diferença e revalidar. Aceitar só a leitura continua sem efeitos financeiros. |
| Telas | Ficha assistida lado a lado: fonte, proposta, consequência, lacunas e próxima ação; histórico legível com acesso aos detalhes técnicos quando necessário. |
| Papel da IA | Propõe campos e candidatos; registra lacunas. Revisão pode funcionar integralmente de forma manual. |
| Aceite mínimo | Conferir documento não baixa obrigação; decisão anterior continua visível após nova interpretação. |

### M5 · Patrimônio e ativos

Administrar identidade, direitos, uso e evolução dos ativos, com posições sustentadas por eventos e fontes.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Inventário, características tipadas, localização, situação, direitos e vigências; aquisição, disponibilidade para uso, melhoria, transferência, apropriações aplicáveis, alienação e baixa. Exibir custos relacionados e posições por base/corte com cobertura. |
| Entidades | Asset, AssetIdentifier, AssetRelation, AssetStatusHistory, AssetRight, AssetEvent, AssetFactLink, AssetMeasurementPolicyVersion e AssetBookPosition. Os objetos de evolução patrimonial são propostos. |
| Relacionamentos | Ativo tem empresa administradora; direito/titularidade é relação própria com Party. Evento referencia os mesmos ManagerialFacts de M7 por AssetFactLink. Posição é projeção de abertura/eventos por base e política; não é outro livro de fatos. |
| Comandos e eventos | CadastrarAtivo, ConfirmarDireito, PublicarIdentificador, RegistrarEventoPatrimonial, Propor/ConfirmarApropriacao, ReverterEvento. Eventos: AssetReferenceChanged e AssetEventConfirmed. Confirmação financeira usa M7 e política publicada. |
| Fluxo | Cadastro/evidência → proposta de natureza e tratamento → confirmar operação/evento → acompanhar posição e apropriações → corrigir por sucessão/reversão. Vínculo de conta a imóvel não determina capitalização. |
| Telas | Ficha do ativo: documentos, direitos, tarefas, contratos, custos, eventos e evolução, com fontes e lacunas. Cadastro sem saldo conhecido continua utilizável. |
| Papel da IA | Sugere identidade, atributos, vínculo e tratamento com evidência; não comprova titularidade, define vida útil ou publica valor patrimonial. |
| Aceite mínimo | Identificador resolve pela vigência; propriedade desconhecida permanece desconhecida; posição reconcilia abertura/eventos/baixas, e leitura de PDF não cria patrimônio automaticamente. |

### M6 · Contratos e recorrências

Preservar condições aceitas, direitos e deveres, ligando-os à rotina, aos ativos e aos compromissos.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Partes e papéis, versões/aditivos, vigência, ativos, condições de cobrança, reajustes e recorrências. Condições específicas de financiamento explicitam principal e encargos. |
| Entidades | Contract, ContractVersion, ContractParty, ContractAsset, BillingSchedule e LoanAgreement como especialização tipada proposta. M7 é dono do cronograma financeiro materializado e dos efeitos, não M6. |
| Relacionamentos | Contrato tem versões/participantes; versão ancora cláusulas e programação. LoanAgreement referencia condições aceitas; LoanScheduleComponent de M7 referencia versão e ocorrência. Programação origina obrigações identificadas por período/ocorrência. |
| Comandos e eventos | RegistrarContrato, AceitarAditivo, AtivarProgramacao, ProporOcorrenciasDoPeriodo. Eventos: ContractVersionAccepted e ScheduledChargeProposed. M7 valida geração de obrigação/fato. |
| Fluxo | Registrar manualmente ou ler fonte → revisar cláusulas e contexto → aceitar condições → programar agenda/propostas → confirmar efeitos no módulo dono. Uma mesma ficha apresenta essas consequências. |
| Telas | Contratos, condições, aditivos, agenda, ativos e compromissos; financiamento mostra cronograma e composição, sem exigir tela técnica separada. |
| Papel da IA | Extrai cláusulas, datas e parâmetros com evidência; não ativa recorrência ou reajuste automaticamente. |
| Aceite mínimo | Repetir período não duplica obrigação; aditivo não altera parcela/relatório fechado; cronograma estimado não é despesa nem liquidação. |

### M7 · Operações econômicas, financeiro e obrigações

Manter a autoridade dos efeitos econômicos confirmados e conectar competência, compromissos, liquidações e suas origens.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Decompor operação em itens tipados, reconhecer/apropriar efeitos, manter contas a pagar/receber, parcelas, ajustes, rateios, pagamentos/recebimentos/compensações e reversões. Separar consumo, aquisição de ativo, principal de dívida e encargos. Fontes manuais, estruturadas, documentais e integrações são igualmente rastreáveis. |
| Entidades | EconomicOperation, EconomicItem, ManagerialFact, RecognitionPlan/RecognitionOccurrence, ObligationComposition, Obligation, Charge, Settlement, SettlementAllocation e AllocationSplit; LoanScheduleComponent para a composição financeira de condições aceitas em M6. Charge permanece a parcela canônica. |
| Relacionamentos | Operação 1:N itens; item 1:N fatos de tipos/períodos distintos. Item↔obrigação N:N por composição monetária. Obrigação 1:N parcelas. Liquidação↔parcela/fato elegível N:N por alocações com alvo exclusivo; principal extinto, acréscimos, descontos, retenções e caixa aplicado separados. Limites valem por base, e retenção exige posição/destino. Fatos não são duplicados por aparecerem em caixa, resultado ou patrimônio. |
| Comandos e eventos | ConfirmarOperacaoESeusEfeitos, ReconhecerObrigacao, ConfirmarFato, ExecutarApropriacao, ConfirmarLiquidacaoEAlocacoes, AjustarParcela, ReverterAlocacao/Efeito. Eventos: EconomicOperationConfirmed, ObligationRecognized e SettlementAllocated. Novos contratos de comando são propostos. |
| Fluxo | Fonte/contexto → proposta com efeitos e lacunas → uma confirmação coordenada → fatos/compromissos correspondentes → realização/alocação → consulta por corte. Caminho usual da realização parte do extrato; tarifa direta e compensação não exigem obrigação artificial. |
| Telas | Ficha da operação acessível pela Home, caixa, parcela, documento ou extrato; parcelas e saldos com composição, contexto e retorno à fonte. Operador não precisa navegar por todos os agregados. |
| Papel da IA | Propõe componentes, classificação, contexto e correspondências. Aritmética, políticas, idempotência, limites, concorrência e efeitos pertencem ao domínio. |
| Aceite mínimo | Operação não é sempre despesa; empréstimo separa principal/encargos; alocação não excede disponibilidade; apropriação/repetição não duplica fato; parcial/reversão preserva história e período fechado. |

### M8 · Bancos, importação e conciliação

Tornar o extrato a entrada principal da realização de caixa, conservando o que o banco informou e evidenciando o que falta.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Contas/titulares, arquivos CSV/OFX e demais formatos aprovados, fonte bruta, normalização, deduplicação, preview, observações de saldo, cobertura por conta/período, candidatos, diferenças, pagamentos parciais/agrupados, adiantamentos, tarifas, estornos e transferências. Conectores automáticos são evolução condicionada a capacidade e autorização comprovadas. |
| Entidades | BankAccount, ImportBatch/ImportRow existentes no desenho; StatementImport/RawStatementLine como evolução a reconciliar com esses nomes, sem criar dois lotes canônicos, BankMovement, BalanceObservation, StatementCoverage, ReconciliationMatch, ReconciliationItem e TransferPair. BankConnection/SyncRun/BankConsent somente quando o conector correspondente existir. |
| Relacionamentos | Importação tem linhas; linha referencia movimento novo ou existente. Conta tem movimentos, saldos e cobertura próprios. ReconciliationItem liga movimento a Settlement ou ManagerialFact elegível pelo montante de caixa conciliável, sem confundi-lo com principal bruto. Titular da conta e empresa beneficiária do item não se confundem. |
| Comandos e eventos | PrepararImportacao, ConfirmarLote, RevalidarCobertura, Propor/ConfirmarConciliacao, ConfirmarTransferencia e ReverterConciliacao. Eventos: BankMovementImported e ReconciliationConfirmed. Sincronização não autoriza efeitos financeiros por si. |
| Fluxo | Importar/sincronizar → conferir conta/período/totais/saldos → preservar movimentos → apresentar proposta e exceções → confirmar efeitos e correspondência → mostrar pendências/cobertura. Banco chega antes ou depois do documento; ambas as ordens convergem. Importar movimento/saldo não exige criar operação/item nem descobrir antes sua natureza econômica. |
| Telas | Bancos mostra conta, último período recebido, cobertura, saldo e pendências; ficha combina movimento, parcelas/fatos candidatos, diferenças e comprovantes. Detalhe técnico do conector é secundário. |
| Papel da IA | Apoia identidade, categoria e hipótese de match; IDs/regras exatas têm precedência. Modelo não fabrica linha, saldo, intervalo completo ou distribuição individual de um grupo. |
| Aceite mínimo | Duplicata não cria movimento; importação interrompida não aparece completa; filtro gerencial não muda saldo bancário; transferência não gera receita/despesa artificial; montantes N:N conservam origem/alvo e diferenças têm tratamento explícito. |

O alvo ManagerialFact em alocação/conciliação é parte do desenho ampliado; na candidata, alocação liga settlement→charge e match liga movimento→settlement.

[Integração bancária detalhada, limites atuais e etapas](banking-integration.md). Importar arquivo e ter um conector ativo são capacidades diferentes; o planejamento não apresenta sincronização automática como entregue.

### M9 · Classificação, contabilidade e fechamento

Preservar o significado econômico e as referências da v47, com classificação, políticas e fechamento reproduzíveis.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Reconciliar Indexador/planilhas, hierarquia gerencial, centros, plano contábil importado, mapeamentos condicionais e vigências; políticas de reconhecimento, revisão de exceções, fechamento, reabertura e entrega. |
| Entidades | ManagerialCategory, CostCenter, AccountingPlanVersion, AccountingAccount, AccountingMapping, políticas de reconhecimento versionadas, PeriodClose, CloseException e AccountingDeliveryPackage. M5 é dono dos parâmetros patrimoniais; M7 executa efeitos sob versões publicadas. |
| Relacionamentos | Categoria operacional, apresentação gerencial e conta contábil são distintas. Mapping liga natureza/dimensões/condições a conta(s) de plano/versionamento definido. Fechamento fixa população, políticas, mapas, exceções e relatórios; pacote referencia versão e manifesto. |
| Comandos e eventos | Importar/RevisarPlano, PublicarMapeamento/Politica, AprovarExcecao, FecharPeriodo, ReabrirPeriodo, GerarPacoteContabil. Eventos: MappingPublished e PeriodClosed. Publicar não equivale a enviar. |
| Fluxo | Referências existentes → correspondência revisada → fatos aceitos → checklist de cobertura e exceções → fechamento → pacote reproduzível. Divergência aparece como pendência com responsável. |
| Telas | Classificações com hierarquia/origem, plano/mapeamentos, pendências de fechamento e entrega à contabilidade. Sem exigir do operador recadastrar o que a v47 já fornecia. |
| Papel da IA | Sugere categoria/conta e explica lacuna; não publica plano/política, fecha período ou envia pacote. |
| Aceite mínimo | Referências v47 preservadas e rastreadas; código histórico não vira conta vigente automaticamente; nova regra não muda relatório fechado; reabertura tem motivo, permissão e nova versão. |

Plano e mapeamento isolados não constituem escrituração completa. Balanço patrimonial exige base contábil íntegra, saldos de abertura, ajustes e fechamento, ou integração explícita que forneça essa base. A visão patrimonial gerencial declara sua cobertura. O candidato atual não deve ser apresentado como um livro contábil completo.

### M10 · Planejamento, agenda e atividades

Ajudar a cumprir obrigações e rotinas do negócio, com responsável, prazo, próxima ação e distinção entre intenção e realização.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Agenda, tarefas, prioridades, responsáveis, prazos, recorrências admitidas, alertas, previsões, cenários e comparação previsto/realizado. Rotina existe mesmo sem documento ou valor. |
| Entidades | Activity, Task, TaskCompletionEvidence, ForecastEntry e ScenarioVersion; relações de contexto tipadas para operação, parcela, documento, ativo, contrato e conciliação admitidos. |
| Relacionamentos | Task tem escopo, responsável, prazo e 0:N contextos com finalidade/vigência. Previsão pertence a cenário/empresa/período e pode referenciar item/contrato/ativo. Conversão/vínculo com realizado conserva origem e versão. |
| Comandos e eventos | PlanejarAtividade, AtribuirResponsavel, RegistrarConclusaoComEvidencia, PublicarCenario, Converter/VincularPrevisaoAoRealizado. Eventos: TaskCompleted, ForecastPublished e ForecastConverted. |
| Fluxo | Rotina ou pendência → próxima ação/responsável/prazo → execução no contexto adequado → confirmação pelo módulo dono → comparar com previsto. Concluir tarefa não liquida dívida por efeito oculto. |
| Telas | Home de pendências, calendário, atividades, planejamento e projeção de caixa; cada cartão abre diretamente a ação útil. |
| Papel da IA | Sugere prazo/tarefa/previsão com fonte, premissa e confiança; não assume ocorrência nem cria realizado. |
| Aceite mínimo | Tarefa sem PDF funciona; previsão não altera saldo; conversão repetida não duplica obrigação/fato; cenário anterior permanece comparável. |

### M11 · Consultas, relatórios, RAG e BI

Transformar fatos e fontes em apoio à decisão, com totais reconstruíveis e limites de cobertura visíveis.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Quatro visões do fluxo da v47, caixa observado/projetado, resultado por competência conforme cobertura, carteira, posição/evolução patrimonial, indicadores e pesquisa com drill-through. Entradas/saídas separadas, saldo ao fundo, slider e período explícito preservados. |
| Entidades | ReadModel, ReportRun, ReportSnapshot, contrato/versionamento de métrica e referências de busca. São projeções e execuções; não duplicam cadastros/fatos autoritativos. |
| Relacionamentos | Relatório identifica população, base temporal, corte, moeda, filtros, políticas, mapas, atualização e cobertura. Linhagem liga total → item/fato → alocação/evento → decisão/fonte. Busca respeita o mesmo escopo de acesso. |
| Comandos e eventos | ExecutarRelatorio, FixarSnapshot, ExportarRelatorio e ConsultarFontesPermitidas. Consultas não confirmam pagamento nem publicam política. |
| Fluxo | Dados aceitos e previsões identificadas → consulta por escopo/período → total/indicador com cobertura → composição → evidência. Projeções podem ser reconstruídas pelos mesmos fatos e versões. |
| Telas | Planilha, lançamentos, previsto × realizado e resumo; painéis gerenciais, ficha patrimonial e pesquisa contextual. Não substituir as rotinas v47 por cartões sem detalhamento. |
| Papel da IA | RAG recupera fontes/regras autorizadas e vigentes; IA explica o resultado e limitações. BI calcula métricas sobre dados estruturados, sem somar livremente trechos de PDFs ou respostas do modelo. |
| Aceite mínimo | Mesmo corte/versões reproduz total; filtros incidem no mesmo item; desconhecido não vira zero; saldo bancário independe de categoria; referência inacessível não vaza conteúdo; DRE/balanço só recebem esses nomes quando a base os sustenta. |

[Contratos de análise, IA, RAG e BI](analytics-rag.md) · [Continuidade da v47](v47-continuity.md).

[Cardinalidades e integridade](entities.md) · [Fluxos de trabalho](flows.md) · [Operação assistida](assisted-operation.md) · [Núcleo econômico](economic-core.md).

O aceite funcional usa rotinas reais autorizadas e a matriz de continuidade v47, sem publicar valores/documentos privados. Casos sintéticos apoiam testes técnicos; não substituem a demonstração da utilidade ao operador.

O objeto de execução ContextPackage pode ser transitório; a proposta conserva referências, digests e versões das fontes, regras e contexto usados, sujeitos a acesso e retenção. Reproduzir uma explicação não depende de memória volátil nem autoriza guardar conteúdo privado sem política.
