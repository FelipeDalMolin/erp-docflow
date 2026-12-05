# Modelo lógico detalhado da v48

**Proposta v48 · #122 / envelope #121 · não implementada.**


As relações desta seção são TO-BE. Elas não substituem o dicionário físico da #39. IDs incluem contexto de tenant; FKs/uniqueness precisam impedir ligações entre tenants. Integridade do alvo tipado deve existir no banco ou em vínculo dedicado validado, sem `target_type/target_id` livre para relações financeiras.

### Organização, pessoa e acesso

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
| Company → Party | Cada empresa administrada referencia exatamente uma pessoa jurídica; uma Party pode não ser empresa administrada. Não criar cópias da mesma pessoa por papel fornecedor/sócia/cliente |
| Party → Establishment / identificadores | 1:N. Esquema, emissor, valor literal, valor normalizado e vigência; identificadores preservam letras e zeros |
| Workspace ↔ Company | N:N por associação explícita. Permissão efetiva depende também de Membership/RoleGrant; contexto enviado pelo navegador é revalidado |
| Company → documento | Empresa responsável 1:1 por envelope no recorte inicial; acessos adicionais são grants explícitos no mesmo tenant, com auditabilidade |

### Documento, processamento e revisão

```mermaid
erDiagram
  DocumentEnvelope ||--|{ DocumentVersion : possui
  DocumentVersion ||--|{ FileObject : referencia
  DocumentVersion ||--o{ ProcessingJob : origina
  ProcessingJob ||--o{ ProcessingAttempt : tenta
  ProcessingAttempt ||--o{ ProviderInvocation : chama
  ProviderInvocation ||--o{ ProviderExecution : produz
  ProviderExecution ||--o{ ExtractionResult : extrai
  DocumentEnvelope ||--o{ ReviewCase : revisa
  ReviewCase ||--o{ ReviewDecision : registra
  ReviewDecision ||--o| AcceptedSnapshot : pode_aceitar
  AcceptedSnapshot ||--o{ EntityLink : sustenta
```

Cada job referencia uma versão e o digest do perfil. Cada chamada física pode produzir várias capacidades; retry cria nova chamada, mantendo resultados anteriores. O diagrama omite outros artefatos por legibilidade: probe, OCR, classificação e validação continuam ligados à execução e à fonte. ReviewCase deve identificar a versão e o conjunto de resultados revisados. EntityLink também pode existir no envelope antes de um snapshot, em estado sugerido; um vínculo confirmado informa decisão, finalidade e versão do alvo.

EvidenceRef contém fonte, versão, artefato e localizador — página/trecho/região ou lote/linha/célula. Pode sustentar campos de vários resultados; a associação registra qual campo e se suporta ou contradiz a afirmação. Não inventar uma evidência quando o provider não a fornece. Contexto entregue ao modelo registra referências consultadas e digest; não duplica o cadastro como nova autoridade.

| Registro | Campos mínimos além de ID/tenant | Invariante |
|---|---|---|
| ProcessingJob | document_version, profile_ref/digest, policy_ref, finalidade, estado, prioridade, correlação | Mesma solicitação idempotente não duplica job; novo perfil ou reprocessamento explícito tem identidade própria |
| ProviderInvocation | attempt, input digest, adapter/model/runtime digest, configuração, início/fim, cold/warm, métricas e erro | Tempo, custo e memória vêm da execução, não da autodeclaração do modelo |
| ExtractionResult | execução, schema, observações, cobertura, ausências, conflitos e evidências | Resultado parcial não pode aparentar leitura integral |
| ReviewDecision | caso, versão esperada, ação, ator, motivo, antes/depois, evidências e política | Decisão histórica imutável; correção sucede a anterior |
| AcceptedSnapshot | finalidade, versão da fonte, campos aceitos, decisões e predecessor | Aceite documental não equivale a reconhecimento financeiro |

### Patrimônio e contratos

```mermaid
erDiagram
  Company ||--o{ Asset : administra
  Asset ||--o{ AssetIdentifier : identifica
  Company ||--o{ Contract : administra
  Contract ||--|{ ContractVersion : versiona
  Contract ||--o{ ContractParty : tem_partes
  Party ||--o{ ContractParty : participa
  ContractVersion ||--o{ ContractAsset : abrange
  Asset ||--o{ ContractAsset : relacionado
  ContractVersion ||--o{ BillingSchedule : pode_programar
```

ContractParty registra papel e vigência; ContractAsset registra finalidade da relação. Propriedade e administração são relações diferentes. Para ativo com gestão conjunta, definir evolução explícita antes de admitir vários responsáveis; não inferir propriedade do título de uma pasta. Programação de cobrança precisa de chave estável por contrato/versão da regra/período/ocorrência e de política para sucessão de aditivos.

