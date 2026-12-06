# Operação assistida: menos trabalho para cuidar do negócio

**Desenho proposto em 06/12/2026, #131.** A recuperação de componentes v47 não constitui aceite desta jornada. Ela precisa ser demonstrada no candidato, com casos reais autorizados, sem alterar registros operacionais apenas para produzir evidência de teste.

## Antes da rotina: aprender o contexto com exemplos

O [requisito central V48-RC01](guided-start.md) define a primeira devolutiva: **Recebidos**, **O que entendemos** e **Trabalho sugerido**. O operador pode começar sem organizar previamente todos os arquivos ou preencher todo o cadastro. O sistema apresenta achados e seu alcance; confirmações esclarecem papéis, contas e referências, e alimentam propostas revisáveis.

A rotina abaixo continua depois dessa entrada e também atende quem já conhece o contexto. Um novo lote não reinicia cadastro nem exige repetir perguntas respondidas ainda válidas. Perguntas aparecem quando desbloqueiam uma decisão; dúvidas com a mesma causa podem ser respondidas em conjunto, com operações afetadas e exceções visíveis. A abrangência da resposta não autoriza confirmar todos os efeitos sugeridos.

## O ponto de partida é o trabalho pendente

O ERP deve responder: **o que precisa da minha atenção, até quando, quem cuida disso, o que já sabemos e qual é a próxima ação?** A Home reúne obrigações, recebimentos esperados, tarefas, contratos a revisar e exceções bancárias. Documentos alimentam esse trabalho e permanecem acessíveis como fonte; não são pré-requisito artificial para toda ação administrativa.

Cada pendência tem título de negócio, empresa, responsável, prazo ou indicação de ausência, situação, razão da pendência, registro de origem e próxima ação. Uma atividade sem valor não entra em totais financeiros. Uma previsão não vira compromisso automaticamente. Ausência de extrato é falta de cobertura, não prova de inadimplência. As listas são consultas aos mesmos registros; não criam cópias em Home, Inbox e calendário.

| Área vista pelo operador | Pergunta que resolve | Comportamento esperado |
|---|---|---|
| Home / Obrigações e atividades | O que fazer hoje e o que está por vencer? | Agenda, responsável, prazo, contexto e botão da próxima ação |
| Caixa de entrada | Que informação recebida exige minha decisão? | Revisar divergência, identificar destino, completar cadastro ou reconhecer ocorrência; indicar o motivo |
| Documentos | Onde está a fonte e o que sabemos a partir dela? | Original, versões, observações, vínculos, proposta e decisões na mesma ficha |
| Bancos e conciliação | O que entrou/saiu e ainda precisa de destino ou conferência? | Extrato, cobertura e propostas com acesso direto à obrigação, operação e documento |
| Fluxo de caixa / Planejamento | Qual a disponibilidade observada e o que vem pela frente? | Preservar as quatro visões v47, recorte, fontes e separação entre realizado, compromisso e previsão |
| Ficha de pessoa, ativo ou contrato | O que está relacionado e qual ação está pendente? | Documentos, operações, ocorrências, tarefas e valores com período/qualidade explícitos |
| Caixa e resultado / análises | Como a operação afeta caixa, desempenho e patrimônio? | Consultas do núcleo, cobertura e aprofundamento até o item e a fonte |

**Processamento** passa a apoiar diagnóstico e administração da fila: falhou, faltou cobertura, excedeu orçamento, precisa de nova tentativa. Não duplica a fila de decisões humanas. Um operador vê o efeito útil (“não conseguimos ler esta página; informe o valor ou tente novamente”), sem precisar escolher entre modelos 2B/4B. Configuração e métricas detalhadas permanecem disponíveis para o responsável técnico.

**Histórico de decisões** explica uma mudança já ocorrida: “pagamento destinado”, “vencimento corrigido”, “contrato atualizado”, com ator, horário, antes/depois, fonte e link. `ProcessingRequested` é evento técnico e não deve ocupar o lugar de uma decisão do negócio. O detalhe técnico pode existir na expansão do registro ou na operação da fila. Histórico é consulta, não etapa obrigatória para concluir o trabalho.

## Uma ficha preenchida, com decisão informada

Ao abrir uma entrada, apresentar em conjunto:

1. **O que parece ser:** tipo de ocorrência, pessoa, ativo/contrato, período, valores e possíveis registros existentes. Cada valor distingue observado, derivado, sugerido, confirmado ou informado pelo operador.
2. **De onde veio:** página/trecho ou linha do extrato, versão da fonte, cadastro/regra usados, cobertura e eventuais conflitos.
3. **O que o ERP propõe:** vincular à operação existente, registrar compromisso, dividir itens, aceitar competência, preparar uma tarefa ou deixar pendente. A proposta é editável antes da confirmação.
4. **O que vai acontecer:** lista curta dos efeitos selecionados, valores/parcelas envolvidos e efeitos ainda pendentes. Confirmar somente leitura tem rótulo diferente de confirmar compromisso e destinação.
5. **O que fazer depois:** comprovante de resultado, prazo/atividade seguinte e retorno ao ponto de origem. Uma confirmação coordenada evita quatro percursos de cadastro para um caso simples.

O desenho não pressupõe um catálogo ilimitado de entidades. Pessoas, ativos, contratos, operações, itens, obrigações, movimentos e tarefas têm contratos estáveis. Configuração trata papéis, classificações, aliases, regras de recorrência, templates e mapeamentos com vigência. Estender o núcleo exige mudança explícita de domínio; o modelo não cria tabela, entidade ou regra financeira por interpretação livre.

