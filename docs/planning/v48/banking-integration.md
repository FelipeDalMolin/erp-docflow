# Extratos, bancos e conciliação no núcleo da v48

Revisão de desenho: **06/12/2026**, Issue #131. Este documento especifica o alvo e registra a lacuna da candidata `019d4069d471`; não declara conector bancário, cobertura contínua nem conciliação assistida já entregues. A revisão é documental, sem alteração dos ambientes v47/shared-dev ou dos fatos financeiros.

## O papel do banco

O extrato é a entrada principal para conferir o que entrou e saiu. Ele fornece evidência financeira, mas não explica sozinho a natureza econômica de cada movimento. O operador deve conseguir começar pelo banco, ver sugestões fundamentadas e resolver a ocorrência no mesmo contexto: vincular uma obrigação, registrar uma tarifa, identificar uma transferência, reconhecer um adiantamento ou deixar uma diferença para investigar.

Isso alimenta o [núcleo econômico](economic-core.md): operação e itens, obrigações, liquidações, fatos gerenciais e posições patrimoniais. Uma transferência, um aporte ou uma compra de ativo não se torna receita/despesa só porque aparece como entrada/saída. Uma leitura de documento não prova o pagamento; o comprovante pode apoiar o vínculo ao movimento efetivamente observado.

## O que existe e o que falta

Evidência: [parser e importação](../../../apps/api/src/erp_docflow_api/v48/banking.py), [comandos financeiros](../../../apps/api/src/erp_docflow_api/v48/business.py), [schemas](../../../apps/api/src/erp_docflow_api/v48/schemas.py), [interface bancária](../../../apps/web/src/features/v48/Banking.tsx).

| Capacidade | Candidata atual | Limite que o desenho deve resolver |
|---|---|---|
| Conta | Nome, código do banco e par saldo inicial/data-base; escopo por empresa | Não representa titular, modalidade, moeda, consentimento nem capacidade efetiva de conexão |
| Arquivo | Até 20 MiB; UTF-8 com BOM ou CP1252; hash e original preservados no storage | Não há homologação genérica de qualquer layout ou de todo arquivo chamado OFX/CSV |
| CSV | Detecta `;` ou `,`; procura cabeçalho nas primeiras 50 linhas; Data e Valor ou Débito/Crédito; Descrição/Histórico/Lançamento, Saldo e ID/FITID opcionais | Valores em padrão brasileiro; saldo anterior é ignorado como movimento, sem virar uma observação de abertura estruturada; moeda e período declarado não são extraídos |
| OFX | Reconhece blocos STMTTRN fechados, DTPOSTED, TRNAMT, FITID obrigatório, MEMO/NAME; data pelos primeiros oito dígitos | Não interpreta moeda, conta/instituição declaradas, fuso horário, intervalo do extrato nem LEDGERBAL/BALAMT; não presume todos os dialetos OFX |
| Preview | Mostra linhas, erros, duplicados e conflitos; exclusões inválidas exigem confirmação | Não certifica equação de saldos, cobertura e autenticidade do titular; exclusão não equivale a período completo |
| Identidade | Hash do arquivo por empresa/conta; ID externo por conta; fallback CSV usa conteúdo + número da ocorrência | Ordem e sobreposição de arquivos sem ID podem ser ambíguas; identificador repetido com conteúdo diferente bloqueia confirmação, mas não há revisão de correções do banco |
| Confirmação | Revalida IDs, preserva origem, cria movimentos e fatos de caixa; rejeita períodos fechados | Importar não classifica natureza, não reconhece obrigação e não baixa parcelas automaticamente |
| Conciliação | Liquidação com várias parcelas e movimentos, saldos disponíveis, pagamentos parciais, reversão, isolamento e locks | Seleção manual; não há motor de candidatos; o consumo dos movimentos segue ordem dos IDs, sem montantes escolhidos por fonte e sem prova de rateio individual movimento/parcela |
| Transferência | Duas contas distintas, movimentos opostos e iguais, ainda não utilizados; registro separado | Ainda não cobre tarifas separadas, perna faltante, câmbio nem relações entre empresas |
| Saldo e cobertura | Saldo inicial informado e saldos de linhas quando presentes; projeção distingue desconhecido | Não há certificado de continuidade dos extratos; uma última linha ou arquivo importado não prova saldo atualizado |
| Conexão com banco | Nenhuma rotina de consulta automática implementada | A configuração de bancos da v47 era preparação/rascunho, não conexão ativa; parâmetros pesquisados em 2026-11-12 precisam de nova descoberta |

