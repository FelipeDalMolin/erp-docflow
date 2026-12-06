# Núcleo econômico e gerencial da v48

> **Desenho proposto, revisto em 06/12/2026 sob a #131.** A revisão reorganiza o planejamento; não aplica migrations nem atesta essas capacidades no candidato servido em `019d4069d471`. A fundação técnica C0 e o [estado implementado](../../implementation/v48-application.md) têm escopos distintos deste modelo.

## O que o ERP deve ajudar a administrar

A primeira pergunta do produto é **o que precisa ser feito, por quem, até quando e com qual efeito sobre o negócio**. Documentos, cadastros, extratos e IA sustentam essa resposta. O operador deve encontrar a próxima ação, uma proposta preenchida quando houver evidência suficiente e a consequência da confirmação na mesma jornada.

O núcleo econômico conecta a atividade do negócio a cinco perspectivas que não podem ser confundidas: resultado por competência, compromissos e direitos, caixa, posição patrimonial e planejamento. Uma compra pode aumentar um ativo e uma dívida, produzir pagamentos em outras datas e apropriações ao resultado ao longo do uso. Receber dinheiro de um financiamento aumenta caixa e dívida; não é receita operacional. Uma obrigação de pagar, isoladamente, não determina a natureza de despesa.

A orientação gerencial considera operação, liquidez, capital de giro, investimento e financiamento. É uma decisão de arquitetura do DocFlow, não uma afirmação de que um autor de finanças prescreveu estas classes de software. As definições de indicadores, fontes e condições de cobertura ficam no [contrato de análises](analytics-rag.md).

A experiência de entrada é o [V48-RC01: exemplos reais, entendimento revisável e trabalho sugerido](guided-start.md). O núcleo descrito aqui sustenta essa ajuda desde o primeiro uso; sua complexidade interna não deve virar exigência de configuração antecipada para o operador.

## O modelo central e sua autoridade

**EconomicOperation** reúne uma ocorrência de negócio e sua finalidade: aquisição, prestação/consumo de serviço, locação, financiamento, transferência, adiantamento, ajuste ou outro tipo implementado e validado. **EconomicItem** decompõe essa ocorrência em componentes com natureza, datas, valores e dimensões próprias. São nomes lógicos propostos: antes de criar tabelas, o desenho deve ser reconciliado com o domínio e o schema existentes.

**ManagerialFact continua sendo a autoridade sobre um efeito econômico confirmado.** Operação e item organizam contexto e causalidade; não são um segundo livro de fatos a somar nos relatórios. Um item pode produzir vários fatos de naturezas ou períodos distintos, como aquisição patrimonial e apropriações posteriores. Cada fato tem identidade estável, tipo de efeito, data de referência, regra, fonte e comando de origem. Uma obrigação, uma baixa, uma conciliação e três relatórios não autorizam quatro cópias do mesmo fato.

| Conceito | Pergunta a que responde | Autoridade / limite |
|---|---|---|
| EconomicOperation / EconomicItem | O que aconteceu e quais componentes precisam de tratamento distinto? | M7 coordena efeitos financeiros; M5/M6/M8/M9 conservam seus próprios agregados e validações |
| ManagerialFact | Qual efeito foi reconhecido, quando e sob qual política? | Fato confirmado canônico; correção por sucessão/reversão, não edição silenciosa do histórico |
| RecognitionPlan / RecognitionOccurrence | Em quais períodos e condições um item será apropriado? | Programação é intenção; cada ocorrência executada produz um fato uma única vez |
| Obligation / Charge | O que é devido, a quem e em quais vencimentos? | Compromisso e parcela; não equivalem a despesa/receita nem a saída/entrada bancária |
| Settlement / SettlementAllocation | Quanto foi liquidado e contra quais parcelas ou fatos? | Liquidação e alocação confirmadas; parcial, agrupada, compensada ou revertida |
| BankMovement / ReconciliationItem | O que o banco informou e a que efeito corresponde? | Observação bancária preservada e correspondência com montantes explícitos |
| Asset / AssetEvent / AssetBookPosition | Que recurso/direito é administrado e como sua posição evoluiu? | Cadastro, eventos aceitos e posição derivada por base/política/período |
| LoanAgreement / LoanScheduleComponent | Que dívida financeira existe e como se separam principal e encargos? | Condições aceitas e cronograma; prestação não é uma única categoria de despesa |
| Task / ForecastEntry | O que precisa ser feito ou ainda se espera que aconteça? | Responsável, prazo, contexto e cenário; não criam realização por mudança de status |
| ReportRun / ReportSnapshot | Que visão foi calculada com qual cobertura? | Projeção reproduzível; nunca uma autoridade concorrente para fatos e saldos |

