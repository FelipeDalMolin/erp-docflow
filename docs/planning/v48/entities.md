# Modelo lógico detalhado da v48

> **Proposta revista em 06/12/2026 sob a #131; não é migration aplicada.** Mantém as decisões E1–E6 do desenho #122/#121 e acrescenta o [núcleo econômico e gerencial](economic-core.md). A candidata possui cobertura parcial; consulte o [estado implementado](../../implementation/v48-application.md). O requisito [V48-RC01 — início assistido e decisões reutilizáveis](guided-start.md) acrescenta os contratos de descoberta e propostas abaixo, também propostos.

As relações são TO-BE e precisam ser reconciliadas com o dicionário físico da #39 e com a candidata. IDs/FKs/uniqueness incluem contexto de tenant e empresa onde aplicável. Relações financeiras usam alvos tipados com integridade no banco ou associação dedicada validada; não usam `target_type/target_id` livre.

## Organização, pessoa e acesso

```mermaid
erDiagram
  Tenant ||--o{ Company : administra
  Tenant ||--o{ Party : cadastra
  Party ||--o| Company : pode_ser_administrada
  Party ||--o{ Establishment : possui
  Company ||--o{ WorkspaceCompany : participa
  Workspace ||--o{ WorkspaceCompany : agrupa
  User ||--o{ Membership : recebe
  Company ||--o{ Membership : delimita
```

| Relação | Cardinalidade e regra proposta |
|---|---|
| Tenant → Party / Company / Workspace | 1:N por tipo. Cadastro é tenant-scoped; presença em outro tenant não concede correspondência ou acesso |
| Company → Party | Cada empresa administrada referencia exatamente uma pessoa jurídica; Party pode não ser empresa administrada. Não copiar a mesma pessoa por papel fornecedor/sócia/cliente |
| Party → Establishment / identificadores | 1:N. Esquema, emissor, valor literal, valor normalizado e vigência; letras e zeros preservados |
| Workspace ↔ Company | N:N por associação explícita. Permissão também depende de Membership/RoleGrant; servidor revalida contexto |
| Company → documento | Empresa responsável 1:1 por envelope operacional no recorte inicial; acessos adicionais são grants explícitos no mesmo tenant. Descoberta antes dessa identificação exige recebimento restrito próprio, descrito abaixo; não relaxa implicitamente essa invariante |
| Party → BankAccount | Uma conta tem titularidade identificada; titular e empresa beneficiária da operação são papéis diferentes. Cotitularidade, se necessária, exige associação explícita, não texto livre |
| Company → EconomicOperation | Uma empresa responsável por operação; efeitos entre empresas usam operações/comandos correlacionados e autorização de ambos os lados |

## Operação, itens e fatos econômicos

```mermaid
erDiagram
  Company ||--o{ EconomicOperation : responde
  EconomicOperation ||--|{ EconomicItem : decompoe
  EconomicItem ||--o{ ManagerialFact : produz_efeitos
  EconomicItem ||--o{ RecognitionPlan : programa_versoes
  RecognitionPlan ||--o{ RecognitionOccurrence : distribui
  RecognitionOccurrence o|--o| ManagerialFact : pode_materializar
  EconomicItem ||--o{ ObligationComposition : compoe
  Obligation ||--|{ ObligationComposition : detalha
  ManagerialFact ||--o{ AllocationSplit : rateia
  ManagerialCategory ||--o{ AllocationSplit : classifica
```

O diagrama mostra a origem de fatos por item; apenas fatos de apropriação programada têm RecognitionOccurrence. O relacionamento com categoria é ilustrativo: centro de custo, ativo e outras dimensões admitidas têm relações próprias. O modelo alvo exige item para novo fato confirmado; migração de registros legados requer correspondência e origem comprovadas, sem fabricar evidência.