A disponibilidade de APIs em um portal de banco não comprova habilitação da conta, contrato, modalidade, certificado, parceiro ou acesso de produção. Essas condições serão verificadas na etapa de conectores; o planejamento não promete um banco conectado antes dessa prova.

## Entidades e autoridade

Estes nomes especializam o [modelo de entidades](entities.md); não criam um segundo livro financeiro nem um catálogo aberto de efeitos.

| Entidade lógica | Papel, relações e origem | Estado |
|---|---|---|
| `BankAccount` | Conta, instituição, titular (`ownerParty`), empresa responsável, modalidade e moeda; pode atender operações de beneficiário diferente apenas com vínculo econômico explícito | Evoluir `v48_accounts` |
| `StatementImport` | Recepção de arquivo ou lote normalizado: hash, storage, conta declarada/conferida, parser/versão, intervalos, erros, confirmações, exclusões motivadas | Evoluir `v48_imports` |
| `RawStatementLine` | Linha/bloco/payload original, ordinal, cabeçalho, IDs da fonte e resultado do parsing; relaciona-se ao lote e às versões normalizadas | Hoje embutida em JSON; ampliar sem impor desde já tabela nova |
| `BankMovement` | Evidência normalizada de movimento efetivado, com data bancária, valor assinado em unidade monetária mínima, moeda, ID bancário e origem | Evoluir `v48_movements`; nunca reescrever silenciosamente |
| `BalanceObservation` | Valor observado, data/hora e base: contábil/disponível/consolidado ou outra declarada pelo banco; conta/moeda e fonte | Proposta; não é movimento nem patrimônio automaticamente |
| `StatementCoverage` | Intervalo pedido, recebido e verificado, páginas/partes, gaps, limite atingido, exclusões e equação de saldos | Proposta; cobertura conhecida não deriva apenas de min/max de movimentos |
| `ReconciliationMatch` / `ReconciliationItem` | Grupo e itens com montantes explícitos ligando movimento a `Settlement` ou a `ManagerialFact`, alvo exclusivo; fundamento, autor, versão e reversão | Evoluir relações atuais `v48_matches` e regras, sem duplicar efeitos |
| `Settlement` / `SettlementAllocation` | Liquidação e destinação em `Charge` na candidata; no alvo, parcela ou `ManagerialFact` elegível, com alvo exclusivo e sem contornar uma parcela existente; origem bancária separada | Já existem em `v48_settlements`/`v48_allocations`; ampliar componentes e alvo permitido conforme o contrato canônico |
| `BankConnection`, `SyncRun`, `BankConsent` | Conector/capacidades, execução/páginas/cursor e consentimento quando aplicável; segredos referenciados no servidor | Propostas condicionadas à descoberta e ao desenho de credenciais |

Um lançamento pode aparecer em vários arquivos sobrepostos, mantendo uma identidade de movimento e várias evidências de origem. Uma correção externa terá versão/relacionamento de substituição ou estorno explícito e revisão dos efeitos dependentes, preservando o original. O esquema físico e a migração são decisões futuras; este planejamento não renomeia tabelas em produção.

## Importação por arquivo: contrato de confiança

