# ADR-0023 — Candidato privado da aplicação v48

Status: Proposto
Data: 2026-12-05
Decisores: FelipeDalMolin
Relacionado a: ADR-0019, ADR-0021, #121 e #131.

## Contexto e autorização de execução

O usuário solicitou implementar a v48 em worktree do docflow-host, preservando
v47 e shared-dev e avançando nas dependências necessárias. A #131 registra essa
autorização posterior ao escopo exclusivamente documental da #121. Ela permite
o candidato privado; não aceita este ADR, não conclui a #104 e não autoriza merge
da #40 ou cutover da main/shared-dev.

## Proposta exercitada no candidato

Monólito modular FastAPI/React, PostgreSQL privado e contrato S3. Runtime servido
de release imutável copiada de um commit da worktree. Portas próprias em loopback;
SSH transporta acesso ao navegador. Sessão de 12 horas emitida por link de uso
único de cinco minutos, com token armazenado somente como digest no servidor,
cookie HttpOnly e CSRF nos comandos. Membership revalidado a cada acesso.

O perfil `private_evaluation` distingue os documentos reais dos fixtures
`development_synthetic`. Dados, secrets, modelos e evidências privadas permanecem
fora do Git. Os dados não conferem instruções ao agente ou autoridade financeira
ao modelo. Confirmação documental e efeitos financeiros têm comandos distintos.

PostgreSQL 16.15 roda como usuário ops em porta privada, separado do shared-dev.
MinIO foi compilado do release de segurança
`RELEASE.2025-10-15T17-29-55Z`, com proveniência e digest preservados no host.
O upstream [MinIO](https://github.com/minio/minio) está arquivado desde abril de
2026. Seu uso aqui é temporário para avaliação isolada; não é escolha recomendada
como infraestrutura de produção. O contrato boto3/S3 permite substituir o backend
em outra decisão com prova de compatibilidade, integridade e restauração.

O worker usa leases e fencing no PostgreSQL, slot pesado único e o executor de
recursos da #123. Texto/OCR: até 4 GiB; VLM: até 12 GiB; duas CPUs e swap zero.
Cada workload precisa provar os limites antes de processar. A API e o coordenador
de fila têm limites próprios. Providers externos ficam desativados.

## Consequências e critérios para decisão definitiva

- Avaliação integrada disponível sem alterar runtime estável ou repositório canônico.
- Vínculos e comandos de domínio fechados; novos tipos exigem código/contrato e testes.
- Rootless não significa hardened para produção: o operador detém os serviços e
  credenciais do seu ambiente privado. O Postgres de avaliação tem autoridade de
  criação de bases para provas; separar papéis de aplicação/migration em produção.
- Linger não foi alterado. A sessão SSH do atalho mantém o gerenciador de serviços
  do usuário; persistência após boot sem usuário demanda decisão operacional própria.
- Aceitação definitiva exige revisão humana de arquitetura, alternativa mantida de
  S3, política de acesso/retencão, recuperação operacional e cobertura restante do plano.
- Nenhum ADR aceito anterior é reescrito ou implicitamente aceito por esta execução.
