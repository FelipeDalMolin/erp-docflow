# ADR Index

Lista dos ADRs existentes. Este mapa reflete decisões registradas em `docs/adr/`; não cria decisões nem autoriza implementação fora da fase correspondente.

| ADR | Título | Status | Data | Decisão curta | Relações principais | Revisão futura |
| --- | --- | --- | --- | --- | --- | --- |
| [ADR-0001](../adr/0001-on-prem-first-cloud-like.md) | On-prem first com práticas cloud-like | Aceito | 2026-06-22 | Operação principal local com práticas cloud-like. | ADR-0002, ADR-0014 | Se cloud/híbrido virar prioridade principal. |
| [ADR-0002](../adr/0002-phase-0-before-product-code.md) | Phase 0 antes de código de produto | Aceito | 2026-06-22 | Phase 0 mínima antes de código de produto. | ADR-0001, ADR-0003, ADR-0005, ADR-0006 | Ao iniciar Phase 1. |
| [ADR-0003](../adr/0003-git-flow-issue-branch-pr-review.md) | Fluxo Git por Issue, branch, PR e revisão | Aceito | 2026-06-22 | Issue → branch → PR → revisão humana → squash merge. | ADR-0002, ADR-0005, ADR-0007 | Se volume/maturidade exigir outro fluxo. |
| [ADR-0004](../adr/0004-local-dev-windows-wsl-vscode.md) | Desenvolvimento local com Windows, WSL e VS Code | Aceito | 2026-06-22 | Windows host + Ubuntu-20.04 WSL + VS Code em WSL. | ADR-0002, ADR-0005, ADR-0008 | Migração WSL ou onprem-lab próprio. |
| [ADR-0005](../adr/0005-controlled-codex-usage.md) | Uso controlado do Codex | Aceito | 2026-06-22 | Codex controlado por Issue, branch, PR e revisão humana. | ADR-0003, ADR-0004, ADR-0006 | Mudança no uso/configuração Codex. |
| [ADR-0006](../adr/0006-adr-and-traceability-governance.md) | Governança de ADRs e rastreabilidade | Aceito | 2026-06-22 | Decisões relevantes viram ADR; mapas mantêm rastreabilidade. | Todos os ADRs | Ao alterar mapas ou regra de ADR. |
| [ADR-0007](../adr/0007-structural-ci-and-branch-protection.md) | CI estrutural antes de branch protection | Aceito com revisão | 2026-06-22 | CI estrutural vem antes de branch protection. | ADR-0002, ADR-0003 | Reavaliado na #37; revisar novamente antes de branch protection. |
| [ADR-0008](../adr/0008-docker-compose-for-local-and-onprem-lab.md) | Docker Compose para local e onprem-lab | Aceito com revisão | 2026-06-22 | Compose como direção futura para local/onprem-lab. | ADR-0004, ADR-0010, ADR-0011, ADR-0014 | Compose local reavaliado na #36/#37; onprem-lab permanece pendente. |
| [ADR-0009](../adr/0009-modular-monolith-initial-architecture.md) | Arquitetura inicial como modular monolith | Aceito com revisão | 2026-06-22 | Modular monolith como direção inicial. | ADR-0001, ADR-0012, ADR-0013, ADR-0016 | Bootstrap reavaliado na #37; revisar após os primeiros módulos de produto. |
| [ADR-0010](../adr/0010-postgresql-primary-relational-database.md) | PostgreSQL como banco relacional principal | Aceito com revisão | 2026-06-22 | PostgreSQL como direção inicial de banco. | ADR-0001, ADR-0008, ADR-0012, ADR-0014 | Antes de schema/migrations. |
| [ADR-0011](../adr/0011-s3-compatible-object-storage-minio.md) | Object storage S3-compatible | Aceito com revisão | 2026-06-22 | S3-compatible; MinIO candidato on-prem. | ADR-0001, ADR-0008, ADR-0012, ADR-0014 | Antes de storage real. |
| [ADR-0012](../adr/0012-document-envelope-ged-core.md) | DocumentEnvelope como núcleo GED | Aceito com revisão | 2026-06-22 | Envelope como identidade/ciclo documental. | ADR-0009, ADR-0010, ADR-0011, ADR-0013, ADR-0016 | Antes das entidades do núcleo GED. |
| [ADR-0013](../adr/0013-human-review-acceptance-and-override.md) | Revisão humana, aceite e override | Aceito com revisão | 2026-06-22 | Decisão humana auditável no GED. | ADR-0012, ADR-0015, ADR-0016 | Antes do workflow de revisão. |
| [ADR-0014](../adr/0014-backup-and-restore-required.md) | Backup e restore obrigatórios | Aceito com revisão | 2026-06-22 | Backup/restore antes de operação on-prem real. | ADR-0001, ADR-0008, ADR-0010, ADR-0011 | Antes de automação/operação contínua. |
| [ADR-0015](../adr/0015-auth-authorization-security-strategy.md) | Estratégia futura de autenticação, autorização e segurança | Proposto | 2026-06-22 | Segurança exige ADR futuro antes da implementação. | ADR-0013, ADR-0016 | Antes de auth/security ou dados reais. |
| [ADR-0016](../adr/0016-capability-based-document-processing-providers.md) | Processamento documental por capabilities e providers | Proposto | 2026-07-10 | Adapters por capability, task graph, routing policy, benchmark e HITL. | ADR-0001, ADR-0009, ADR-0012, ADR-0013, ADR-0015 | Após primeiro perfil/benchmark e antes da Phase 3. |
| [ADR-0017](../adr/0017-codex-continuous-slice-loop.md) | Loop contínuo de slices pelo Codex | Aceito | 2026-07-10 | Plan aprova envelope; Codex puxa slices elegíveis e pede checkpoint em fronteiras reais. | ADR-0003, ADR-0005, ADR-0006, ADR-0007 | Se automação persistente, política de merge ou conflitos exigirem revisão. |
| [ADR-0018](../adr/0018-codex-envelope-lifecycle-and-outcomes.md) | Lifecycle do envelope e outcomes do Codex | Aceito | 2026-07-17 | Envelope tem lifecycle explícito; outcomes são exclusivos e distinguem espera, decisão e encerramento. | ADR-0003, ADR-0005, ADR-0006, ADR-0007, ADR-0017 | Se automação, política de merge ou uso dos outcomes mudar. |
| [ADR-0019](../adr/0019-local-synthetic-s3-compatible-object-storage.md) | Object storage S3-compatible no protótipo local sintético | Aceito com revisão | 2026-08-04 | MinIO OSS somente no protótipo local sintético, isolado e atrás do contrato S3-compatible, com supply chain verificável. | ADR-0011 | Na #40 antes de admitir build concreto; novamente antes de onprem-lab, dado real, produção ou distribuição. |
| [ADR-0020](../adr/0020-main-ruleset-human-review-and-merge.md) | Ruleset, revisão humana e método de merge da main | Aceito | 2026-08-04 | `main-governance` em dois cutovers: checks estritos, conversas resolvidas e squash-only; uma aprovação quando houver segundo Write+. | ADR-0003, ADR-0007, ADR-0017, ADR-0018 | Segundo colaborador Write+; contexto renomeado; mudança de merge/bypass; emergência. |
| [ADR-0021](../adr/0021-shared-dev-and-worktree-ownership.md) | Ownership do shared-dev e isolamento por worktrees | Aceito | 2026-08-04 | Checkout canônico em `main` é o único owner do `shared-dev`; worktrees usam check/rehearsal isolados, com identidade e rollback verificáveis. | ADR-0004, ADR-0008, ADR-0010, ADR-0014 | Cutover; mudança de root/host/runtime; necessidade de recurso compartilhado; lacuna de rollback. |
| [ADR-0022](../adr/0022-living-documentation-and-implementation-traceability.md) | Documentação viva e rastreabilidade da implementação | Proposto | 2026-08-04 | Reservada a decisão sobre fontes, registries, referências, UML e site derivado. | ADR-0006 | Antes das referências de implementação e Documentation CI. |
| [ADR-0023](../adr/0023-private-v48-application-candidate.md) | Candidato privado da aplicação v48 | Proposto | 2026-12-05 | Exercita a autorização específica da #131 em runtime privado, sem merge, cutover ou mudança dos ADRs aceitos. | ADR-0019, ADR-0021, #121, #131 | Antes de aceitação definitiva, produção, ampliação de acesso ou troca do backend S3. |

