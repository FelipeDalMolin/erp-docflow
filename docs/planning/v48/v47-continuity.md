# Continuidade funcional: v47 → candidata v48 → alvo revisado

Revisão documental de **06/12/2026**, Issue #131. Base de comparação: v47 `be4418ffb5c0b47b0111091b2ec836aa0a5fb7f6`, fonte original preservada e candidata `019d4069d471`. Esta matriz não declara aceite integral nem altera o runtime.

A recuperação da aparência e a persistência de dados são necessárias, mas não bastam. A v48 precisa conservar as rotinas que já facilitavam a operação, recuperar as que ficaram incompletas e adicionar o [núcleo econômico e gerencial](economic-core.md). O operador não deve aprender a estrutura interna de tabelas, processamento ou providers para cumprir a rotina.

## Como ler a evidência

- **Recuperado com limite:** comportamento presente em código/documentação de recuperação, com aceite integral ainda pendente.
- **Parcial:** parte da rotina existe; falta o comportamento indicado. Não é equivalente à v47.
- **Ausente na candidata:** não integrado no caminho atual; arquivo de referência ou desenho não prova disponibilidade.
- **Evolução real:** serviço da candidata supera a prévia, mas não elimina os requisitos de experiência e rastreabilidade.

Evidência da candidata: [matriz de recuperação](../../implementation/v48-workspace-recovery.md), [limites da aplicação](../../implementation/v48-application.md), [módulos reaproveitados](../../../apps/web/src/features/workspace-v47), [ações adaptadas](../../../apps/web/src/features/v48/WorkspaceActions.tsx). A fonte original da v47 foi inspecionada no checkout local `C:/codex-data/visualizations/2026/11/11/01a1cc82-8f09-75f2-94e6-38300ddcbe73/sites/erp-docflow-preview`; não copiar seu acervo privado para o repositório.

## Matriz de preservação e lacunas

