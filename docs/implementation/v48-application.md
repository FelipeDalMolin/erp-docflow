# Aplicação v48 — candidato privado da #131

> **Planejamento revisto em 06/12/2026:** [núcleo econômico, bancos e operação assistida](../planning/v48/README.md). Os novos contratos são direção de evolução. A existência desta documentação não amplia a cobertura implementada descrita abaixo; a candidata ainda exige recuperação funcional v47 e validação das jornadas integradas.


Data: 2026-12-05. Execução autorizada explicitamente pelo usuário na
[Issue #131](https://github.com/FelipeDalMolin/erp-docflow/issues/131).
Este documento descreve o candidato executável. O desenho completo permanece
em [planejamento v48](../planning/v48/README.md); integração na `main`, aceite
humano e publicação no ambiente estável são estados separados.

> **Correção de continuidade (05/12/2026):** a primeira interface foi rejeitada
> pelo usuário por regressão frente à v47. A [recuperação do workspace](v48-workspace-recovery.md)
> documenta os componentes restaurados, sua persistência e as lacunas restantes.
> Disponibilidade técnica não constitui aceite integral da evolução.

## Resultado testável

Aplicação React/FastAPI, PostgreSQL e armazenamento compatível com S3 próprios.
O acervo privado contém 109 ocorrências de documentos reais do Movimento,
preservando os originais. A primeira leitura não criou revisões aceitas,
obrigações, movimentos bancários ou pagamentos.

O modelo define empresas, pessoas, ativos, contratos e objetos financeiros com
relações tipadas. Cadastros, aliases, classificações e condições são dados
configuráveis. Documentos e modelos de IA não podem inventar entidades,
comandos ou regras financeiras. Esta entrega não introduz um catálogo universal
de entidades ou um interpretador de regras arbitrárias.

```mermaid
flowchart LR
  U["Navegador / sessão por SSH"] --> A["API v48 + telas"]
  A --> P["PostgreSQL privado"]
  A --> S["Originais S3 privados"]
  P --> Q["Fila persistente / lease / fencing"]
  Q --> W["Worker / uma capacidade pesada"]
  S --> W
  W --> C["cgroup: texto, OCR ou VLM local"]
  C --> R["Resultado, páginas, sugestões e métricas"]
  R --> P
  P --> H["Revisão humana e vínculos"]
  H --> O["Reconhecimento explícito"]
  B["Extrato com preview"] --> A
  O --> F["Parcelas, alocações e reversões"]
  F --> M["Caixa, competência e fechamento"]
```

## Cobertura das 24 funções planejadas

“Disponível” descreve o caminho entregue, sem ampliar seu escopo ao restante
do módulo planejado. As limitações abaixo fazem parte do candidato.

| ID | Caminho disponível | Limite desta entrega |
|---|---|---|
| 01 | Empresa selecionada, Membership, sessão, CSRF e escopo no servidor | Operador inicial; provisionamento de usuários por operação local, sem tela administrativa completa |
| 02 | Pessoas, organizações, papéis e aliases; ID explícito | Sem fusão automática, estabelecimentos ou resolução probabilística |
| 03 | Upload, retomada idempotente, original em S3, download com SHA-256 | PDF/PNG/JPEG, 20 MiB; primeiro original, sem UI de sucessão documental |
| 04 | PDF de conferência a partir de revisão aceita, no mesmo acervo | Um template versionado; não é comprovante de pagamento |
| 05 | Texto nativo, OCR português, VLM 2B/4B e métricas | OCR/VLM por página; provider externo desativado |
| 06 | Fonte paginada, campos editáveis, decisão e histórico imutável | Finalidade de compreensão documental; demais efeitos são comandos separados |
| 07 | Vínculo confirmado com pessoa, ativo, contrato ou obrigação e fundamento | Seleção humana; candidatos automáticos e comparação lado a lado ainda pendentes |
| 08 | Cadastro de ativo, ficha, fontes e obrigações relacionadas | Sem depreciação, inventário físico ou histórico completo de ocupação |
| 09 | Contrato e aditivo com controle de versão e snapshot | Condições mensais básicas, sem indexadores automáticos |
| 10 | Gerar período explicitamente, sem duplicar o mês após aditivo | Recorrência mensal; sem agendador automático de cobrança |
| 11 | Obrigação manual, documental, contratual ou de previsão e parcelas | Uma obrigação por versão documental; correção do principal não é edição livre |
| 12 | Classificação/rateio da parcela com soma exata em centavos | Dimensão de categoria; múltiplas dimensões e rateio de residual ainda pendentes |
| 13 | CSV brasileiro/OFX, preview, bruto, erros, duplicatas e confirmação | Sem conector bancário; layouts incompatíveis precisam de adapter |
| 14 | Pagamentos parciais, grupos de parcelas e de movimentos, bloqueio concorrente | Compensação informada com fundamento; sem motor de negociação |
| 15 | Destinação do extrato e transferência com duas pernas | Sem matching automático; transferência exige valores opostos iguais |
| 16 | Reversão de liquidação que preserva histórico e libera alocação | Correção de extrato/transferência não implementada; não se apaga fato |
| 17 | Categoria, vigência e conta contábil de referência | Sem workflow de publicação de mapa ou escrituração contábil |
| 18 | Previsões separadas do realizado, conversão única | Conversão simples em uma parcela |
| 19 | Tarefa com documento/contrato, prazo, conclusão/reabertura versionada | Criação manual; sem automação que gere tarefas pela IA |
| 20 | Caixa/competência, entradas/saídas recolhíveis e fontes | Apuração gerencial; sem DRE contábil ou saldo bancário recalculado por categoria |
| 21 | Fechar/reabrir mês, bloquear alterações retroativas, preservar snapshot | Checklist impede movimentos pendentes; não substitui conferência contábil |
| 22 | ZIP com snapshot, fatos CSV e manifesto de hashes | Download gerencial; sem transmissão e sem pacote fiscal regulamentado |
| 23 | Nova interpretação preserva a revisão aceita, seleção por tentativa | Comparação por seleção; sem diff visual simultâneo |
| 24 | Fila, falhas, cancelamento, recuperação de lease e limites medidos | Uma capacidade pesada por vez; sem escala distribuída |

## Código e contratos

- `apps/api/src/erp_docflow_api/v48/`: composição HTTP, autenticação, comandos,
  documentos, storage, importação, processamento, fila e navegação de relações.
- `apps/web/src/features/v48/`: telas operacionais e PDF.js com recursos locais.
- `20261205_0002`: perfil privado e tabelas tipadas; não reescreve a migration
  histórica da #39. Downgrade recusa qualquer tabela v48 preenchida.
- `20261205_0003`: guardas de tenant, origem da revisão e histórico de fechamento.
- `schema_manifest.json`: declarações congeladas para Alembic detectar drift;
  não é reflexão dinâmica usada para aceitar o estado existente do banco.
- A materialização reutiliza o repositório da #39. O candidato persiste a chave
  opaca durante a saga, reidrata essa chave na retomada, impede sua substituição
  e verifica IDs distintos antes da finalização.
- Valores monetários usam inteiros em centavos. A API rejeita floats e booleanos.
  Locks por empresa serializam efeitos financeiros com fechamento; alocações
  conferem o saldo dentro da transação. Idempotência confere comando e payload.

## Validação observada

96 testes de backend passaram, incluindo PostgreSQL/S3 reais em base e bucket
descartáveis, migrations, isolamento, roundtrip de PDF real, revisão, origem,
geração, concorrência, reversão, importação, transferência e fechamento.
14 testes de frontend, lint, typecheck e build passaram.

Navegador: 15 rotas, desktop e celular, duas sessões, PDF efetivamente renderizado,
sem erros de página ou requisições externas. Em outra base privada, a UI enviou
um PDF real, cadastrou contraparte, salvou revisão, gerou PDF, reconheceu uma
obrigação e liquidou parcialmente; o saldo exato persistiu após recarregar.
Essas operações de aceite não foram gravadas na empresa Movimento.

Acervo operacional: 107 leituras nativas concluídas, uma parcial e uma bloqueada
por senha. A página sem texto teve OCR concluído. Execução concluída não é
comprovação de correção semântica da extração.

| Capacidade | Execução observada | Pico agregado do processo e filhos |
|---|---:|---:|
| Texto nativo | até 0,52 s de workload na amostra | até 64,6 MiB |
| OCR português, uma página | 2,77 s | 63,0 MiB |
| Qwen3-VL 2B Q4, uma página | 142,97 s | 2,47 GiB |
| Qwen3-VL 4B Q4, uma página | 228,84 s | 3,98 GiB |

Não são testes de capacidade de produção: uma página por VLM, CPU e configuração
locais fixadas. Os resultados permanecem sugestões sujeitas à revisão. Um job
visual em execução foi cancelado pelo HTTP e terminou cancelado em 2,02 s.

## Limites e continuidade

O candidato usa providers locais. Não há envio de documentos à OpenAI ou a outro
serviço externo. O adapter externo, configuração de chave, consentimento por
finalidade e budgets de API precisam de outra entrega verificável.

O pacote e os relatórios são gerenciais. Segurança de produção, autenticação
corporativa, operação sem sessão do usuário, HA, política de retenção, monitoramento
contínuo e aceite integral dos módulos não são declarados concluídos.

[Operação e acesso](v48-operations.md) ·
[ADR proposto do candidato privado](../adr/0023-private-v48-application-candidate.md).