| Registro | Campos mínimos além de ID/tenant | Invariante / autoridade |
|---|---|---|
| EconomicOperation | empresa responsável, tipo implementado, finalidade, ocorrência, estado, contraparte aplicável, fonte, versão e correlação | Agrupa contexto e comandos; não é total concorrente a somar com ManagerialFact |
| EconomicItem | operação, natureza, empresa beneficiária, moeda/montante, datas/intervalos aplicáveis, dimensões vigentes e evidências | Uma natureza por componente; principal de dívida, encargos, ativo e consumo não são fundidos numa categoria genérica |
| ManagerialFact | item, tipo de efeito, base/competência ou data aplicável, moeda/montante/sentido, política, origem idempotente, confirmação e predecessor/reversão | Efeito confirmado canônico. Um fato não é recriado por obrigação, baixa, documento adicional ou projeção |
| RecognitionPlan | item, versão, base, período, método, regra de arredondamento, política, estado e aprovação | Só uma versão aplicável por ocorrência; substituição tem vigência e não reescreve execução fechada |
| RecognitionOccurrence | plano/versão, período/ocorrência, montante e estado, fato materializado quando executado | No máximo um fato original por ocorrência; correções preservam cadeia de sucessão/reversão |
| ObligationComposition | obligation_id, economic_item_id, montante, natureza e moeda | Ponte N:N com valores; soma concilia componentes reconhecidos da obrigação e não repete o valor do item em cada parcela |
| AllocationSplit | fato/base designada, dimensões tipadas e versões, montante, regra e residual | Conserva exatamente a base rateada; mesma dimensão da consulta deve incidir sobre o mesmo componente |

Os fatos podem representar reconhecimento, apropriação, caixa, principal de dívida, aquisição/baixa/ajuste patrimonial ou outro efeito implementado. O contrato final deve definir campos e combinações válidas por tipo. Essas categorias **não estão disponíveis integralmente** no atual par cash/recognition. Uma operação composta pode gerar vários fatos diferentes; cada relatório seleciona uma população coerente, sem somar indiscriminadamente efeitos de caixa, competência e patrimônio.

BankMovement/BalanceObservation podem entrar antes de qualquer EconomicOperation/EconomicItem: caixa bancário observado não depende de classificação econômica completa. A posição bancária usa a observação original e mostra pendências. Confirmar posteriormente item/fato vincula a mesma ocorrência pela conciliação/linhagem; não duplica o caixa nem exige criar item artificial durante a importação.

Toda fonte se liga por EvidenceRef e associações que registram o campo/afirmação sustentada ou contradita. Registros manuais e estruturados não exigem PDF. Histórico de classificação e validação pertence à decisão, nunca apenas ao texto produzido pela IA.

## Documento, processamento e revisão

```mermaid
erDiagram
  DocumentEnvelope ||--|{ DocumentVersion : possui
  DocumentVersion ||--|{ FileObject : referencia
  DocumentVersion ||--o{ ProcessingJob : origina
  ProcessingJob ||--o{ ProcessingAttempt : tenta
  ProcessingAttempt ||--o{ ProviderInvocation : chama
  ProviderInvocation ||--o{ ProviderExecution : produz
  ProviderExecution ||--o{ ExtractionResult : extrai
  ReviewCase }o--o{ DocumentVersion : consulta_fontes_documentais
  ReviewCase }o--o{ BankMovement : consulta_fontes_bancarias
  ReviewCase ||--o{ ReviewDecision : registra
  ReviewDecision ||--o| AcceptedSnapshot : pode_aceitar
  AcceptedSnapshot ||--o{ EntityLink : sustenta
```

Cada job referencia versão e digest de perfil. Uma chamada física pode produzir várias capacidades; retry cria nova chamada, mantendo resultados anteriores. Probe, OCR, classificação e validação continuam ligados à execução/fonte. ReviewCase identifica finalidade, escopo e versões/resultados revisados; pode existir sem documento e reunir fontes documentais e bancárias. As relações N:N do diagrama são associações tipadas com EvidenceRef e versão/localizador, não cópias das fontes nem um target livre. Registro manual e ContextAssertion também podem sustentar o caso nos tipos admitidos. Um rascunho pode ainda não ter fonte; confirmar um efeito exige o fundamento previsto pelo domínio. EntityLink pode existir como sugestão antes de snapshot; confirmação informa decisão, finalidade e versão do alvo.

