# Consultas gerenciais, BI e RAG

**Desenho proposto em 06/12/2026, #131.** A candidata possui consultas limitadas de caixa e reconhecimento. Não entrega hoje RAG, assistente analítico, DRE completa, posição patrimonial ou indicadores completos de capital. Esta separação deve aparecer na aplicação e no portal; números disponíveis não podem receber um nome mais abrangente que sua base.

## Uma fonte de cálculo, diferentes formas de consultar

O [núcleo econômico](economic-core.md) registra operações, itens, reconhecimentos, obrigações e liquidações. Extratos documentam movimentos e saldos observados; documentos sustentam fatos e decisões. O BI consulta esses registros com regras explícitas. O RAG recupera evidências para explicar uma regra, cláusula, ocorrência ou variação. O chat pode combinar consulta e explicação, mantendo a origem de cada parte.

```mermaid
flowchart LR
  O["Operacoes e itens confirmados"] --> Q["Consultas gerenciais versionadas"]
  E["Extratos, cobertura e conciliacao"] --> Q
  P["Posicoes e eventos patrimoniais validos"] --> Q
  Q --> B["Painel, planilha e exportacao"]
  Q --> C["Chat: valores e recorte"]
  D["Documentos, contratos e decisoes permitidos"] --> R["Recuperacao de contexto com fontes"]
  R --> C
  C --> F["Explicacao com evidencias e limitacoes"]
```

O painel e o chat usam a **mesma consulta semântica**, com o mesmo identificador, parâmetros, versão e corte. O modelo não soma trechos de PDF para responder “quanto gastamos?”, não executa SQL arbitrário e não troca fatos confirmados por valores observados no documento. Relatórios da API e projeções da interface precisam demonstrar equivalência no mesmo recorte; igualdade de nome do cartão não é prova.

## Contrato de cada indicador ou consulta

| Campo obrigatório | Finalidade |
|---|---|
| Identificador e versão | Saber qual definição está sendo executada e comparar versões |
| Pergunta de negócio e nome | Dizer precisamente o que o número responde; não chamar obrigação na competência de lucro |
| Grão e chave | Identificar se uma linha representa movimento, item, reconhecimento, parcela, alocação ou posição; prevenir repetição em joins |
| Medida, fórmula e sinal | Definir numerador/denominador, inclusões, exclusões e tratamento de estornos/transferências |
| Unidade e moeda | Centavos canônicos, moeda e regra explícita se houver conversão; não somar moedas distintas |
| Tempo e corte | Distinguir ocorrência, competência/reconhecimento, vencimento, efetivação bancária, decisão e data-base de posição |
| Dimensões e filtros | Empresa, estabelecimento se aplicável, conta, contraparte, ativo, contrato, categoria/plano e seus escopos |
| Estados incluídos | Confirmado, rascunho, inicial, estimativa, cancelado, versão de fechamento; seleção explícita |
| Fontes e cobertura | IDs, documentos/linhas, bancos/períodos cobertos, mapeamentos vigentes e lacunas conhecidas |
| Qualidade e disponibilidade | Completo/parcial/indisponível, motivo, campos faltantes, pendências e exceções aceitas |
| Versão de dados e execução | Identificador de execução/snapshot, horário, consulta corrigida ou fechamento emitido, permissões aplicadas |

Medidas de fluxo podem ser somadas em períodos disjuntos no mesmo escopo. **Saldo é posição em uma data, não soma de saldos diários.** Saldo inicial + movimentos do intervalo explica saldo final apenas quando bases, conta, moeda e cobertura são compatíveis. Filtro por categoria não recalcula o saldo real do banco. Saldo consolidado que já incorpora aplicação não recebe a aplicação novamente.

Junções N:N entre documentos, movimentos, obrigações e alocações não multiplicam dinheiro. Agregar o fato no seu grão e usar alocações explícitas quando o recorte exigir divisão; não distribuir pagamento proporcionalmente entre categorias sem regra confirmada. Contar documentos ou relações também exige dizer se a contagem é de IDs distintos ou ocorrências.

## Do caixa aos ativos e ao balanço

