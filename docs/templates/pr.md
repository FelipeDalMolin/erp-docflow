# Objetivo

Descrever o objetivo do Pull Request e a Issue/Slice que ele atende.

## Alterações

- Alteração 1
- Alteração 2
- Alteração 3

## Fora de escopo

- Item fora de escopo 1
- Item fora de escopo 2

## Documentação afetada

Documentos criados ou alterados:

- `docs/...`

Documentos avaliados e mantidos sem alteração:

- `docs/...`

## ADRs / decisões

ADRs relacionados:

- ADR-000X

Novo ADR necessário? Selecionar exatamente uma:

- [ ] Não
- [ ] Sim, explicar:

Decisões relevantes:

- Decisão 1
- Decisão 2

## Validação

Preencher o [registro obrigatório de execução](../project/MODELO_OPERACIONAL_DO_PROJETO.md#evidência-de-execução) ou vincular a evidência identificada. Para verificações que compartilham o ambiente, informar uma vez data/fuso, estação de origem, host executor, shell ou runtime, diretório, fonte/revisão e alvo.

| Critério | Comando ou passos | Esperado | Observado ou bloqueio | Conclusão e pendência |
|---|---|---|---|---|
| <critério da issue> | <comando reproduzível> | <resultado previsto> | <saída, erro ou link> | <alcance e condição de retomada, se aplicável> |

Resultado: selecionar exatamente uma:

- [ ] Passou
- [ ] Não aplicável, justificar:
- [ ] Falhou, justificar:

## Riscos e observações

- Risco ou observação 1
- Risco ou observação 2

## Checklist de revisão

- [ ] O PR referencia a Issue correta.
- [ ] O escopo da Issue foi respeitado.
- [ ] O fora de escopo foi mantido.
- [ ] O registro permite reproduzir as verificações da issue, localizar o executor e distinguir o resultado observado das etapas pendentes.
- [ ] A documentação afetada foi atualizada ou avaliada.
- [ ] ADRs e rastreabilidade foram considerados quando aplicável.
- [ ] Nenhum secret, deploy, automerge ou merge automático foi criado.
- [ ] O PR está pequeno e revisável.
- [ ] Capacidades planejadas não foram apresentadas como implementadas.

## Issues relacionadas

- Closes #<numero>

## Follow-up / próximas issues

- #<numero> — <descrição>

## Decisão de continuidade do Codex

Selecionar exatamente uma e manter as demais desmarcadas:

- [ ] `CONTINUE` — próximo slice elegível:
- [ ] `AWAIT_DEPENDENCY` — dependência:
- [ ] `CHECKPOINT` — decisão/orientação necessária:
- [ ] `STOP` — envelope encerrado ou sem candidato:

Referência ao envelope:

- <Epic/Issue e estado>

Fato observado:

- <evidência>

Condição de retomada:

- <condição objetiva ou não aplicável>

Esta decisão não faz merge do PR nem move automaticamente a Issue para `Done`.

## Merge

Este PR deve aguardar revisão humana. Não usar merge automático.
