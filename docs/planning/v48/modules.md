# Módulos da v48

> **Aplicação candidata disponível na #131:** consulte a [cobertura implementada e seus limites](../../implementation/v48-application.md). Este documento permanece o desenho de referência; não representa aceite integral dos módulos.

**Proposta v48 · #122 / envelope #121 · não implementada.**


Módulo é uma fronteira de responsabilidade dentro do monólito; não significa microserviço ou servidor separado. As telas podem combinar leituras de vários módulos, mantendo um dono claro para cada gravação.

```mermaid
flowchart LR
  M1["M1 Organizacao e contrapartes"] --> M2["M2 Documentos"]
  M2 --> M3["M3 Processamento e IA"]
  M3 --> M4["M4 Revisao e vinculos"]
  M5["M5 Patrimonio"] --> M4
  M6["M6 Contratos"] --> M4
  M1 --> M4
  M4 --> M7["M7 Financeiro"]
  M8["M8 Bancos e conciliacao"] <--> M7
  M6 --> M7
  M10["M10 Planejamento e atividades"] --> M7
  M7 --> M9["M9 Classificacao e fechamento"]
  M7 --> M11["M11 Consultas e relatorios"]
  M9 --> M11
  M10 --> M11
```

As setas mostram dependência de informação ou fluxo, não autorização de escrita na tabela do outro módulo. Todos compartilham C0.

### M1 · Organização e contrapartes

Distinguir quem administra, quem participa e em qual empresa a operação ocorre.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Empresas administradas, estabelecimentos, pessoas físicas/jurídicas, papéis comerciais, identificadores, aliases e vigências. Resolver duplicatas por revisão, sem fundir homônimos automaticamente. |
| Entidades | Company, Party, Establishment, PartyRole, ExternalIdentifier; WorkspaceCompany e Membership no núcleo. |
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
| Telas | Inbox, acervo, ficha documental e visualizador com páginas e histórico. |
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
| Fluxo | Fila → admissão de recursos → leitura → contexto mínimo → provider elegível → normalização/validação → proposta. Falha ou abstenção encaminha à revisão. |
| Telas | Estado resumido no documento; detalhe técnico de jobs, tempos, custo e erros para operador autorizado. |
| Papel da IA | É o módulo executor. Adapter OpenAI/local retorna o mesmo contrato de domínio; não recebe comando financeiro. |
| Aceite mínimo | Página/campo omitido aparece como cobertura parcial; nenhuma saída do modelo grava obrigação ou permissão. |

### M4 · Revisão, evidências e vínculos

Converter propostas em conhecimento aceito para uma finalidade explícita.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Conferir campo e fonte, corrigir, resolver ambiguidade, aceitar/rejeitar/adiar, confirmar vínculo e comparar releituras. Preservar motivo, autor e versão do conhecimento. |
| Entidades | ReviewCase, ReviewDecision, AcceptedSnapshot, EntityLink e EvidenceRef. ContextPackage é entrada transitória versionada; não um cadastro universal. |
| Relacionamentos | Caso revisa versão/resultados; decisões são históricas. Snapshot aceito reúne campos para uma finalidade. EntityLink relaciona documento/snapshot a alvo permitido, com estado e evidência. |
| Comandos e eventos | ConferirCampo, ConfirmarVinculo, AceitarSnapshot, SolicitarComplemento. Evento: DocumentReviewAccepted; comando financeiro posterior segue M7. |
| Fluxo | Página e proposta → conferência → decisão → snapshot/vínculo. Se a fonte ou cadastro mudou, mostrar diferença e revalidar antes de confirmar. |
| Telas | Revisão lado a lado; “Por que está vinculado?”; histórico e consequência da ação. |
| Papel da IA | Propõe campos e candidatos; registra lacunas. Revisão pode funcionar integralmente de forma manual. |
| Aceite mínimo | Conferir documento não baixa obrigação; decisão anterior continua visível após nova interpretação. |

### M5 · Patrimônio e ativos