1. **Receber no contexto da conta.** Preservar bytes e hash, registrar quem/quando/origem e distinguir conta escolhida da conta informada pelo arquivo. Divergência de conta, titular ou moeda exige conferência antes de efeitos.
2. **Ler com perfil verificável.** Mostrar layout e versão do leitor, encoding, delimitador, colunas, sinais, moeda, datas de lançamento/valor e fuso quando fornecido. Uma data sem horário permanece data bancária; não inventar UTC ou hora. Valores ambíguos não viram centavos por tentativa silenciosa.
3. **Comparar origem e normalização.** Preview lado a lado, com linha/bloco/página, valores originais, valor interpretado, ID externo e motivo de rejeição. PDF/OCR entra como evidência documental e tabela candidata; exige conferência e não recebe confiança de OFX apenas pelo formato exportado.
4. **Verificar saldos e extensão.** Registrar abertura, encerramento, base do saldo e intervalo declarado; comparar às movimentações efetivadas. Distinguir período sem movimentos de período sem extrato e arquivos completos de recortes.
5. **Resolver repetição/correções.** Mostrar novos, já conhecidos, repetidos legítimos, ambíguos e dados corrigidos. As decisões ficam ligadas às fontes. Nunca descartar duas operações reais apenas porque data, valor e descrição coincidem.
6. **Confirmar o lote.** Transação idempotente, concorrência verificada, erros/exclusões visíveis. Efeitos: incorporar evidência e caixa; nenhuma baixa/classificação econômica implícita. O estado de cobertura pode permanecer incompleto mesmo com lote confirmado.
7. **Abrir a conferência operacional.** Novos movimentos aparecem com candidatos e próxima ação. A conta mostra até quando há dados verificados; importar não encerra sozinho o trabalho.

Para uma conta, moeda e base de saldo compatíveis:

```text
saldo final observado − saldo inicial observado
    = soma dos movimentos efetivados no intervalo correspondente

diferença = saldo final observado − saldo inicial observado − soma dos movimentos
```

Diferença zero é uma evidência de consistência, não prova isolada de completude. Paginação incompleta, saldos com bases diferentes, itens pendentes ou exclusões invalidam a conclusão de cobertura verificada. Não criar lançamento de ajuste para forçar a equação a fechar. Mostrar diferença e fonte para investigação.

### Identidade, sobreposição e correção

- ID externo estável: chave com instituição/conector, identidade da conta, moeda quando necessária e ID da transação (FITID quando válido). Não usar FITID isolado entre contas ou bancos.
- Reimportação do mesmo arquivo: mesma evidência, sem duplicar movimentos. Arquivos distintos podem comprovar o mesmo movimento.
- Sem ID estável: hash dos campos normalizados ajuda a encontrar candidatos, mas não certifica unicidade. Conservar ordinal, saldo, referências do banco e multiplicidade; sobreposição ambígua exige comparação, nunca supressão silenciosa.
- Nova versão do parser: reprocessar evidências em lote de revisão; não substituir movimentos confirmados com base em um novo hash.
- Banco mudou dados sob o mesmo ID: registrar conflito/correção, diferença e dependências; reversão/retificação aprovada mantém histórico. Não fabricar um novo ID só para contornar a colisão.
- Limites, timeouts e paginação: `SyncRun`/importação distingue completa, parcial, interrompida e com erro. Cursor de sucesso só avança sobre trechos efetivamente persistidos; releitura com sobreposição é idempotente.

## Conciliação assistida centrada no movimento

A tela principal mantém extrato, contexto econômico, documentos e proposta visíveis. Para a rotina comum o operador não precisa visitar cinco módulos. Cabe ao sistema buscar alternativas e explicar: **o que aconteceu, a que se refere, quanto será destinado, o que falta e qual efeito a confirmação terá**.

| Situação | Proposta contextual | Efeito permitido após confirmação |
|---|---|---|
| Pagamento/recebimento de parcela conhecida | Parcela, contraparte, vencimento, principal, evidência e diferença | Criar liquidação e alocação; atualizar saldo da parcela sem repetir caixa |
| Parcela parcialmente paga | Montante utilizado, saldo remanescente e data | Baixa parcial; manter obrigação residual e acompanhamento |
| Movimento sem obrigação prévia | Investigar natureza: tarifa, adiantamento, aporte, aquisição, transferência ou outra operação tipada | Reconhecer operação/fato adequado; não exigir obrigação artificial apenas para retirar pendência |
| Contrato/documento encontrado mas cobrança ausente | Contexto, competência, item econômico e eventual obrigação candidata | Reconhecer somente após conferir existência e efeito; pagar não presume competência |
| Várias parcelas em um pagamento ou vários pagamentos de uma parcela | Grupo, fontes, destinos, montantes e resíduos | N:1, 1:N ou N:N com conservação, sem rateio inventado |
| Transferência própria | Saída e entrada nas contas do mesmo titular econômico, datas, referência e diferença | Vincular pernas; sem receita/despesa; perna ausente permanece pendência explícita |
| Ainda sem explicação suficiente | Dados faltantes, documento necessário e responsável | Manter caixa observado e investigação aberta; não confirmar sugestão fraca |