EvidenceRef contém fonte, versão, artefato e localizador: página/trecho/região ou lote/linha/célula. Não inventar evidência ausente. ContextPackage registra as referências e versões consultadas e seu digest; não duplica cadastro nem altera sua autoridade.

| Registro | Campos mínimos além de ID/tenant | Invariante |
|---|---|---|
| ProcessingJob | document_version, profile_ref/digest, policy_ref, finalidade, estado, prioridade, correlação | Requisição idempotente não duplica job; reprocessamento explícito tem identidade própria |
| ProviderInvocation | tentativa, input digest, adapter/model/runtime digest, configuração, início/fim, cold/warm, métricas e erro | Tempo, custo e memória vêm da execução, não da autodeclaração do modelo |
| ExtractionResult | execução, schema, observações, cobertura, ausências, conflitos e evidências | Leitura parcial não aparenta leitura integral; extração concluída não significa proposta de negócio pronta |
| ReviewCase | finalidade, empresa/escopo autorizado, proposta/versão quando houver e fontes/versões consultadas | 0:N fontes documentais, bancárias ou declarações admitidas por associações tipadas; nenhuma exigência universal de DocumentEnvelope. O mesmo caso conserva decisões de suas revisões |
| ReviewDecision | caso, versão esperada, ação, ator, motivo, antes/depois, evidências e política | História imutável; correção sucede a anterior |
| AcceptedSnapshot | finalidade, versão da fonte, campos aceitos, decisões e predecessor | Aceite documental não equivale a reconhecimento, liquidação ou conciliação |

## Descoberta, propostas e decisões reutilizáveis — V48-RC01

Estes contratos detalham a experiência de [Recebidos → O que entendemos → Trabalho sugerido](guided-start.md). São registros lógicos candidatos, a reconciliar com os schemas antes de implementar. **BusinessProposal especializa a proposta já prevista no pipeline; ReviewCase/ReviewDecision continuam responsáveis pela revisão e decisão.** Não se cria outro acervo, cadastro genérico de entidades nem livro financeiro.

### Contexto observado, informado e confirmado

| Registro / relação | Cardinalidade e campos essenciais | Invariante |
|---|---|---|
| Workspace → DiscoverySession | 1:N; tenant, workspace autorizado, ator, finalidade, amostra/intervalo declarado, fontes de recebimento e escopo de acesso | Workspace não concede acesso a todas as empresas do tenant. A sessão usa somente fontes e grants explícitos |
| DiscoverySession → ContextAssertion | 1:N; assunto/campo tipado, valor candidato, papel, origem `declared` ou `observed`, EvidenceRef, cobertura, vigência e versão | Perfil informado e perfil observado coexistem; divergência fica visível. Uma amostra não vira descrição integral do negócio |
| ContextAssertion → ReviewDecision | 0:N decisões ao longo do histórico; confirmação/correção/rejeição conserva a afirmação e cria uma revisão | Estado confirmado deriva da decisão e de sua vigência; não transforma inferência em observação literal |
| DiscoverySession ↔ fontes M2/M8 | N:N com identidade da ocorrência/versão; documento, arquivo ou linha bancária mantém seu dono | Relação de sessão não copia bytes nem cria segunda importação; encerramento da sessão não apaga originais |

Antes de identificar a empresa administrada, a sessão pode organizar **candidatos** a empresas, participantes e contas dentro de um escopo de recebimento restrito. Esse modo precisa de contrato de M2 para staging, retenção, autorização e promoção; **não está entregue na candidata, cujo recebimento exige empresa**. Não inventar Company para satisfazer FK, nem tratar toda pessoa jurídica mencionada como organização administrada. A confirmação resolve empresa responsável, titularidade e acessos; só então promove o recebimento ao envelope operacional ou aos registros bancários apropriados. Se não houver escopo autorizado para uma fonte, ela não participa da descoberta. Confirmar que uma conta pertence a alguém não concede acesso à conta nem autoriza uma conexão bancária.

