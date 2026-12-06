# Fundação técnica C0 da v48

> **Proposta revista em 06/12/2026 sob a #131.** Evolui o desenho #122/#121; não aplica migrations nem atesta cobertura integral na candidata.


O centro funcional do produto é o [núcleo econômico e gerencial](economic-core.md): ajudar a cumprir obrigações e tarefas, entender operações, controlar caixa, resultado e patrimônio e recuperar suas fontes. **C0 é a fundação técnica que sustenta esse núcleo**, não a sua definição de negócio.

C0 reúne mecanismos que todos os módulos respeitam. Ele não concentra cadastros nem cálculos particulares. Valores, permissões, versões, decisões e evidências mantêm o mesmo significado nas jornadas. A operação pode coordenar vários módulos em uma ação compreensível ao operador, sem transformar essas fronteiras internas em etapas obrigatórias de interface.

| Serviço transversal | Contrato e entidades de apoio | Invariante e aplicação |
|---|---|---|
| Identidade e escopo | Tenant, User, Membership, RoleGrant, Workspace e WorkspaceCompany | Tenant isola dados; empresa define a operação; workspace organiza a navegação. O servidor valida a combinação, inclusive buscas e downloads |
| Tipos básicos | IDs opacos, MoneyMinor, Currency, LocalDate, Instant, Period e Version | Montantes persistidos/projetados em centavos inteiros para BRL; taxas e quantidades fracionárias usam precisão decimal explícita antes do arredondamento |
| Comandos e concorrência | CommandContext, IdempotencyRecord, expected_version e transação | Repetição com mesmo payload retorna o mesmo efeito; payload divergente ou versão obsoleta gera conflito; lock e constraints protegem agregados concorrentes |
| Evidência e auditoria | EvidenceRef, AuditEvent, correlation_id e causa | Registrar fonte/versão/localizador e autor. Logs técnicos contêm IDs; leitura de evidência continua sujeita a acesso |
| Configuração por módulo | ModulePolicyVersion e schemas específicos | Publicar apenas campos, parâmetros, tabelas de decisão e relações permitidos; alteração estrutural segue contrato/código |
| Trabalho assíncrono | OutboxEvent, job durável, lease e política de recursos | Transação associa efeito e evento; reentrega é esperada; consumidor idempotente. Inferência não ocupa a requisição de upload |
| Projeções e recuperação | Evento versionado, cursor, snapshot de relatório e backup conjunto | Consulta pode ser reconstruída; decisão e original são preservados; restauração verifica banco e objetos correlacionados |

Nomes novos são lógicos e propostos. Antes da migration, reconciliar com o baseline oficial e evitar classes/tabelas duplicadas. O baseline gerencial usa `Decimal`; a v48 propõe centavos inteiros nos valores monetários em BRL, preservando precisão decimal onde a operação exige. Essa correspondência precisa constar no contrato e na migration, sem converter valores com float.

```mermaid
flowchart TB
  UI["Telas por tarefa e empresa"] --> API["Comandos e consultas da API"]
  API --> CORE["C0: escopo, tipos, versao e idempotencia"]
  CORE --> BIZ["Operacoes e efeitos economicos nos modulos de negocio"]
  BIZ --> TX["PostgreSQL e outbox transacional"]
  BIZ --> FILE["Porta de originais e derivados"]
  TX --> WORK["Worker com lease e orcamento"]
  WORK --> AI["IA documental por capacidade"]
  AI --> PRO["Propostas e evidencias"]
  PRO --> REVIEW["Revisao e decisao autorizada"]
  REVIEW --> API
  TX --> READ["Projecoes e relatorios por corte"]
  READ --> UI
```

### Regra de comunicação entre módulos

O dono do agregado valida e grava seu estado. Outro módulo usa um caso de uso/comando ou consulta tipada; não altera a tabela alheia. No monólito, uma operação que precisa ser atômica pode coordenar comandos dos donos na mesma transação PostgreSQL. Efeitos externos são confirmados por etapas e reconciliados, nunca presumidos atômicos com o banco. Eventos alimentam fila e projeções; não transportam autoridade de acesso.

Confirmar alocações exige ler/atualizar versões de settlement e parcelas, impedir excesso agregado em concorrência e gravar efeitos/causas juntos. Limites comparam a mesma base: caixa aplicado contra disponibilidade monetária, principal extinto contra principal da parcela, ajustes e retenções em componentes próprios; principal bruto não é comparado indiscriminadamente com caixa líquido. Um envelope genérico de comando não elimina validações de domínio. `EntityLink` serve ao vínculo documental; operação-item-fato, obrigação-parcela, liquidação-alocação, evento patrimonial e transferência usam relações próprias. EconomicOperation/EconomicItem organizam contexto; ManagerialFact permanece canônico para os efeitos confirmados. Projeções de caixa, resultado e patrimônio não podem produzir cópias desses efeitos.

O contrato de confirmação explicita quais efeitos serão produzidos e quais continuarão pendentes. A transação preserva a decisão e seus efeitos internos; chamada a banco, envio à contabilidade ou inferência externa não é tratada como efeito já concluído. O processamento técnico pode terminar sem proposta de negócio elegível e deve expor o motivo, não uma falsa confirmação.

### Escopo proposto para empresa e workspace

Um tenant pode conter várias empresas administradas. Cada comando de negócio tem uma empresa explícita; operações entre empresas exigem comandos correlacionados e autorização em cada lado. Workspaces podem reunir empresas por uma relação N:N, mas não concedem permissão automaticamente. A empresa é um papel administrado de uma pessoa jurídica; estabelecimentos e contrapartes conservam identidades próprias. Documento recebido tem empresa responsável e acessos explícitos; mencionar outra pessoa jurídica não o compartilha com ela.

Essas cardinalidades são a proposta desta revisão e precisam ser reconciliadas com o schema antes da implementação. Um primeiro roteiro pode recortar uma empresa, mas isso não autoriza remover o suporte existente a empresas nem adiar a distinção entre titular da conta e beneficiário. O aceite inclui isolamento e um caso entre empresas quando a rotina real selecionada o exigir.