### Financeiro, banco e conciliação

```mermaid
erDiagram
  Obligation ||--|{ Charge : divide
  Settlement ||--o{ SettlementAllocation : aloca
  Charge o|--o{ SettlementAllocation : alvo_parcela
  ManagerialFact o|--o{ SettlementAllocation : alvo_fato
  BankAccount ||--o{ BankMovement : informa
  ReconciliationMatch ||--o{ ReconciliationItem : agrupa
  BankMovement ||--o{ ReconciliationItem : informa
  Settlement o|--o{ ReconciliationItem : alvo_liquidacao
  ManagerialFact o|--o{ ReconciliationItem : alvo_fato
  ManagerialFact ||--o{ AllocationSplit : rateia
```

Há restrições XOR: cada SettlementAllocation aponta exatamente para uma Charge **ou** um ManagerialFact; cada ReconciliationItem aponta para Settlement **ou** ManagerialFact, além de exatamente um BankMovement. ReconciliationMatch é o agregado da decisão e contém itens; rascunho pode estar vazio, confirmação exige ao menos um item válido. Assim, agrupamentos N:N conservam os montantes de cada correspondência. ReconciliationItem é um detalhamento proposto para o conceito existente de match, não uma tabela já implementada. Uma conciliação direta com fato não exige fabricar uma liquidação.

| Registro | Campos conceituais principais | Relação/invariante |
|---|---|---|
| Obligation | empresa, pagar/receber, contraparte, origem, principal, moeda, competência, condição e versão | 1:N Charge; identidade da obrigação não é hash de documento |
| Charge | obligation_id, sequência, vencimento, principal, ajustes tipados e versão | Saldo em uma data deriva de valores vigentes e alocações confirmadas, descontadas reversões |
| Settlement | empresa, tipo pagamento/recebimento/compensação/reversão, valor, moeda, data, meio e autoridade | Valor disponível controla soma das alocações; compensação pode não ter movimento bancário |
| SettlementAllocation | settlement_id, alvo exclusivo, valor, componentes de ajuste, confirmação e referência de reversão | Quantias positivas por componente com sentido explícito; reverter preserva a original; não ultrapassar saldo/disponibilidade em concorrência |
| BankMovement | conta, identificador externo com origem, data, valor/sentido, moeda, lote/linha e saldo informado quando houver | Observação bancária imutável; descrição semelhante não basta para deduplicar |
| ReconciliationMatch | empresa, itens, regra, alternativas, decisão, estado e versão | Confirmação do grupo e dos itens é atômica; sugerido não altera saldo |
| ReconciliationItem | match_id, bank_movement_id, alvo exclusivo, valor conciliado e moeda | Somatório confirmado por movimento e por alvo não excede disponibilidade; diferença deve ser explícita e moedas incompatíveis não se compensam silenciosamente |
| AllocationSplit | origem, dimensão/ID permitido, valor e versão da regra | Soma dos rateios reconcilia com a origem; divisão residual tem regra explícita |

ManagerialFact é o fato econômico canônico; não deve ser criado novamente para cada projeção de uma obrigação ou liquidação. O comando registra o fato correspondente quando cabível, e cada relatório declara quais tipos e estados utiliza. TransferPair tem duas pernas correlacionadas; documentos e aliases não substituem essas relações.

### Integridade, evolução e decisões de desenho

| ID | Direção proposta | Prova antes de implementar |
|---|---|---|
| E1 | Tenant → várias empresas; workspace N:N empresas; comando com empresa explícita | Caso permitido e negado em busca, documento, revisão e financeiro |
| E2 | Party única por identidade no tenant; Company e papéis distintos | Sociedade, estabelecimento e sócia com evidências diferentes sem fusão automática |
| E3 | Charge é a parcela canônica; relações financeiras são tipadas | Parcial, agrupamento, match direto com fato e reversão sem duplicidade |
| E4 | Centavos inteiros em BRL e Decimal para precisão intermediária | Reconciliar baseline/DTO/schema, arredondamento e rateio sem float |
| E5 | Configuração limitada por módulo | Campo extra válido, campo inválido e novo ciclo de vida que exige evolução de código |
| E6 | Fontes multiorigem e versões aceitas preservadas | Fato manual/CSV funciona sem PDF; reprocessamento não muda fechamento histórico |

Essas decisões tornam o desenho revisável; não são migrations aplicadas. [Comandos e fluxos](flows.md) · Estados.