### Proposta como registro, não apenas texto de uma resposta

| Registro / relação | Cardinalidade e conteúdo | Invariante |
|---|---|---|
| BusinessProposal → ProposalVersion | 1:N versões imutáveis; identidade estável da hipótese de trabalho, empresa/escopo, operação existente opcional, origem e estado corrente derivado | A proposta pode preceder a operação. Associação provável entre documentos não confirma identidade econômica |
| ProposalVersion → efeitos propostos | 1:N efeitos tipados permitidos pelos módulos; ação, alvo existente ou candidato local, valores, pré-condições e resultado esperado | Candidato local não é ID de cadastro. Criar, vincular, classificar, reconhecer e liquidar são efeitos distintos |
| ProposalVersion ↔ fontes/contexto | N:N por EvidenceRef e ContextPackage versionados; cada campo/efeito indica evidência, regra/exemplo, conflito e cobertura | Explicação permite conferir a fonte; ausência de cobertura não vira confiança alta pela fluência do texto |
| ProposalVersion → ProposalDependency | 1:N quando houver dependências; ID/versão do alvo, contrato, categoria/plano, política, fonte e condição | Antes de aplicar, o servidor revalida dependências e permissões; versão antiga não passa por ter sido aceita na tela |
| BusinessProposal → ReviewCase | 0:N casos; cada decisão referencia exatamente a versão e os efeitos revisados | Evoluir o ReviewCase para contexto multiorigem e múltiplos documentos; não criar uma segunda decisão paralela |
| ReviewDecision → recibos de comandos | 0:N resultados do mecanismo C0/domínios, com correlação, idempotência, efeito/ID e erro | Aceite não comprova execução. O estado aplicado deriva dos recibos e das pré-condições satisfeitas |

Uma proposta sem operação reconhecida pode reunir contrato, cobrança, comprovante e movimento como hipótese. Os documentos conservam papéis próprios e relações alternativas. Evidência tardia gera nova ProposalVersion e comparação do que mudou. Decisões e comandos já aplicados continuam no histórico; corrigir consequência econômica exige o comando de ajuste/reversão do domínio, nunca editar a versão antiga.

| Estado lógico da versão | Significado e transição permitida |
|---|---|
| `draft` / `awaiting_clarification` | Composição em curso ou dependência identificada; permite completar contexto e produzir nova versão |
| `ready_for_review` | Há efeitos revisáveis e lacunas explicitadas; não significa certeza ou autorização financeira |
| `accepted` / `rejected` | Decisão do revisor sobre efeitos e versão exatos; resposta a pergunta não equivale a aceite |
| `applying` / `applied` | Comandos em execução ou resultados confirmados; aplicação só conclui com recibos para todos os efeitos aceitos |
| `application_pending` | Algum comando falhou ou depende de etapa externa; mostrar efeitos concluídos e pendentes, retomar sem repetição |
| `stale` / `superseded` | Fonte, dependência, acesso ou interpretação mudou; versão pendente não pode ser aplicada; versão sucessora exige revisão das diferenças |

O estado de ProcessingJob mede leitura; o de ProposalVersion mede revisão/aplicação proposta; estados de Obligation, Settlement e demais registros medem o negócio. Uma operação não fica paga porque a proposta foi aceita. Um caso pode apresentar efeitos independentes elegíveis e outros pendentes; efeitos financeiros que precisam ser atômicos são tratados no mesmo caso de uso transacional, sem gravar um conjunto inconsistente como sucesso parcial.

### Perguntas progressivas e memória de decisões