| Rotina/contrato da v47 | Estado observado na candidata | Evidência relevante | Aceite exigido na evolução |
|---|---|---|---|
| Home com pendências, calendário e visão financeira | Recuperado com limite | `Workspace`, `calendar-ui`, `control-model`; matriz de recuperação | Abrir no que precisa de atenção, mostrar próxima ação e retornar ao contexto; contadores explicáveis, sem tarefas duplicadas |
| Calendário por mês/ano/agenda e intervalo livre | Recuperado com limite | `calendar-selection`, `calendar-ui`, `bridge` | Hoje, mês navegado e seleção são distintos; período futuro sem extrato funciona; criação mantém data e conta |
| Fluxo com Planilha, Lançamentos, Previsto × realizado e Resumo | Recuperado com limite | `planning-book-ui`, `workspace-model`, `period-ui` | Quatro visões com o mesmo recorte, contas e critérios; mudar de aba/exportar não muda a consulta |
| Entradas e saídas separadas, saldo ao fundo e slider móvel | Recuperado com limite | `amchart-runtime`, `amchart-model`, amCharts 5.22.0 local | Barras e detalhe usam os mesmos IDs/centavos; slider utilizável no celular; saldo não soma às pilhas |
| Totais nos cabeçalhos e recolhimento independente | Recuperado com limite | `financial-hierarchy-ui`, `planning-book-ui` | Recolher Entradas/Saídas/grupos não altera soma ou filtro; não repetir subtotal por linha |
| Navegação da célula/gráfico até lançamento e fonte | Recuperado com limite | `sheet-navigation`, `chart-navigation-model`, `WorkspaceActions` | Período, conta, filtros e posição preservados ao abrir e voltar; origem real acessível |
| Composição do movimento por itens com natureza/competência/classificação | Evolução real com limite | `MovementClassification`, `classification.py`, migração 0005 | Soma exata, versão concorrente, rascunho fora dos totais confirmados; classificar não baixa parcela nem declara reconhecimento patrimonial |
| Indexador com 68 classificações em 9 grupos, preservando nomes e origem | Ausente na candidata como referência importada | Original `classification-reference.js` e `docs/CLASSIFICACAO-2018.md`; cópia atual exporta `INDEXADOR_CATEGORIES = []` | Recuperar catálogo sanitizado com proveniência, hierarquia e vigência; validar aplicação por empresa; não copiar lançamentos históricos |
| Plano contábil atual importado em CSV, versionado por empresa | Ausente na candidata como fluxo equivalente | Original `accounting-plan-model.js`/UI; atual tem apenas `CategoryInput.account_code` | Importar plano, manter códigos como texto/zeros, sintética/analítica/ativa, vigência e versão; revisar mapeamentos após nova versão |
| Correspondência categoria + natureza + sentido para plano vigente | Parcial: código de conta isolado não equivale ao contrato | Original `accounting-plan-model.js`; schemas atuais | Só contas analíticas ativas da versão correta; referência antiga não vira confirmação contábil; exportação conserva fundamento |
| Planilhas Indexador/Livro Caixa e referências de balanço como modelo | Parcial: princípios preservados, referências não integradas ao catálogo vazio | Original `docs/CLASSIFICACAO-2018.md`, campos de classificação atuais | Tornar rastreável de onde veio cada campo/grupo; distinguir referência histórica de política/plano vigente; não exibir como restaurado antes da importação |
| + Adicionar → Enviar ou Criar, convergindo no mesmo acervo | Parcial: grade atual tem oito operações e upload independente | Original `intake-ui.js`; atual `WorkspaceActions.tsx` | Entrada simples, contexto herdado, proposta da próxima ação; módulos técnicos acessíveis sob demanda |
| Envio no contexto de ativo, contrato, tarefa ou obrigação | Parcial: `Upload` recebe apenas `onClose` no adaptador | Original `intake-ui.js`/`attachContext`; atual `WorkspaceActions` | Herdar empresa, objeto, finalidade e contexto sem refazer cadastro; mostrar vínculo antes de confirmar; retornar ao ponto de origem |
| Criar a partir de contrato e cadastro existente | Parcial: cadastro/recorrência persistem, percurso contextual reduzido | Original `workbook-model.js`/`contractTemplate`; `Registry`, `Finance`, `WorkspaceActions` | Reutilizar partes, ativo, valor/vigência e competência livre; identificar existente versus novo; nunca duplicar cobrança por reabrir formulário |
| Jornada documental com pendência/decisão/próxima ação | Parcial: acervo e revisão reais, experiência fragmentada | Original `document-journey-model.js`/UI; atual `Documents`, `Operations`, `Audit` | Original, observações, candidatos e confirmação na mesma tarefa; processamento técnico não compete com Caixa de entrada |
| Leitura/interpretação na v47 | Era manual/demonstração; candidata oferece evolução real | Original `document-review-model.js` tem `ensureDocumentReviewDemo`/`createManualDocumentReview`; candidata tem worker nativo/OCR/VLM | Não atribuir IA operacional retroativamente à v47; avaliar leitura real separada de resolução contextual e sugestão útil |
| Sugestão documental de entidade/ação | Parcial: extração real não entrega automaticamente proposta contextual | Worker/revisão atuais e [sequência de IA](ai-sequence.md) | Cada caso oferece candidato existente, novo registro justificável ou pendência explícita, com evidência; não exigir digitar de novo tudo o que foi lido |
| Pagamento parcial, grupo de pagamentos e reversão | Evolução real com limites de ergonomia/modelo | `business.settle`, `reverse`, `Finance`, `settlement-model` | Valores explícitos nas fontes/destinos, concorrência, saldo residual e reversão rastreável; N:N não inventa rateio individual |
| Conta bancária preparada para arquivo/API/Open Finance | Configuração exploratória da v47; candidata importa CSV/OFX sem conector | Original `banking-model.js` declara não conectado; atual `banking.py`/`Banking.tsx` | Preservar intenção de integração, descrever capacidades efetivas; conexão real só após descoberta e prova por instituição |
| Conciliação começando pelo extrato | Parcial: importação e destinação manual existem | `Banking.tsx`, `business.py` | Banco como ponto de entrada, candidatos explicados, diferença visível e confirmação em um contexto; ver [integração bancária](banking-integration.md) |
| Saldo conhecido por conta/data-base; ausência não vira zero | Recuperado com limite; cobertura contínua não certificada | `projection.js`, `planning-book-model`, `bank-position-model` | Null explícito para desconhecido; base contábil/disponível/consolidada distinguida; lacunas impedem certeza indevida |
| Aplicações/resgates e saldo consolidado sem duplicação | Parcial: módulos de apresentação reutilizados não provam fonte completa | Original `bank-position-model.js`; projeção atual | Se saldo já inclui aplicação, não somá-la novamente; aplicação desconhecida permanece desconhecida; conexões/arquivos comprovam a base |
| Sugestões por recorrência do histórico | Ausente no caminho v48; previsões informadas continuam disponíveis | `forecast-model.js`: guarda `_v48` retorna previsões persistidas e ignora geração histórica | Restituir propostas com meses completos, fontes, mediana/faixa, decisões e reprogramações; previsão não vira dívida após vencer |
| Acompanhamento de desvios e tarefas sem efeito financeiro | Recuperado com limite | `activities-model`, `control-model`, `TaskStatus`, ações contextuais | Concluir tarefa não baixa obrigação; falta de extrato pede verificar, não declara atraso; mesma tarefa em calendário/lista |
| Exportação com contexto e fontes | Recuperado com limite para fluxo/composição; contábil completa pendente | `settlement-export`, `financial-hierarchy`, plano contábil ausente | Exportar mesma consulta, centavos, IDs, saldos desconhecidos e critérios; composição de conferência não é escrituração contábil pronta |
| Documentos, ativos, pessoas e contratos relacionados | Evolução real com fichas diferentes da prévia | `Registry`, `Documents`, `WorkspaceActions`, links tipados | Navegar pelas relações sem duplicar entidade; distinguir titular, pagador e beneficiário; ativo terá posição/evolução no núcleo, não apenas ficha |