## Avaliação dos gatilhos na Phase 1

| ADR | Evidência observada | Avaliação | Resultado |
| --- | --- | --- | --- |
| ADR-0004 | WSL pessoal continua documentada com default `~/projetos`; o `app-host` vivo usa Ubuntu 24.04 e root `/srv/apps/erp-docflow` | a diferença é de perfil operacional e ownership, não migração global de toda WSL pessoal | decisão mantida e complementada pelo ADR-0021 |
| ADR-0007 | Structural CI integrado pelo PR #21; CI de aplicação integrada pela #37/PR #98; ADR-0020 aceito | o gatilho de revisão foi atendido e a ordem CI antes de proteção foi preservada; nenhuma proteção foi aplicada pela aceitação documental | decisão complementada pelo ADR-0020; aplicação permanece no Cutover A |
| ADR-0008 | Compose API/web/PostgreSQL integrado; runtime legado ainda nasce de worktree com project name e mounts compartilháveis | Compose continua a direção local, mas ownership, checks descartáveis e cutover exigem guards adicionais | decisão mantida e complementada pelo ADR-0021; onprem-lab continua pendente |
| ADR-0009 | workspace, API de healthcheck, shell web e Compose formam o bootstrap técnico da Phase 1 | não existem módulos de produto, domínio ou processamento; não há evidência que contrarie o modular monolith | decisão mantida; gatilho completo permanece para os primeiros módulos de produto |

A avaliação do ADR-0007 resultou no ADR-0020, que complementa a decisão sem
alterá-la retroativamente. A avaliação conjunta dos ADRs 0004 e 0008 resultou no
ADR-0021, que separa perfis e ownership sem substituir a direção de WSL/Compose.
A avaliação do ADR-0009 não exige decisão nova nem alteração retroativa.

## Observações

- `Aceito com revisão` orienta direção inicial e exige reavaliação na condição registrada.
- `Proposto` não autoriza implementação obrigatória.
- ADR-0015 continua sendo gate para auth, autorização, dados reais e providers externos.
- ADR-0016 organiza a descoberta; provider padrão e thresholds dependem de benchmark.
- ADR-0017 preserva PR/review por slice e elimina aprovação mecânica entre itens do mesmo envelope.
- ADR-0018 complementa ADR-0017 com lifecycle, evidência durável, outcomes exclusivos e condições de retomada.
- ADR-0019 aceita apenas a exceção local sintética e exige nova evidência na #40; não autoriza onprem-lab, dado real, produção ou distribuição.
- ADR-0020 define o ruleset em dois cutovers; sua aceitação autoriza a futura Issue operacional, mas não aplica proteção nesta PR.
- ADR-0021 define o owner do `shared-dev`, isolamento descartável e rollback; sua aceitação não implementa `devctl` nem altera o runtime legado.
- ADR-0022 continua reservado pelo checkpoint #104; enquanto `Proposto`, não autoriza implementação obrigatória.
- Atualizar este índice quando ADRs forem criados, substituídos, complementados ou obsoletados.