```mermaid
flowchart TB
  WORK["Rotina do negocio: objetivo, prazo e responsavel"] --> OP["Operacao e itens economicos"]
  DOC["Documento, cadastro ou registro manual"] --> PRO["Proposta contextual e evidencias"]
  BANK["Extrato: movimentos e saldos informados"] --> PRO
  PRO --> DEC["Uma revisao dos efeitos e confirmacao autorizada"]
  DEC --> OP
  OP --> FACT["Fatos confirmados por natureza e periodo"]
  OP --> DUE["Obrigacoes e parcelas quando cabiveis"]
  OP --> ASSET["Eventos de ativos e dividas"]
  DUE --> SET["Liquidacoes e alocacoes"]
  BANK --> REC["Conciliacao com montantes explicitos"]
  SET --> REC
  FACT --> VIEW["Resultado, caixa, capital de giro e patrimonio"]
  ASSET --> VIEW
  REC --> VIEW
  TASK["Tarefas e cenarios identificados"] --> WORK
  TASK --> VIEW
```

As setas representam relações e casos de uso, não uma sequência obrigatória de telas. Uma confirmação pode coordenar decisão documental, operação, fatos e vínculos no mesmo caso de uso, mostrando os efeitos ao operador antes da gravação. Comandos externos ou resultados assíncronos mantêm estados pendentes explícitos.

## Componentes da operação e datas que não se substituem

Cada EconomicItem confirmado declara empresa beneficiária/responsável pelo efeito, natureza implementada, contraparte quando aplicável, moeda, montante em unidades mínimas, quantidade/taxa com precisão explícita quando necessária, dimensões válidas e fontes. Seu estado distingue proposta, confirmação e sucessão/reversão; cancelamento de rascunho não apaga um fato já reconhecido. A tabela de tipos delimita combinações admissíveis, sem exigir campos sem sentido para todos os itens.

| Dimensão temporal | Uso |
|---|---|
| Ocorrência e documento | Quando o negócio ocorreu e quando a fonte foi emitida/recebida; não provam por si a competência |
| Reconhecimento / competência | Quando e por que o efeito integra uma base gerencial ou contábil definida |
| Intervalo de prestação ou benefício | Base para apropriação ao longo do tempo, quando aplicável |
| Vencimento | Prazo de uma Charge; pode divergir da competência e do pagamento |
| Liquidação e data bancária | Evento financeiro confirmado e observação do banco; eventual diferença fica reconciliável |
| Vigência da política / classificação | Regra e versão usadas no momento relevante |
| Registro e conhecimento | Quando o sistema conheceu e confirmou a informação; necessários para reconstruir um fechamento |
| Data de corte / cenário | Limite da consulta e versão de previsão, explicitamente separados do realizado |

Uma conta recorrente não deve ser reconhecida em cada mês pela simples repetição de um PDF ou pela data do pagamento. O cronograma aceito e a evidência do período determinam a proposta; o comando verifica ocorrência anterior, versão e cobertura. Valores estimados permanecem estimados.

## Relações financeiras e conservação de valores