Organizar imóveis, veículos e demais ativos com seus documentos e efeitos relacionados.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Ficha de ativo, características por tipo, identificadores, localização, condição, vínculos vigentes, despesas, contratos e tarefas. Medidor pode ser identificador ou entidade quando houver ciclo próprio comprovado. |
| Entidades | Asset, AssetIdentifier, AssetRelation e AssetStatusHistory; subtipos tipados de imóvel/veículo, sem atributos financeiros livres. |
| Relacionamentos | Ativo tem uma empresa administradora no recorte inicial; contrato pode referenciar vários ativos. Propriedade jurídica não é inferida dessa administração. Rateios financeiros apontam dimensões confirmadas. |
| Comandos e eventos | CadastrarAtivo, PublicarIdentificador, AlterarSituacao, ConfirmarRelacaoVigente. Evento: AssetReferenceChanged. |
| Fluxo | Identificador observado → resolver ativo no período → revisar vínculo → exibir documento/despesa na ficha. Mudança de identificador não reescreve vínculo passado. |
| Telas | Inventário, ficha patrimonial, documentos e histórico de relações. |
| Papel da IA | Sugere tipo, atributos e ligação; não comprova titularidade nem valor patrimonial. |
| Aceite mínimo | Instalação transferida entre imóveis resolve pela vigência; ausência de prova mantém relação pendente. |

### M6 · Contratos e recorrências

Preservar condições contratuais e sua ligação com compromissos e ativos.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Contrato, partes e papéis, versões/aditivos, vigência, ativos abrangidos, condições de cobrança e agenda de recorrência. Alterações valem a partir de decisão e período definidos. |
| Entidades | Contract, ContractVersion, ContractParty, ContractAsset e BillingSchedule, como nomes lógicos propostos. |
| Relacionamentos | Contrato tem versões e participantes; versão ancora cláusulas e programação. Uma programação pode originar várias obrigações, identificadas por período e ocorrência. |
| Comandos e eventos | RegistrarContrato, AceitarAditivo, AtivarProgramacao, GerarObrigacoesDoPeriodo. Eventos: ContractVersionAccepted e ScheduledChargeProposed. |
| Fluxo | Documento contratual → revisão de partes/cláusulas → versão aceita → programação explícita → proposta ou comando autorizado de obrigação. |
| Telas | Contratos, condições, aditivos, agenda e compromissos originados. |
| Papel da IA | Extrai cláusulas e propõe parâmetros com evidência; não ativa recorrência ou reajuste automaticamente. |
| Aceite mínimo | Executar duas vezes o mesmo período não duplica obrigação; aditivo não altera parcelas fechadas silenciosamente. |

### M7 · Financeiro e obrigações

Ser a autoridade de fatos, compromissos, parcelas, liquidações, alocações e saldos.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Contas a pagar/receber, parcelas, competência, ajustes, rateios, pagamento/recebimento/compensação, alocação parcial e reversão. Fontes podem ser documental, estruturada, manual ou integração. |
| Entidades | ManagerialFact, Obligation, Charge, Settlement, SettlementAllocation e AllocationSplit. Charge é a parcela canônica; não criar Installment concorrente. |
| Relacionamentos | Obrigação possui parcelas. SettlementAllocation liga uma liquidação a uma parcela ou fato, com alvo exclusivo. Uma liquidação pode cobrir várias parcelas e uma parcela receber várias liquidações. |
| Comandos e eventos | ReconhecerObrigacao, ConfirmarFato, ConfirmarLiquidacaoEAlocacoes, AjustarParcela, ReverterAlocacao. Eventos: ObligationRecognized e SettlementAllocated. |
| Fluxo | Fonte rastreável → reconhecer compromisso → sugerir/confirmar liquidação e alocação → derivar saldo por corte. Caminho usual parte do extrato; compensação sem banco tem comando e evidência próprios. |
| Telas | Obrigações, parcelas, movimentos, detalhes de rateio e saldo com retorno à fonte. |
| Papel da IA | Sugere classificação e correspondências. Aritmética, limites, concorrência e efeitos pertencem ao módulo. |
| Aceite mínimo | Alocação não excede disponibilidade; repetição não duplica baixa; parcial e reversão preservam histórico. |

### M8 · Bancos, importação e conciliação

Preservar o que o banco informou e reconciliar com o domínio financeiro.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Contas, lotes de extrato, linhas brutas, normalização, deduplicação, saldos informados, candidatos de correspondência, confirmação e transferência interna. |
| Entidades | BankAccount, ImportBatch, ImportRow, BankMovement, ReconciliationMatch, ReconciliationItem proposto e TransferPair. Itens de match são relações tipadas do módulo. |
| Relacionamentos | Lote contém linhas; linha pode apontar para movimento novo ou já conhecido. Movimento pertence à conta. Matches ligam movimentos a settlements/fatos; transferência conecta duas pernas. |
| Comandos e eventos | PrepararImportacao, ConfirmarLote, ConfirmarConciliacao, ConfirmarTransferencia. Eventos: BankMovementImported e ReconciliationConfirmed. |
| Fluxo | Extrato → preview e totais → importação → candidato → comando financeiro quando necessário → conciliação. Documento/comprovante complementa a evidência. |
| Telas | Contas e extratos, preview de importação, conferência de candidatos e diferenças. |
| Papel da IA | Pode sugerir descrição/classificação ou match; identificadores e critérios exatos vêm primeiro. |
| Aceite mínimo | Saldo informado não depende do filtro de categoria; transferência não gera receita/despesa artificial; duplicata não cria novo movimento. |