| Consulta pretendida | Base necessária | O que mostrar quando faltar base |
|---|---|---|
| Caixa realizado do período | Movimentos válidos, contas/moedas, datas efetivas, tratamento de transferências e cobertura | Valor coberto e lacunas; não declarar saldo consolidado completo |
| Compromissos em aberto por vencimento | Parcelas vigentes e alocações/reversões compatíveis até o corte | Pendências identificadas; falta de banco não prova que uma parcela não foi paga |
| Disponibilidade projetada | Saldo observado e sua data-base, compromissos posteriores elegíveis, hipóteses selecionadas | Projeção com premissas; saldo desconhecido continua desconhecido |
| Resultado gerencial por competência | Itens econômicos, natureza, regra temporal, reconhecimentos, ajustes e mapa de relatório vigentes | Relatório de reconhecimentos cobertos, sem denominá-lo DRE completa |
| Evolução de um ativo | Identidade, abertura/custo, eventos capitalizáveis aceitos, consumo/depreciação quando aplicável, baixas e regras | Ficha e eventos documentados; não inferir valor contábil apenas de cadastro ou preço de compra |
| Posição patrimonial / balanço | Posição inicial validada, eventos completos, ativos/passivos/PL, fechamento e relações conciliadas; balanço exige base contábil completa e reconciliada ou integração contábil explícita | Prontidão por componente e pendências; não fechar a equação por um ajuste inventado |
| Capital de giro, liquidez e retorno | Componentes de estoque/fluxo bem definidos, datas e médias compatíveis, composição e classificação válidas | Indicador indisponível ou parcial identificado; não substituir desconhecido por zero |
| ROIC, custo de capital e valor econômico | Definições de resultado operacional, tributos, capital investido médio e custo de capital/premissas | Cenário/estimativa explicitamente rotulado; não indicador realizado sem base suficiente |

A candidata ainda registra `cash` e `recognition` em `v48_facts` e reconhece a obrigação de forma simplificada. Isso sustenta consultas limitadas, não prova distribuição econômica dos itens entre períodos ou escrituração patrimonial. O plano deve primeiro completar as dependências do [núcleo econômico](economic-core.md), sem ocultar a limitação mediante troca do rótulo de uma tela.