- Uma operação contém um ou mais itens. Cada fato confirmado pertence a um item no modelo alvo; registros legados só recebem essa ligação após uma correspondência verificável, preservando sua origem.
- Item e obrigação podem se relacionar N:N por **ObligationComposition**, com montante e natureza: uma cobrança agrega componentes, e um item pode ter mais de um compromisso. Isso evita repetir o valor integral do item em cada parcela.
- Uma obrigação contém uma ou mais Charges. **SettlementAllocation** liga uma liquidação a uma Charge ou a um ManagerialFact permitido pelo tipo, com alvo exclusivo e sem fabricar uma obrigação para toda tarifa ou movimento.
- Liquidações e parcelas formam N:N por alocações. A confirmação conserva disponibilidades na mesma base, impede excesso em concorrência e distingue principal extinto, juros, multa, desconto, retenção, arredondamento e caixa aplicado.
- **ReconciliationMatch / ReconciliationItem** conciliam N:N movimentos bancários e liquidações/fatos. Montantes por correspondência são explícitos. A soma de um grupo não permite deduzir um vínculo individual arbitrário.
- Classificação/rateio pertencem ao item ou efeito designado pela regra e têm versão. **AllocationSplit** de um fato deve conservar o montante da base rateada; o residual segue regra publicada. Não manter dois rateios autoritativos concorrentes para a mesma base.

**Importar banco não exige reconhecer a operação.** BankMovement e BalanceObservation podem existir com natureza econômica ainda não identificada. A posição de caixa observada usa essas fontes e informa o que está sem classificação/conciliação; não fabrica EconomicItem nem obrigação para aceitar o extrato. Quando o contexto for confirmado, item/fato e conciliação referenciam o mesmo efeito de caixa. A projeção identifica essa linhagem e não soma novamente o movimento com o fato correspondente. A exigência de item aplica-se ao fato econômico confirmado no modelo alvo, não à observação bancária bruta.

SettlementAllocation com alvo ManagerialFact é ampliação proposta e exige tipo elegível; a candidata possui alocação settlement→charge. Essa ampliação não pode contornar parcela existente nem ser descrita como já disponível.

**Caixa aplicado e principal extinto são grandezas distintas.** Em uma liquidação monetária, cada alocação explicita principal extinto (P), acréscimos (A), desconto concedido/obtido (D), retenção (R) e caixa aplicado (C), com convenção de sinal publicada. No caso simples da política, C = P + A − D − R; arredondamentos são componentes identificados, e ajustes já registrados não são adicionados de novo. A soma de C é limitada pelo caixa disponível da liquidação e é a base conciliável com o banco. A soma de P reduz o principal da parcela; acréscimos/abatimentos conciliam suas próprias bases. Uma retenção exige natureza, evidência e posição/destino correspondente: não é caixa pago nem diferença apagada. Compensação sem banco usa disponibilidade e bases não monetárias próprias. Estorno/reversão devolve cada componente à sua base original.

Os componentes monetários têm magnitude e sentido/natureza explícitos; contratos evitam misturar valores assinados e positivos sem normalização. BRL usa centavos inteiros. Taxas, quantidades, câmbio e cálculos intermediários usam decimal com escala e arredondamento declarados. Moedas diferentes nunca se somam ou compensam silenciosamente; câmbio exige taxa, fonte, data, regra e efeito de diferença identificados.

A identidade idempotente usa origem e comando/ocorrência estáveis. Hash do arquivo identifica bytes, não a identidade econômica de uma dívida. Uma fatura e seu comprovante podem evidenciar a mesma operação; duas prestações de mesmo valor podem ser ocorrências diferentes.

## Ativos: cadastro, uso e evolução patrimonial

M5 responde pela identidade, direitos, situação e ciclo do ativo; M7 responde pelos efeitos econômicos e M9 pelas políticas/mapeamentos da base adotada. Administrar um imóvel não prova propriedade, e o nome de uma pasta ou o valor de uma nota não determina o saldo patrimonial.