O ranking começa por identificadores verificáveis — referência bancária, identificador do pagamento, documento, boleto ou contraparte — quando a fonte os oferece. Depois considera sentido, moeda, valor/saldo residual, janela de datas e compatibilidade das partes. Texto aproximado e embeddings podem ampliar a busca, mas não transformam coincidência em vínculo confirmado. Mostrar candidatos concorrentes e por que foram incluídos/excluídos; um score isolado não autoriza baixa.

A IA documental extrai observações e recupera documentos/contratos; RAG localiza evidência permitida da empresa; as regras determinísticas verificam escopo, sinal, disponibilidade, período e conservação. Nenhum provider ganha autoridade para efetivar pagamentos ou fatos por produzir JSON válido. Repetições aprendidas podem melhorar propostas, mantendo versão, amostra e revisão de ambiguidades.

### Montantes, componentes e resíduos

- Cada item de conciliação declara quanto consome de cada movimento. Consumo líquido confirmado nunca excede o disponível; cada alocação nunca excede o saldo da parcela. Aplicam-se locks/versões e idempotência também a confirmações em lote.
- Um grupo N:N comprova fontes e destinos nos montantes registrados; só afirmar uma relação individual movimento→parcela se ela foi explicitamente informada. O grupo não autoriza produzir uma matriz proporcional fictícia.
- Principal, juros, multa, tarifa, desconto, retenção e diferença são componentes separados, com natureza, evidência e efeito. Para quitação: `caixa aplicado = principal extinto + acréscimos − descontos − retenções`, conforme a operação. Retenção só reduz caixa com destino/obrigação própria explícita; não é sinônimo de desconto.
- Saldo não utilizado permanece disponível; parcela não quitada permanece aberta. Limite/tolerância pode sugerir investigação de diferença, nunca apagá-la.
- Compensação sem caixa usa liquidação tipada e fundamento próprio; não inventa extrato. Adiantamento é posição a aplicar, com posterior destinação, não despesa/receita imediata obrigatória.
- Estorno bancário e reversão interna são eventos diferentes: o primeiro é evidência de novo movimento; o segundo desfaz uma decisão. Relacioná-los quando aplicável sem apagar fontes nem duplicar efeito.
- Transferências próprias têm duas pernas. Datas podem divergir; apresentar trânsito até completar. Tarifa é componente independente, não encaixada à força no valor transferido.
- Conta da empresa A pagando item da empresa B exige titular, beneficiário e relação entre empresas explícitos; não inferir mútuo, reembolso ou transferência interna simples.

## Conectores: capacidade comprovada antes da promessa

Primeiro entregar o fluxo por arquivo; depois reutilizar os mesmos contratos de origem, normalização e conciliação com conectores. Um conector não cria um domínio bancário paralelo.

| Descoberta por instituição/produto | Evidência exigida antes de habilitar |
|---|---|
| Elegibilidade da conta | Modalidade, titularidade, instituições e ambientes atendidos; contratação/habilitação verificadas |
| Autenticação/autorização | Método e credenciais no servidor, escopos, expiração, revogação, renovação e consentimento quando aplicável |
| Dados oferecidos | Saldo e sua base, transações efetivadas/pendentes/estornadas, identificadores, moeda, fuso, contraparte, histórico disponível |
| Completude | Paginação, cursores, limites por intervalo, atraso de atualização e comportamento de correções |
| Operação | Retries com backoff e idempotência, limite de chamadas, alerta útil, auditoria, custo e responsável pela renovação |
| Segurança do efeito | Consulta/importação somente; nenhuma iniciação de pagamento/transferência incluída nesta frente |