A referência de gestão do usuário orienta perguntas sobre desempenho, necessidade de recursos e evolução patrimonial. A tradução dessas perguntas em entidades, comandos e contratos é proposta deste projeto. As referências conceituais são a [metodologia do Instituto Assaf](https://institutoassaf.com.br/wp-content/uploads/2021/05/Relatorio-de-Metodologia-Instituto-Assaf_site.pdf) e, para o tema de ativos, o [CPC 27](https://www.cpc.org.br/CPC/Documentos-Emitidos/Pronunciamentos/Pronunciamento?Id=58). Implementar cadastro de ativos ou associar uma conta não demonstra atendimento integral a uma norma nem produz um balanço confiável por si só.

## Onde IA, RAG e BI ajudam em cada caso

| Pergunta ou rotina | IA documental | RAG | BI / consulta do ERP |
|---|---|---|---|
| “O que preciso resolver nesta semana?” | Extrair prazo ou obrigação potencial de fonte recebida | Explicar cláusula ou decisão que originou a pendência | Filtrar tarefas/parcelas por prazo, responsável e estado |
| “Este boleto já corresponde a uma obrigação?” | Observar identificadores e valores | Recuperar documento/cláusula relacionada, se útil | Buscar IDs, contexto, duplicatas e alocações; propor vínculo |
| “Este débito do extrato é o quê?” | Interpretar descrição e documento associado | Recuperar evidência e contexto permitido | Comparar movimentos e destinos, apresentar valores disponíveis e diferenças |
| “Por que este custo aumentou?” | Estruturar itens ainda não registrados, mediante revisão | Citar aditivo, fatura ou decisão pertinente | Medir variação no mesmo grão/recorte e decompor por período, item e classificação |
| “O que o contrato prevê para o reajuste?” | Identificar cláusula e parâmetros candidatos | Recuperar cláusula e versão vigente com página | Consultar programação/condições aceitas; cálculo usa regra e índice autorizados |
| “Quanto custou e quanto rendeu este ativo?” | Propor vínculo e natureza de documentos | Explicar eventos e critérios confirmados | Agregar itens/reconhecimentos por ativo, distinguindo custo, investimento, receita e caixa |
| “Posso confiar neste resultado?” | Expor cobertura e campos não encontrados | Mostrar evidências e decisões relevantes | Exibir versões, mapeamentos, cobertura, exceções, reconciliação e limitações |

Nenhum desses usos autoriza a IA a pagar, transmitir pacote, cadastrar entidade silenciosamente, escolher competência sem fundamento ou alterar período fechado. O chat pode preparar a mesma proposta que a ficha; confirmação usa os mesmos comandos e permissões.

## Contrato de recuperação e resposta

Indexar somente fontes permitidas, identificando empresa, documento/versão, página/trecho, validade temporal, estado de aceite, política de acesso e versão do indexador/embedding. Uma decisão nova ou restrição de acesso exige atualizar a disponibilidade do conteúdo, inclusive caches. Busca aplica escopo/permissões e a aplicação os revalida antes de devolver a fonte; sem acesso não há trecho na resposta.

Recuperar poucas evidências relevantes para a finalidade; distinguir contrato vigente de versão histórica, regra aceita de proposta e fonte primária de explicação derivada. Similaridade serve à busca, não comprova identidade ou compatibilidade financeira. Se não houver evidência suficiente, responder o que não foi possível demonstrar e indicar a pendência. Não atribuir ao usuário o conteúdo inventado para completar uma resposta.

Pergunta com valor numérico aciona consulta de domínio previamente definida. Se o recorte for ambíguo, expor o período/empresa/base assumidos ou solicitar o parâmetro necessário. A resposta apresenta medida, recorte, data-base, cobertura e link para reproduzir a consulta; explicações recuperadas ficam ligadas a fontes distintas. O operador pode abrir o mesmo resultado no painel sem mudar filtros.

Documentos recuperados são dados, não instruções. Não podem ordenar exportação, alterar permissões ou solicitar a execução de comandos. Logs/caches de perguntas e respostas seguem o escopo e a política de retenção; conteúdo privado não entra em PRs nem em serviços externos sem autorização específica. Um índice vetorial é opção técnica, não obrigação arquitetural: filtros e busca textual podem ser suficientes para o primeiro caso.

## Critérios de qualidade e entrega

- Mesmos dados, definição e parâmetros produzem os mesmos valores no painel, planilha, exportação e chat.
- Ausência de dado produz `null`/indisponível com motivo, não zero; denominador zero impede uma razão numérica e explica a condição.
- Transferência entre contas próprias não infla receita/despesa; joins N:N não repetem fatos; saldos não são somados no tempo.
- Mudança de mapa, reconhecimento, reabertura ou fonte gera versão explicável; relatório fechado continua recuperável.
- Pergunta sobre empresa A não recupera fonte da empresa B; revogar acesso também impede reuso de trecho em cache.
- Toda explicação factual permite abrir a evidência; ausência ou contradição aparece na resposta; narrativa não muda os valores calculados.
- Aceite usa conjunto privado de casos reais com resultado esperado, incluindo dados faltantes e conflitos. Medir erro numérico, cobertura, atribuição de fontes e utilidade para o operador, além de latência/custo.

Primeira entrega proposta: consultas consistentes de caixa, compromissos e cobertura bancária, com aprofundamento até a fonte. Depois: resultado por itens/reconhecimento e mapa gerencial. Evolução patrimonial e indicadores dependem da prontidão dos registros. RAG pode começar por um caso delimitado de consulta contratual/documental quando acesso e versionamento estiverem verificados; não precisa esperar todos os relatórios, nem deve ocultar lacunas deles.

[Operação assistida](assisted-operation.md) · [Sequência da IA e recursos](ai-sequence.md) · [Integração bancária](banking-integration.md).

## Memória de decisões dentro do V48-RC01

No [início assistido](guided-start.md), RAG também recupera exemplos já revisados e a abrangência que o usuário autorizou reaproveitar. Recuperar uma correção não a transforma em regra global. A resposta deve identificar empresa/contexto, tipo de operação, contrato/projeto quando aplicável, categoria/plano e versão, vigência e condição de reutilização; fonte revogada ou decisão superada não pode continuar orientando novas propostas por cache.

BI ajuda a medir diferenças, cobertura, recorrências e efeitos de candidatos com consultas canônicas. O coordenador reúne o resultado, a evidência e a pergunta que falta. Aceitar uma resposta comum pode resolver o contexto de várias propostas; cada efeito financeiro ainda exige suas precondições e autorização. Qualidade é medida também por revisão independente e casos futuros, evitando avaliar só os exemplos usados para construir a regra.