| Objeto proposto | Relação / conteúdo mínimo | Controle necessário |
|---|---|---|
| Asset | Identidade, classe, empresa administradora e atributos tipados | Cadastro pode existir sem valor contábil conhecido |
| AssetRight | Ativo, titular/beneficiário, tipo de direito, participação e vigência | Direito e administração separados, com evidência; sem inferir domínio jurídico |
| AssetEvent | Ativo, tipo, data, decisão, fontes e referências aos fatos correspondentes | Aquisição, disponibilidade para uso, melhoria, transferência, depreciação/amortização aplicável, ajuste, alienação e baixa têm tipos e condições próprios |
| AssetMeasurementPolicyVersion | Base gerencial/contábil, classe, método, vida útil, residual, vigência e aprovação | Parâmetros dependem da política aplicável e da evidência; IA pode propor, não publicar |
| AssetBookPosition | Ativo, base, data de corte, custo, ajustes, apropriações acumuladas, baixas e valor líquido | Projeção derivada de posição inicial aceita e eventos; cobertura e lacunas visíveis |
| AssetFactLink | Evento e fato(s) que o suportam, com papel e montante | Liga a mesma consequência econômica; não cria um segundo lançamento por exibi-la na ficha |

A sequência prevista é cadastro e evidência → proposta de tratamento → confirmação da operação → evento patrimonial e fatos correspondentes → apropriações elegíveis → consulta por corte. Gastos com um ativo podem ser manutenção, melhoria capitalizável ou outro efeito conforme política e evidência; o vínculo ao ativo não decide o tratamento.

“Amortização” exige contexto: amortizar principal de financiamento reduz dívida; amortização de intangível, quando aplicável, distribui consumo de um recurso. A baixa de uma parcela é liquidação; a baixa patrimonial é outro evento. A interface deve usar nomes claros e mostrar a consequência relevante.

Na alienação, separar preço/recebível, liquidação, baixa da posição do ativo e eventual resultado da alienação. Reverter um evento preserva o original e verifica dependências posteriores, alocações e período fechado; não basta trocar um status.

## Financiamento, bancos e empresa beneficiária

**LoanAgreement** tem partes, moeda, condições, versões, desembolsos e cronograma. **LoanScheduleComponent** discrimina principal, juros, tarifas, tributos e outros encargos permitidos por ocorrência. Estimativa contratual, encargo incorrido e valor efetivamente pago permanecem distinguíveis. Receber crédito e liquidar prestação não devem inflar receita e despesa pelo montante total.

**BankAccount.ownerParty** identifica a titularidade bancária conhecida. A empresa beneficiária ou responsável pelo efeito fica na operação/item. Pagamento em uma conta por despesa de outra empresa exige confirmação explícita da natureza e das relações entre empresas; não gera automaticamente mútuo, aporte, retirada ou reembolso. As duas posições, quando aplicáveis, usam comandos correlacionados e autorização de cada empresa.

A integração com banco é parte do núcleo operacional: importar ou sincronizar extrato, conferir cobertura e saldo, propor correspondências e tratar diferenças. O extrato é a origem principal da realização de caixa; o comprovante complementa a investigação. Conector automático só é considerado disponível com mecanismo, autorização, cobertura, reconexão e operação comprovados. A [arquitetura bancária](banking-integration.md) distingue o importador existente dos conectores propostos.

## Classificação sólida, adaptação limitada ao negócio

A flexibilidade vem de configuração com significado controlado, não de permitir que cada negócio invente todas as entidades e regras.

| Fica definido no domínio | Pode variar por empresa, com versão e validação |
|---|---|
| Operação, item, fato, parcela, liquidação, alocação, evento patrimonial e suas invariantes | Tipos admitidos, parâmetros de políticas, calendários e formas de recorrência implementadas |
| Diferença entre resultado, dívida/direito, caixa, patrimônio e previsão | Hierarquia de ManagerialCategory, CostCenter, ativos e dimensões permitidas |
| Conservação monetária, autorização e efeito de reversões | Limiares de revisão, sugestões, roteamento IA e critérios de correspondência dentro de contratos definidos |
| Separação de classificação gerencial e contabilização | AccountingPlanVersion / AccountingMapping, vigência, condições e justificativas |
| Fontes, datas, rastreabilidade e corte | Templates, campos complementares tipados e termos da operação |