Os estados acima são constatações de leitura de código e documentação da candidata, não uma nova bateria de testes do produto nem aceite visual integral. Testes antigos da recuperação demonstram seu escopo original; os novos contratos exigem casos próprios quando implementados.

## As referências não podem desaparecer nem virar regra automática

Há três camadas distintas: **Indexador gerencial**, **modelo do Livro Caixa** e **plano contábil vigente**. O primeiro organiza classificações; o segundo orienta dimensões, composição e conferência; o terceiro é uma estrutura atual por empresa/versão que exige correspondências revisadas. O arquivo histórico conter referências a balanço não comprova que esses códigos estão vigentes hoje.

A recuperação deve trazer nomes, grupos, campos e proveniência sanitizados. A aplicação de categorias a novos movimentos é uma proposta baseada no contexto; decisões históricas limitadas a registros específicos não viram regra universal. Regras fiscais/contábeis e relatórios patrimoniais dependerão das políticas e fontes válidas do [núcleo econômico](economic-core.md), sem apresentar uma categoria de caixa como saldo patrimonial.

## Roteiro de aceite pelo trabalho real

1. **Preparar uma empresa e um período autorizados.** Usar uma cópia isolada com extratos e documentos reais preservados. Registrar baseline da v47, estado da candidata e critérios; não transformar dados operacionais em seed público.
2. **Começar pelo extrato.** Conferir conta, cobertura, saldo e uma ocorrência; receber candidatos, vincular evidências e destinar os valores. Voltar ao fluxo e conferir a mesma ocorrência, sem redigitação ou mudança de recorte.
3. **Começar por documento/contrato.** Receber fonte no contexto, ler, ver proposta, conferir existente versus novo e registrar efeito permitido. Demonstrar por que uma extração sem sugestão ainda é pendência de produto.
4. **Acompanhar trabalho e posição financeira.** Encontrar vencimentos, saldo residual, tarefa e documento faltante; concluir tarefa sem produzir baixa; navegar por calendário e ver a mesma consulta na planilha/gráfico/exportação.
5. **Conferir classificação e análise.** Recuperar referências, revisar plano vigente e acompanhar caixa, resultado e posições conforme cobertura/modelo. Mostrar o que não pode ser calculado ainda, em vez de preencher com zero ou aproximação silenciosa.
6. **Repetir no Windows e celular.** Acesso fixo, leitura legível, decisão contextual, retorno e persistência após nova sessão. Testar estados vazios, ambíguos e incompletos; não apenas um percurso perfeito com dados inventados.

O aceite registra observações e lacunas por linha desta matriz. Preservação da v47 significa comportamento comprovado, não somente arquivos copiados. O alvo é menos trabalho para o operador, com mais contexto, rastreabilidade e controle econômico; qualquer módulo novo deve justificar a tarefa que facilita.