| Registro / relação | Cardinalidade e conteúdo | Invariante |
|---|---|---|
| ClarificationQuestion ↔ ProposalVersion | N:N; causa tipada, alternativas, campos/efeitos bloqueados, escopo, responsável e versões afetadas | Agrupar a mesma dúvida conserva a lista de casos e exceções. Não fundir perguntas de empresas sem autorização |
| ClarificationQuestion → ClarificationAnswer | 0:N respostas versionadas; autor, data, valor, evidência, validade e alcance escolhido | Resposta desatualizada não libera proposta. Pode esclarecer o contexto sem aceitar efeitos financeiros |
| ReviewDecision → DecisionExample | 0:N referências ao caso, versão, efeitos/valores aceitos, condições, contexto e fontes disponíveis | É exemplo recuperável com proveniência; não é nova autoridade sobre a decisão nem rótulo verdadeiro só por ter sido aceito |
| DecisionReusePolicy → DecisionReusePolicyVersion | 1:N; regra de sugestão, origem em decisões, âmbito selecionado, vigência, condições tipadas, prioridade e aprovação | Reaproveitar apenas na operação é o padrão; alcance maior precisa ser escolhido e revisado explicitamente |
| DecisionReusePolicyVersion ↔ DecisionExample | N:N; exemplos favoráveis, exceções e avaliações | Uma política pode ter várias evidências; corrigir uma decisão pode suspender a política e reavaliar propostas dependentes |

A interface oferece alcances compreensíveis: só esta operação, ocorrências deste contrato, ou uma combinação explícita de empresa + tipo de documento + contraparte + projeto/ativo quando aplicável. Apenas predicados implementados são aceitos; texto livre não vira código executável. Classificação aponta para IDs e versões do catálogo/plano válidos, com natureza e sentido compatíveis. Termo novo entra como proposta de catálogo separada, com dono e vigência.

DecisionReusePolicyVersion distingue `draft`, `approved`, `suspended`, `revoked` e `superseded`; aprovação aqui autoriza **uso em sugestões**, não gravação automática. Mudança do contrato, categoria/plano, validade, fonte ou acesso revalida o uso e invalida propostas pendentes afetadas. A vigência é avaliada na ocorrência: um contrato encerrado hoje pode continuar válido para analisar um fato de seu período; não usar sua regra em ocorrência fora desse alcance. Revogar regra impede sugestões futuras e permite localizar resultados influenciados; não apaga nem reclassifica silenciosamente operações confirmadas. DecisionExample inacessível ou contestado deixa de ser usado na recuperação; o registro histórico da decisão segue sua política de retenção.

**Aceitar uma proposta, autorizar reaproveitamento da decisão e habilitar execução automática são três autorizações distintas.** V48-RC01 usa recuperação de exemplos e regras explícitas com revisão; não requer fine-tuning e não cria autoridade de automação. Conflito entre políticas, exemplo incompatível ou contexto fora de cobertura resulta em alternativas/pergunta, não escolha oculta. Resultados posteriores separados dos exemplos de preparação servem para medir qualidade e esforço poupado.

## Patrimônio, contratos e financiamento

```mermaid
erDiagram
  Company ||--o{ Asset : administra
  Asset ||--o{ AssetRight : tem_direitos
  Party ||--o{ AssetRight : detem
  Asset ||--o{ AssetEvent : evolui
  AssetEvent ||--o{ AssetFactLink : referencia
  ManagerialFact ||--o{ AssetFactLink : sustenta
  Asset ||--o{ AssetBookPosition : projeta_por_corte
  Company ||--o{ Contract : administra
  Contract ||--|{ ContractVersion : versiona
  ContractVersion ||--o{ ContractAsset : abrange
  Asset ||--o{ ContractAsset : relacionado
  ContractVersion ||--o{ BillingSchedule : pode_programar
  Contract ||--o| LoanAgreement : pode_especializar
  LoanAgreement ||--o{ LoanScheduleComponent : discrimina
```