O Indexador e as planilhas usados na v47 são referências a reconciliar, não material a descartar. O catálogo operacional, a apresentação gerencial e o plano vigente da contabilidade têm funções distintas. Um código histórico não deve virar automaticamente conta contábil vigente. Publicar um mapeamento inclui origem, condição, vigência, versão e tratamento das lacunas.

Uma mudança de categoria ou centro não pode transformar uma transferência em receita, nem dispensar a confirmação de um evento. Uma nova necessidade que muda ciclo de vida, autoridade ou efeito monetário exige evolução explícita do domínio; não cabe em campo livre ou prompt.

## Obrigações, tarefas e previsões no trabalho diário

**Task** registra responsável, prazo, estado, prioridade, finalidade e relações de contexto tipadas: operação, parcela, documento, ativo, contrato ou ocorrência de conciliação admitidos. Pode existir sem PDF ou valor. **TaskCompletionEvidence** registra o que demonstrou conclusão; concluir “conferir uma fatura” não quita a dívida.

**ForecastEntry** pertence a uma empresa e ScenarioVersion, declara período/base temporal, moeda, premissa e origem, e pode referenciar item/contrato/ativo com vigência. Sua conversão cria ou relaciona o registro realizado uma única vez, mantendo a previsão original para comparar. Não é necessário criar obrigação para toda ideia de orçamento.

A Home e a agenda exibem o que vence, o que falta, quem resolve e a próxima ação. A Caixa de entrada reúne pendências que exigem decisão; o detalhe técnico de processamento fica disponível quando ajuda a resolver uma falha. Um operador não precisa conhecer nomes de agregados nem executar quatro confirmações para uma decisão de negócio. Ver [operação assistida](assisted-operation.md).

## Como o núcleo sustenta relatórios sem prometer cobertura inexistente

| Visão pretendida | Fonte autoritativa / condição mínima | Quando incompleta |
|---|---|---|
| Caixa e posição bancária | Movimentos/saldos por conta, cobertura do extrato, transferências e conciliação identificadas | Mostrar conta/período sem cobertura; filtro gerencial não recalcula saldo bancário |
| Compromissos e capital de giro operacional | Direitos/dívidas e vencimentos, alocações, estoques e demais componentes exigidos pela definição adotada | Exibir apenas componentes cobertos; não chamar uma carteira parcial de necessidade total de capital de giro |
| Resultado por competência | Fatos de reconhecimento/apropriação válidos, classificação, políticas e cobertura do período | Resumo parcial de fatos; soma de obrigações não é DRE completa |
| Evolução patrimonial gerencial | Posições iniciais aceitas, eventos e medições consistentes por base | Mostrar ativos cobertos, ausências e estimativas; cadastro de ativos não é balanço |
| Balanço patrimonial | Base contábil completa e consistente, com saldos de abertura, contas, movimentos/ajustes e fechamento, **ou integração contábil explícita que forneça essa base** | Não publicar um balanço completo derivado apenas de PDFs, contas a pagar e extratos |
| Indicadores e BI | Contrato de métrica: população, fórmula, temporalidade, dimensões, versão, fonte e cobertura | Omitir ou qualificar métrica sem denominador/base; desconhecido não é zero |

Se houver um livro contábil próprio no futuro, partidas balanceadas, contas, competência, controles e integração terão desenho e validação específicos. O atual ManagerialFact não deve ser apresentado como substituto já suficiente desse livro. A alternativa de integração precisa reconciliar saldos, plano, versões, empresas e períodos; um campo account_code no cadastro não a implementa.

Fechamento fixa a população, as políticas, os mapeamentos, as exceções aprovadas e as versões de relatórios. Uma fonte tardia ou política nova gera pendência/ajuste e eventual reabertura autorizada com nova versão. O relatório anteriormente fechado continua reproduzível.

## Papel de IA, RAG e BI nesse desenho