Cartão, aplicações e câmbio só entram quando a capacidade e o modelo econômico forem definidos. Compras de cartão, fatura e pagamento da fatura não são três despesas; aplicação/resgate e posição de investimento não podem duplicar saldo consolidado. FX mantém moedas/valores originais e taxa/fonte para conversão explicitamente aprovada. A ausência dessas capacidades aparece como cobertura parcial, não como saldo zero.

O desenho pode avaliar API direta e parceiro/Open Finance. Não afirma disponibilidade, condições regulatórias ou compatibilidade comercial atual: verificar documentação oficial e condições do fornecedor na descoberta de cada integração. A pesquisa preparatória da v47 não substitui essa verificação.

### Quatro estados diferentes para o operador

| Pergunta | Estado visível | Não significa |
|---|---|---|
| A conexão responde? | Saúde: conectada, credencial vencida, indisponível | Extrato atualizado ou completo |
| Até quando chegaram dados? | Atualidade: última consulta e data máxima recebida | Continuidade sem gaps |
| Que período foi conferido? | Cobertura por conta/moeda/base, lacunas e partes pendentes | Natureza econômica conhecida |
| O que já foi explicado? | Conciliação: integral, parcial, diferença ou não identificado | Pagamento executado pelo ERP |

Alertas agregam a mesma causa/conta/período e abrem uma ação com responsável e prazo. Repetir falha de sync não cria dezenas de tarefas. Resolver a conexão não encerra automaticamente investigação financeira; concluir tarefa não baixa obrigação. O operador pode adiar com motivo e reencontrar a pendência no contexto.

## Relatórios e acompanhamento

Planilha, gráfico, lista, posição bancária e exportação consultam os mesmos movimentos, recorte de datas, contas, inclusões e estado de cobertura. O saldo bancário não é recalculado por filtro de categoria econômica. Entradas/saídas ficam separadas; saldo e fonte permanecem identificados.

Projeções partem de saldo conhecido com data-base por conta e compromissos residuais válidos posteriores à base. Previsões históricas e cenários ficam separados; falta de extrato não prova inadimplência. Caixa consolidado, DRE e posição patrimonial usam classificações/efeitos distintos e apontam aos mesmos IDs, sem somar fato bancário e liquidação novamente. Ver [IA, RAG e BI](analytics-rag.md).

## Entregas e critérios de aceite

| Ordem | Entrega revisável | Aceite com evidência |
|---|---|---|
| B1 | Arquivos robustos e cobertura | Arquivos reais autorizados, conta conferida, preview até a fonte, saldos explicados, gaps visíveis, reimportação e repetição legítima sem perda/duplicação |
| B2 | Mesa assistida de conciliação | Caso simples em um contexto; candidatos explicados; concorrência e ambiguidade impedem confirmação indevida; parcial, N:N, tarifa, transferência e reversão conservam centavos |
| B3 | Acompanhamento, previsões e análise | Mesma consulta nas visões, data-base por conta, cobertura incompleta explícita, previsões com fontes e decisões preservadas, alertas sem duplicação |
| B4 | Primeiro conector comprovado | Descoberta registrada por instituição, credenciais protegidas, paginação e retomada, intervalo reconciliado com extrato independente, revogação/expiração visíveis; nenhum envio de pagamento |

A sequência é a mesma de [execução incremental](execution.md): B1 corresponde a R2, B2 a R3, B3 a R5 e B4 a R6. O reconhecimento e as posições patrimoniais necessários a cada análise avançam em R4. Relatórios básicos e acompanhamento funcionam com arquivos; não dependem de conector automático. Busca/RAG pode evoluir incrementalmente com os dados e permissões disponíveis, sem bloquear essas entregas.

As invariantes podem usar testes sintéticos isolados. O aceite de produto usa extratos/documentos reais autorizados, com originais preservados e roteiro operador no Windows e celular. Não copiar dados, valores, nomes ou screenshots privados para GitHub. Publicar apenas critérios, resultados agregados sem identificação e referências privadas de evidência. Uma importação bem-sucedida ou teste verde não declara todo mês conciliado.

Critério de encerramento: o operador consegue explicar uma ocorrência a partir do banco, ver seu efeito no controle do negócio e voltar à fonte, preservando as rotinas da [v47](v47-continuity.md). Conector, documento lido e relatório gerado são meios; o aceite é a operação compreensível e verificável.
