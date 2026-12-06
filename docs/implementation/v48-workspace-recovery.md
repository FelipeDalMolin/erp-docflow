# Continuidade da v47 na candidata v48

Referência: Issue #131 / PR #132. Base visual e funcional: v47
`be4418ffb5c0b47b0111091b2ec836aa0a5fb7f6`.

A primeira interface v48 substituiu rotinas já construídas por telas menores.
O usuário rejeitou essa regressão. A disponibilidade técnica e os testes de API
anteriores não provaram continuidade funcional nem aceite da evolução.

## Recuperação implementada

| Rotina | Comportamento recuperado | Autoridade dos dados |
|---|---|---|
| Home | Pendências, calendário e visão geral no mesmo espaço | Empresas, tarefas, previsões, parcelas e movimentos da API |
| Calendário | Mês, ano, agenda, intervalo, filtros, dia em detalhe e criação contextual | A data selecionada preenche o formulário; salvar é comando do servidor |
| Visão geral | amCharts 5.22.0, entradas e saídas separadas, saldo ao fundo, slider com duas alças, seleção e exportação | Mesma projeção de movimentos e fontes da planilha |
| Fluxo | Planilha, Lançamentos, Previsto × realizado e Resumo do período | Leitura do banco v48; nenhum livro financeiro no localStorage |
| Planilha | Dia/mês/ano, intervalo livre, contas, grupos recolhíveis, totais nos cabeçalhos e células com origem | Centavos inteiros, sem transformar ausência de saldo em zero |
| Composição | Itens divididos, natureza, competência, classificação/grupo, pessoa, ativo, contrato, parcela e documentos | Migração 0005; rascunho/revisão, versão concorrente, auditoria e soma exata |
| Conciliação | Movimento → baixa → parcelas; pagamentos parciais/agrupados | Relações persistentes; não inventa um rateio par a par entre múltiplas fontes e destinos |
| Acompanhamento | Tarefas por data e com contexto, concluir/reabrir, abrir fontes | Vínculos tipados da tarefa e comando versionado |
| Navegação | Busca geral, + Adicionar, fichas relacionadas e retorno ao período | Rotas e formulários v48 existentes |
| IA documental | Upload/original → leitura assíncrona → revisão → vínculo/reconhecimento explícitos | Pipeline v48 preservado; a classificação de movimento não liquida obrigações |

Os componentes em `apps/web/src/features/workspace-v47` foram reaproveitados do
pacote estável sanitizado e adaptados. `projection.js` traduz somente a leitura;
`bridge.js` liga ações a formulários React. Os comandos continuam em FastAPI,
com PostgreSQL, autorização por empresa, CSRF, idempotência e auditoria.

Os estilos de referência ficam restritos a `.v47-surface`, gerados pelo script
`apps/web/scripts/workspace-styles.mjs`. `public/v47/provenance.json` registra a
origem dos módulos e os hashes antes da adaptação. O fornecedor amCharts local
conserva versão, licença e atribuição. Dados, seed, app bootstrap, histórico
privado da prévia e armazenamento local financeiro não foram transplantados.

## Limites explícitos

- Esta recuperação não equivale ao aceite integral dos módulos planejados.
  As restrições da [matriz da aplicação](v48-application.md) continuam vigentes.
- As fichas de documentos, ativos e contratos usam a implementação persistente
  v48. Não se declara reprodução integral de cada painel exploratório da v47.
- Previsões informadas e recorrências contratuais estão disponíveis. A sugestão
  automática de recorrências a partir do histórico da prévia ainda não está
  integrada ao servidor; não aparece como previsão confirmada.
- A importação conserva movimentos e saldos observados, mas ainda não certifica
  cobertura contínua de todos os extratos. A interface identifica essa lacuna.
  Saldos de referência usam as fontes disponíveis, sem consulta ao banco.
- Não há migração silenciosa dos dados privados da prévia. O acervo operacional
  e os fatos já cadastrados na candidata são preservados.
- Providers externos continuam desativados; OCR e VLM locais conservam os
  limites e o caráter experimental registrados na matriz da aplicação.

## Evidência e critérios de revisão

Os testes de regressão cobrem as quatro visões, navegação à fonte, contexto do
calendário, saldo desconhecido, total consistente entre dia/mês/gráfico,
pagamento parcial e reversão, classificação revisada versus rascunho e
atualização da fila sem reiniciar a interação. Os testes PostgreSQL cobrem
gravação/releitura, idempotência, concorrência, soma exata e ausência de efeito
financeiro da classificação. O drift compara a migração ao esquema congelado.

A conferência visual usa dados de teste isolados, sem escrever fatos na empresa
operacional. Ela complementa os testes com PostgreSQL/S3 e o acervo real já
disponível no ambiente privado; não substitui a validação pelo usuário em seus
dispositivos. Screenshots, documentos, extratos e logs privados não entram no PR.

Antes da troca de release: backup/restauração em base e bucket novos, checagem
dos originais e baseline da v47/shared-dev. Depois: conferir SHA servido,
contagens e preservação, com o mesmo endereço e credenciais. A migração é
aditiva e exclusiva do laboratório v48; main e ambientes estáveis não mudam.

**Estado de produto: recuperação para avaliação, aceite integral pendente.**
CI, disponibilidade, continuidade funcional e aceite humano são provas distintas.