| Relação / registro | Cardinalidade e regra |
|---|---|
| Asset → AssetIdentifier / AssetRelation / AssetStatusHistory | 1:N, tipados e com vigência. Empresa administradora não implica propriedade jurídica |
| Asset ↔ Party por AssetRight | N:N, direito, participação e vigência com evidência. Ausência de prova permanece desconhecida |
| Asset → AssetEvent | 1:N. Aquisição, disponibilidade para uso, melhoria, apropriação, transferência, alienação, baixa e ajuste têm condições específicas |
| AssetEvent ↔ ManagerialFact por AssetFactLink | N:N quando a operação composta exigir, com papel/montante conservado na base atribuída. Evento usa o fato canônico; não gera cópia nem multiplica seu valor por aparecer em vários vínculos |
| Asset → AssetBookPosition | 1:N por base/corte. Projeção de posição inicial aceita e eventos; custo, ajustes, apropriações acumuladas e baixas são reconciliáveis |
| AssetMeasurementPolicyVersion → evento/posição | Versão de base, método, vida útil/residual quando aplicáveis, vigência e aprovação. Mudança não reescreve período fechado |
| Contract → ContractParty / ContractVersion | 1:N; papel e vigência de partes. ContractAsset liga versão e ativo com finalidade |
| ContractVersion → BillingSchedule | 1:N. Chave estável contrato/versão da regra/período/ocorrência; sucessão de aditivo controla obrigações já geradas |
| LoanAgreement → LoanScheduleComponent | 1:N por versão de condições/ocorrência e natureza: principal, juros, tarifa, tributo ou outro encargo permitido. A identidade do acordo é estável; componentes apontam a ContractVersion que os fundamentou |
| LoanScheduleComponent → EconomicItem / Charge | Realização liga componentes a itens e, quando cabível, à obrigação/parcela por composição; cronograma estimado não é reconhecimento nem pagamento |

AssetBookPosition explicita base gerencial ou contábil, moeda, cobertura, posição inicial e política. Não equivale por si a balanço patrimonial completo. Amortização de principal de financiamento reduz dívida; amortização patrimonial tem outro tipo e regra. Baixa de parcela e baixa patrimonial não compartilham um comando genérico.

## Financeiro, banco e conciliação

```mermaid
erDiagram
  Obligation ||--|{ Charge : divide
  Settlement ||--o{ SettlementAllocation : aloca
  Charge o|--o{ SettlementAllocation : alvo_parcela
  ManagerialFact o|--o{ SettlementAllocation : alvo_fato
  BankAccount ||--o{ BankMovement : informa
  BankAccount ||--o{ BalanceObservation : informa_saldo
  BankAccount ||--o{ StatementCoverage : mede_cobertura
  ReconciliationMatch ||--o{ ReconciliationItem : agrupa
  BankMovement ||--o{ ReconciliationItem : informa
  Settlement o|--o{ ReconciliationItem : alvo_liquidacao
  ManagerialFact o|--o{ ReconciliationItem : alvo_fato
```

Há restrições XOR: SettlementAllocation aponta para uma Charge **ou** um ManagerialFact elegível; ReconciliationItem para Settlement **ou** ManagerialFact, além de um BankMovement. Alvo fato não autoriza alocar qualquer natureza: o módulo valida seu tipo, disponibilidade e efeito, evitando contornar uma parcela existente. Rascunho de match pode estar vazio; confirmação exige itens válidos e conserva montantes por origem/alvo.

