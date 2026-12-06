# Checkpoint v48 — desenho, prova de recursos e laboratório privado

**Observação: 05/12/2026, 03:03 BRT (06:03 UTC). Outcome: CHECKPOINT.**
Frente coordenadora [#121](https://github.com/FelipeDalMolin/erp-docflow/issues/121).
Este arquivo é candidato no PR #129; não registra integração em main.

## Objetivo e autorização

A instrução humana de 05/12/2026 autoriza consolidar o Pedido 1 no docflow-host,
criar/reutilizar worktrees graváveis, executar frentes elegíveis e avançar até
um laboratório privado do Pedido 3, preservando v47/shared-dev. O envelope #121
não muda gates de #104/#40–42, não aceita antecipadamente E1–E6, não autoriza
merge automático, privilégios administrativos ou inferência externa com dados reais.

Origem desta execução: chat Codex no Windows, operações no docflow-host via SSH
sob ops. Repositório oficial: FelipeDalMolin/erp-docflow. Não foi criado outro chat.

## Código e estado observado

| Item | Revisão / localização |
|---|---|
| Main canônica preservada | 1739ffbc4da7f3dbf9e55b5c66eabc091a4c0fef |
| Clone de desenvolvimento | docflow-host:/home/ops/Documents/Codex/erp-docflow-dev |
| W0 | erp-docflow-worktrees/v48-design, branch docs/issue-122-v48-design |
| Desenho avaliado antes deste registro | 8935f10ae6a2a79177947fae59d9b3a1d19f81ad, PR #129 |
| W3 | erp-docflow-worktrees/v48-resource-lab, branch spike/issue-123-v48-resource-lab |
| Executor avaliado | 4f125c82f9fc05e97eae935187b60e7cdc986142, PR #130 |

As duas worktrees estão sob /home/ops/Documents/Codex. Branches independentes
da main. Este checkpoint adiciona somente documentação ao candidato W0; o portal
conserva a identidade do desenho avaliado acima. A Issue #122 registra o novo head.
Ambos os PRs permanecem draft, sem merge. Structural CI e Application CI passaram
nos dois SHAs avaliados; a CI deste novo commit documental deve ser conferida
separadamente na PR, sem herdar o resultado do parent.

## Resultados por frente

| Frente | Entrega observada | Limite |
|---|---|---|
| W0 / #122 | Núcleo C0, M1–M11, E1–E6, F01–F06, V48-01–24 e IA documental detalhados | Propostas revisáveis; nenhum contrato aceito alterado |
| W3 / #123 | Executor independente com cgroup v2, classes 4/12 GiB, CPU, timeout, exclusão de jobs e medidas completas | Não é fila/worker do ERP; baseline v1alpha preservado |
| W4 / #126 | 109 ocorrências, 107 conteúdos únicos; descoberta nativa, OCR e VLM 2B/4B locais | Gabarito técnico, sem aceite financeiro, sem promoção de modelo |
| W6 / #124 | Portal privado com 36 capítulos/anexos, busca e 31 diagramas | Somente planejamento/evidências; sem upload, API, banco ou revisão persistente |
| W1/W2/W5/W7 | Dependências e critérios preparados | Produto continua sujeito aos gates e decisões correspondentes |

Núcleo tipado e módulos donos de suas regras; configuração limitada a aliases,
campos complementares, mapeamentos, templates e perfis. Não se criou um editor
universal de entidades/relações/efeitos.

## Verificações e medições

- Recursos: sete testes unitários e sete provas reais passaram, incluindo filhos,
  CPU throttling, IP bloqueado, exit code, timeout, OOM de 64 MiB e concorrência.
  Limites são lidos de volta antes de liberar o processo; cgroup final/inode
  conferidos. Não foi provocado OOM do host.
- Corpus: backup e restauração de 109 cópias conferidos por hash; os 109 originais
  Windows foram novamente comparados sem alterações. Dados/manifest privados
  permanecem fora de Git e do diretório HTTP.
- Nativo: 109 PDFs em 2,87 s, pico do grupo 39,9 MiB; 158 páginas acessíveis,
  uma página sem texto e um arquivo que exige senha. Presença de texto não
  significa extração correta de entidades.
- OCR da página sem texto: 4,09 s e 49,1 MiB. Sem aceite semântico automático.
- VLM Qwen3-VL 2B Q4: 149–185 s/página, cerca de 2,46 GiB. 4B na mesma cobrança:
  260,62 s e 3,96 GiB. CPU com dois threads, contexto 4.096, imagem limitada.
  Cinco chamadas, três documentos; não há taxa de acurácia do acervo.
- Modelos/runtime/configuração/digests e resultados originais estão pinados nos
  relatórios privados. Cada chamada criou um processo; cache do sistema não
  foi esvaziado. Não é benchmark de modelo residente aquecido.
- O 4B recuperou mais itens, mas ambos confundiram cobrança com comprovante.
  Dinheiro literal + normalização estrita corrigem formato, não significado.
  Extração nunca autoriza pagamento ou baixa.
- Dois ensaios 2B tiveram 370/370 probes HTTP legados com sucesso, máximo 25,8 ms.
  Isso não comprova SLA ou concorrência financeira.
- Portal: links/IDs, busca, recarga, zoom, mobile e duas sessões verificadas;
  zero erros de página ou requisições externas observados. Restart passou.
- Preservação: main limpa/mesmo SHA, 99 arquivos v47 iguais por hash e respostas
  HTTP do shared-dev iguais ao baseline. Docker interno não foi inspecionado:
  a sessão não tem essa permissão.

## Artefato e acesso

Index SHA-256: 3ef632074f8917d78bd6495ccc30ff3c7a78712fffd7040ad52965481653d868.

Unidade de usuário docflow-v48-portal.service, escutando apenas 127.0.0.1:5181.
No Windows, túnel SSH permite http://127.0.0.1:15181. Versão servida e todos os
50 arquivos locais foram comparados com o manifesto da release. O ZIP privado
contém somente o dossiê; não contém o corpus. Não publicar seu conteúdo financeiro.

Artefato durável em /home/ops/Documents/Codex/v48-private/portal/releases/,
independente da worktree. /version.json declara product_runtime=false.
Stop/restart restritos a essa unidade. Linger=no: disponibilidade após
logout/reboot depende do gerenciador de usuário/sessão; não é serviço de produção.
Não existe senha de produto porque não foi entregue login/API do ERP.

## Pendências e próximo passo

#104 continua aberta e proíbe início automático de #40. Storage/upload/leitura
seguem #40–42; não há substituto SQLite/filesystem apresentado como implementação.
Revisar E1–E6 e PRs #129/#130; resolver os gates pertinentes antes de implementar
a próxima fatia. Revisão manual, fila durável e domínio financeiro permanecem
pendentes. OpenAI não foi chamado com o acervo; exige decisão de dados/modelo/custo.

Ao retomar: reler #121, #122–128 e #104; conferir branches/SHAs/estado dos PRs e
unidade do portal. Executar somente fatia com condições verificadas; preservar
o caminho manual e demonstrar original recuperável, escopo, persistência,
concorrência e frontend/API na mesma origem quando houver produto.

Persistência remota deste checkpoint: candidata na branch docs/issue-122-v48-design,
vinculada pelo Registro de evolução das Issues. Não há monitor ou sincronização
contínua instalada. O estado da Issue, PR, CI, merge e runtime é verificado
separadamente. Relatórios detalhados permanecem privados no docflow-host.