## Caminhos completos, incluindo exceções

| Situação | O que a ficha mostra | Ação e resultado |
|---|---|---|
| Leitura suficiente e contexto único | Proposta preenchida e fontes; efeitos disponíveis | Conferir/ajustar e confirmar; registrar resultados e próxima ação |
| Dois contratos/pessoas compatíveis | Candidatos com diferença relevante e evidência | Escolher ou deixar pendente; não criar nem fundir entidade silenciosamente |
| Cadastro ausente | Busca realmente executada, escopo e dados mínimos observados | Propor cadastro na ficha, confirmar cadastro e vínculo; conservar campo que continua desconhecido |
| Campo não encontrado | Cobertura lida e ausência identificada | Informar manualmente com autoria, solicitar documento ou criar tarefa |
| Etapa não executada | Motivo concreto: capacidade indisponível, bloqueio, fila ou orçamento | Continuar manualmente ou solicitar execução permitida; não sugerir que a busca deu resultado negativo |
| Arquivo repetido | Documento já existente e ocorrência de recebimento | Abrir registro, registrar ocorrência se distinta; não duplicar dívida |
| Documento diferente para a mesma operação | Operação existente e conflito, se houver | Acrescentar evidência; correção é decisão própria |
| Conflito em um campo | Valor atual, proposta, fonte e efeito dependente | Aceitar o restante elegível e deixar esse efeito pendente; não apagar o trabalho válido |
| Nova tentativa de leitura | Resultado anterior aceito e diferenças da nova proposta | Aplicar somente mudanças conferidas; não reescrever aceite anterior |
| Concorrência ou regra alterada | Registro mudou desde a abertura; diferença concreta | Atualizar a proposta afetada, confirmar novamente; não reaplicar comando financeiro |
| Falha após recebimento | Documento preservado, passos concluídos e pendentes | Retomar pelo mesmo identificador, sem repetir efeito já confirmado |

## O que precisa continuar da v47

| Referência v47 | Requisito de continuidade na v48 |
|---|---|
| `JORNADA-DOCUMENTAL.md` e `document-journey-model.js` | Próxima ação (`nextAction`) com motivo; Inbox encaminha ao registro existente e não duplica a dívida |
| `intake-ui.js` / `workbook-model.js` | Enviar e Criar convergem no acervo, preservando origem; iniciar em contrato, ativo, tarefa ou obrigação herda contexto válido e prepara a ficha |
| `control-model.js` / `activities-model.js` | Pendências, desvios, responsável, prazo, concluir/reabrir tarefa; tarefa concluída não liquida obrigação |
| `calendar-ui.js` / `calendar-selection.js` | Hoje, mês, dia e intervalo são distintos; criação contextual e datas futuras funcionam sem depender de cobertura bancária |
| `planning-book-model.js` | Saldo observado com data-base; ausência é desconhecida, compromisso e previsão são separados; não repetir saldo antigo como saldo atual |
| `forecast-model.js` | Sugestão revisável por recorrência, fontes e cobertura; não converter vencimento em inadimplência ou dívida automaticamente |
| Fluxo / `financial-hierarchy.js` | Planilha, Lançamentos, Previsto × realizado e Resumo do período; Entradas/Saídas separadas, somadas e recolhíveis; itens rateados sem repetir valor integral |
| `accounting-plan-model.js` e Indexador | Classificação gerencial de referência, plano importado versionado e mapa de correspondência são objetos distintos; não substituir tudo por texto livre de conta |
| `captureContext()` / `restoreContext()` | Voltar conserva empresa, conta, intervalo exato, visão, filtros, grupos, seleção válida, painel e rolagem |

Essas referências registram intenção e comportamento de origem. A [recuperação atual](../../implementation/v48-workspace-recovery.md) confirma partes implementadas e lacunas; portar componentes ou ter API disponível não prova equivalência da jornada. Não copiar o armazenamento financeiro do navegador nem o histórico privado para o repositório.

## Aceite pela operação real

O próximo trabalho de produto deve demonstrar, no ambiente privado de ensaio, casos reais selecionados com resultado esperado conferido pelo responsável: cobrança recorrente com contrato existente; documento sem cadastro; fatura e boleto da mesma obrigação; extrato recebido antes da evidência; parcial/agrupado com diferença; tarefa sem documento; correção de leitura aceita; período com cobertura incompleta. Reutilizar o mesmo caso para comparar antes/depois e versões do fluxo.

Para cada caso, registrar sucesso final, decisões exigidas, campos redigitados, tempo de trabalho ativo, passos/trocas de tela, bloqueios, correções, efeitos criados e fontes recuperáveis. O critério é concluir o trabalho corretamente com menor esforço, não apenas concluir OCR ou abrir todas as rotas. Os limites de redução são definidos a partir da medição da v47/candidata, sem inventar porcentagem de ganho.

Aceites mínimos: caso simples concluído na ficha; exceção explica sua próxima ação; repetir comando não duplica; retornar conserva contexto; celular permite ler fonte e confirmar; conclusão de tarefa/revisão não cria baixa; mudança do provider não altera IDs e efeitos aceitos; versões de relatórios permitem explicar o que mudou. Dados, screenshots e resultados privados ficam fora do GitHub; no PR entram contratos, checks e síntese sanitizada.

[Fluxos F01–F06](flows.md) · [Sequência da IA](ai-sequence.md) · [Bancos e extratos](banking-integration.md) · [Consultas, RAG e BI](analytics-rag.md).