| Registro | Campos conceituais principais | Relação / invariante |
|---|---|---|
| Obligation | empresa, pagar/receber, contraparte, origem, montante, moeda, condição e versão | 1:N Charge; identidade não é hash de documento. Competência dos itens não é inferida do vencimento |
| Charge | obligation_id, sequência, vencimento, principal, ajustes tipados e versão | Saldo por corte conserva principal e ajustes por componente; principal extinto reduz principal, caixa aplicado não é usado como substituto; reversões restituem as bases |
| Settlement | empresa, tipo, valor/base, moeda, data, meio e autoridade | Na liquidação monetária, disponibilidade limita soma do caixa aplicado; compensação usa disponibilidade própria e pode não ter banco |
| SettlementAllocation | settlement_id, alvo exclusivo, principal extinto, acréscimos, desconto, retenção, caixa aplicado, confirmação e reversão | Conservação por base/componente; retenção exige posição/destino; reverter preserva original; concorrência impede excesso |
| ImportBatch / ImportRow → StatementImport / RawStatementLine | Identidade do lote, hash/canal/origem, conta, período, linha bruta e resultado de normalização | Nomes novos detalham a evolução do mesmo importador/lote; reconciliar aliases e schema, sem criar duas autoridades de importação |
| BankMovement | conta, ID externo com origem, datas, valor/sentido, moeda, lote/linha e fonte | Observação bancária imutável; descrição semelhante não basta para deduplicar |
| BalanceObservation / StatementCoverage | conta, tipo/data do saldo ou intervalo/canal da cobertura, fonte/versão, estado e divergências | Saldo informado separado do calculado; intervalo importado não prova completude sem verificações |
| ReconciliationMatch | empresa, itens, regra, alternativas, decisão, estado e versão | Confirmação do grupo é atômica; sugerido não altera saldo |
| ReconciliationItem | match_id, bank_movement_id, alvo exclusivo, montante e moeda | Consome montante de caixa conciliável da origem/alvo, não principal bruto; diferenças, retenções e moedas incompatíveis não são ocultadas |
| TransferPair | duas pernas, contas, referência, valor/moeda e estado | Transferência identificada não é receita/despesa; perna faltante permanece pendente |

Para liquidação monetária, o contrato discrimina principal extinto P, acréscimos A, desconto D, retenção R e caixa aplicado C. Na política simples, C = P + A − D − R, com ajustes de arredondamento identificados e sem adicionar duas vezes encargos já reconhecidos. Disponibilidade do settlement limita C; saldo principal da Charge limita P; encargos, descontos e retenções reconciliam componentes próprios. Retenção depende de destino/posição e evidência; não vira baixa de caixa fictícia. Compensação sem banco tem fonte e disponibilidade próprias. Reversão restaura as mesmas bases, e toda confirmação concorrente valida os limites de cada uma.

SettlementAllocation com alvo fato é ampliação proposta; a candidata aloca settlement→charge. ReconciliationItem é detalhamento proposto do match existente, não tabela já implementada. Uma conciliação direta com fato não exige fabricar liquidação. Na candidata, grupo de movimentos e grupo de alocações não comprovam uma distribuição individual movimento→parcela; o novo contrato exige essa explicitação quando necessária. [Importação, cobertura e conectores](banking-integration.md).

## Classificações, fechamento, tarefas e previsões

| Registro / relação | Cardinalidade, contexto e regra |
|---|---|
| ManagerialCategory / CostCenter | Hierarquias tipadas, empresa/escopo, código, natureza aplicável, vigência e versão. Não se fundem com AccountingAccount |
| AccountingPlanVersion → AccountingAccount | 1:N; origem e versão do plano, hierarquia, validade e estado de publicação. Plano importado não substitui automaticamente o vigente |
| AccountingMapping | Dimensão/natureza/condição → conta(s) de plano/versionamento definidos. Prioridade, vigência e composição sem ambiguidades; faltante vira pendência |
| PeriodClose → snapshots/exceções | 1:N; empresa/período/base, população e versões de políticas/mapas. Reabertura autorizada cria nova revisão com motivo e preserva a anterior |
| AccountingDeliveryPackage → PeriodClose | Pacote referencia versão de fechamento, manifesto, fontes permitidas e pendências; envio externo é ação separada |
| Task → relações de contexto | 0:N alvos tipados permitidos: operação, parcela, documento, ativo, contrato e conciliação; responsável/prazo/finalidade próprios. Não exige valor nem documento |
| Task → TaskCompletionEvidence | 1:N quando houver evidência de conclusão; concluir tarefa não muda saldo financeiro por efeito implícito |
| ScenarioVersion → ForecastEntry | 1:N; empresa, moeda, período/base temporal, premissas, origem e contexto tipado/vigente |
| ForecastEntry → realizado | Conversão/vínculo idempotente ao registro do módulo dono; original previsto fica preservado e comparação evita dupla contagem |
| ReportRun / ReportSnapshot | População, fórmula/versão, corte, filtros, políticas, atualização, linhagem e cobertura. Projeções não confirmam fatos nem permissões |