### M9 · Classificação, contabilidade e fechamento

Governar classificações, correspondência contábil e fechamento reproduzível.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Hierarquia gerencial, centros, plano contábil, mapeamentos com vigência, revisão de exceções, fechamento, reabertura e pacote para contabilidade. |
| Entidades | ManagerialCategory, CostCenter, AccountingPlanVersion, AccountingAccount, AccountingMapping, PeriodClose, CloseException e AccountingDeliveryPackage. |
| Relacionamentos | Mapeamento liga dimensão gerencial à conta de uma versão de plano. Fechamento reúne snapshots/report runs; pacote referencia fechamento versionado e manifesto. |
| Comandos e eventos | PublicarMapeamento, AprovarExcecao, FecharPeriodo, ReabrirPeriodo, GerarPacoteContabil. Eventos: MappingPublished e PeriodClosed. |
| Fluxo | Fatos aceitos → classificação vigente → checklist e exceções → fechamento → pacote verificável. Envio externo é ação separada e autorizada. |
| Telas | Classificações, plano/mapeamentos, painel de fechamento e pacote contábil. |
| Papel da IA | Sugere categoria/conta ou resumo de pendência; não publica plano, fecha período ou envia pacote. |
| Aceite mínimo | Mudança de mapa não altera relatório fechado; reabertura cria nova versão com motivo e permissão. |

### M10 · Planejamento e atividades

Acompanhar o que se pretende fazer e distinguir previsão de realização.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Agenda, tarefas, responsáveis, prazos, previsões, cenários e comparação previsto/realizado. Tarefas podem nascer de revisão pendente ou contrato. |
| Entidades | Activity, Task, ForecastEntry e ScenarioVersion como conceitos propostos; relações de contexto limitadas aos alvos admitidos. |
| Relacionamentos | Previsão pertence a cenário/empresa/período; pode referenciar contrato/ativo. Conversão em obrigação registra origem e versão; não ocorre por mudar status visual. |
| Comandos e eventos | PlanejarAtividade, AtribuirResponsavel, PublicarCenario, ConverterPrevisaoEmObrigacao. Eventos: ForecastPublished e ForecastConverted. |
| Fluxo | Rotina/contrato → previsão/tarefa → decisão de execução → comando no módulo dono → comparação com realizado. |
| Telas | Agenda, atividades, planejamento e projeções de caixa. |
| Papel da IA | Sugere prazos ou tarefas com fonte; não assume ocorrência nem insere realizado. |
| Aceite mínimo | Previsão não entra no saldo bancário; conversão repetida mantém uma única obrigação. |

### M11 · Consultas e relatórios

Compor visões coerentes e permitir reconstruir cada total.

| Aspecto | Desenho proposto |
|---|---|
| Funcionalidades | Fluxo de caixa, competência, demonstrativos gerenciais, painéis, pesquisa e drill-through até lote, decisão ou página. Entradas e saídas separadas, saldo contextual e período explícito. |
| Entidades | ReadModel, ReportRun e ReportSnapshot são projeções/execuções; não duplicam cadastros ou fatos autoritativos. |
| Relacionamentos | Relatório referencia conjunto/corte/versões usados. Linhagem segue fato → alocação → fonte/decisão; busca respeita o mesmo escopo de acesso. |
| Comandos e eventos | ExecutarRelatorio, FixarSnapshot, ExportarRelatorio. As consultas não confirmam pagamentos. |
| Fluxo | Dados aceitos e previsões identificadas → consulta por período/escopo → total → item → evidência. Eventos invalidam/reconstroem projeções. |
| Telas | Caixa, resultado, dashboards e busca global autorizada. |
| Papel da IA | Pode explicar um resultado a partir de dados autorizados, mostrando fontes e limitações; não recalcula saldos por texto livre. |
| Aceite mínimo | Mesmo corte/versões reproduz o total; filtro gerencial não inventa saldo bancário; referência inacessível não vaza conteúdo. |

[Cardinalidades e integridade](entities.md) · [Fluxos de trabalho](flows.md) · Estados.