A IA documental transforma fontes em observações; o resolvedor de contexto busca cadastros e registros permitidos; a política do módulo valida uma proposta de ação. Quando não houver base suficiente, a proposta explica o que falta e indica a próxima ação. “Leitura concluída” não pode ser confundido com “operação sugerida” ou “efeito confirmado”.

RAG recupera trechos, regras e registros autorizados para fundamentar uma resposta ou proposta. O contexto tem escopo, vigência e referências. BI consulta os fatos e posições estruturados com contrato de métrica. A explicação pode usar IA, mas saldo, classificação publicada, confirmação de liquidação e fechamento não dependem de uma resposta textual do modelo. Providers local e externo obedecem ao mesmo limite de autoridade e à política de envio de dados.

## Situação observada e sequência de evolução

| Tema | Candidato de referência | Desenho necessário |
|---|---|---|
| Reconhecimento | Fatos cash/recognition e reconhecimento agregado da obrigação | Tipos de efeito, itens, políticas de apropriação e separação resultado/patrimônio/financiamento |
| Patrimônio | Cadastro e vínculos | Eventos, posições por base, direitos, medições e ligação ao mesmo fato canônico |
| Classificação | Cadastro e classificação da candidata com cobertura parcial da v47 | Reconciliar Indexador, hierarquia, plano importado e mapeamentos versionados |
| Bancos | Importação CSV/OFX e match/alocação em escopo limitado | Cobertura/saldos explícitos, montantes por correspondência, exceções e conectores comprovados |
| Assistência | Extração/revisão e comandos disponíveis com lacunas de contexto | Propostas úteis e uma jornada que informe efeitos e próxima ação |
| Relatórios | Resumo de entradas/saídas e recognition/cash | Contratos de métricas e cobertura; não renomear o resumo atual como DRE/balanço |

A ordem proposta é: reconciliar o modelo e a continuidade v47 → restaurar classificações/fontes → concluir jornada bancária e propostas contextuais → aprofundar reconhecimento e ciclo de ativos/financiamentos → demonstrativos conforme cobertura. Cada entrega deve fechar uma rotina do operador, com regressão do que existia e sem trocar o site estável por um esqueleto de telas.

## Casos de aceite com o trabalho real

Os casos abaixo são roteiros qualitativos a selecionar no acervo real autorizado do Movimento e nos extratos/planilhas de referência. Não afirmam que todos os eventos existam nesse acervo. Ausência de um tipo é lacuna de cobertura do aceite; caso fictício pode exercitar código, mas não comprova aderência à rotina real. Originais e valores privados ficam fora do GitHub.

| Seleção real, quando disponível | O que demonstrar |
|---|---|
| Conta recorrente e movimento de pagamento | Contexto preenchido, período/ativo/empresa corretos, proposta verificável, confirmação e conciliação sem duplicar reconhecimento |
| Cobrança com pagamento parcial/agrupado e diferença | Conservação de principal/encargos/desconto, saldo remanescente e correspondências monetárias explícitas |
| Compra ou melhoria de ativo | Distinção entre evidência, tratamento proposto, aquisição/uso e apropriações; sem reconhecer patrimônio só pelo PDF |
| Extrato com transferência e tarifa | Duas pernas quando disponíveis, pendência quando faltar uma, tarifa com natureza própria e saldo bancário preservado |
| Contrato/cronograma de financiamento | Principal separado dos encargos e do efeito de caixa; cronograma revisável e liquidações rastreáveis |
| Rotina de fechamento e entrega à contabilidade | Mapeamentos do período, lacunas, responsável e pacote reproduzível; ajuste tardio não altera snapshot passado |
| Tarefa/previsão sem documento | Registro acessível na Home, prazo e responsável, sem criar realização financeira artificial |

A evidência de cada aceite identifica IDs internos, versões, comandos, estados e resultado esperado/observado em registro privado. O relatório público contém apenas cobertura, lacunas e referências técnicas não sensíveis.

[Entidades e cardinalidades](entities.md) · [Responsabilidades dos módulos](modules.md) · [Fundação técnica C0](core.md)