Histórico e vigência são necessários tanto para cadastros quanto para links. Um contrato novo ou ativo renomeado não muda o contexto de um registro fechado. O modelo inicial de Task/Forecast não é um construtor de processos arbitrários.

## Integridade, evolução e decisões de desenho

| ID | Direção proposta | Prova antes de implementar |
|---|---|---|
| E1 | Tenant → várias empresas; workspace N:N empresas; comando com empresa explícita | Caso permitido e negado em busca, documento, revisão e financeiro |
| E2 | Party única por identidade no tenant; Company e papéis distintos | Sociedade, estabelecimento e sócia com evidências diferentes sem fusão automática |
| E3 | Charge é a parcela canônica; relações financeiras são tipadas | Parcial, agrupamento, match direto elegível e reversão sem duplicidade |
| E4 | Centavos inteiros em BRL e Decimal para precisão intermediária | Reconciliar baseline/DTO/schema, arredondamento e rateio sem float |
| E5 | Configuração limitada por módulo | Campo extra válido, inválido e novo ciclo de vida que exige evolução de código |
| E6 | Fontes multiorigem e versões aceitas preservadas | Fato manual/CSV funciona sem PDF; reprocessamento não muda fechamento |
| E7 | EconomicOperation/EconomicItem contextualizam; ManagerialFact conserva autoridade | Mesma ocorrência mostrada em obrigação, conciliação e BI sem duplicar efeitos; migração demonstrada |
| E8 | Reconhecimento, competência, vencimento e liquidação são bases distintas | Aquisição/consumo/financiamento têm efeitos e datas próprios, com política e apropriação idempotentes |
| E9 | Patrimônio tem direitos, eventos, base e posição inicial explícitos | Eventos/baixa/reversão reconciliam posição; PDF ou cadastro não inventa saldo |
| E10 | Titular da conta e empresa beneficiária são papéis separados | Pagamento por outra empresa exige natureza/intercompany explícitos, sem mútuo automático |
| E11 | Classificação operacional, apresentação gerencial e plano contábil são versionados e distintos | Referências v47 reconciliadas; mapa novo não muda relatório fechado |
| E12 | Tarefa/previsão são contexto e intenção, com conversão controlada | Rotina sem PDF funciona; concluir tarefa não baixa parcela nem cria realizado |
| E13 | Saldos, cobertura e montantes bancários têm evidência própria | Duplicata, intervalo faltante, grupo N:N e transferência não produzem falsa conciliação |
| E14 | Descoberta distingue contexto declarado/observado/confirmado e escopo pré-empresa | Amostra parcial, múltiplos CNPJs e contas de titulares distintos sem fusão ou compartilhamento indevido |
| E15 | Proposta e versões reutilizam ReviewCase/ReviewDecision, com efeitos/dependências explícitos | Evidência tardia e concorrência invalidam proposta pendente; retry não duplica efeito e aceite não finge execução |
| E16 | Pergunta agrupada e reuso de decisão têm alcance, vigência e autoridade distintos | Responder dúvida não aceita todas as operações; política revogada não orienta novas sugestões nem reescreve passado |

O aceite de aderência usa documentos, extratos e rotinas reais autorizados, com evidência privada; a ausência de um caso real permanece lacuna. Essas decisões tornam o desenho revisável, não significam implementação ou aceite. [Comandos e fluxos](flows.md) · [Núcleo econômico](economic-core.md) · [Módulos](modules.md).
