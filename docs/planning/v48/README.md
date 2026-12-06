# v48: núcleo do ERP e IA documental

> **Aplicação candidata disponível na #131:** consulte a [cobertura implementada e seus limites](../../implementation/v48-application.md). Este documento permanece o desenho de referência; não representa aceite integral dos módulos.

> **Continuidade reaberta:** consulte a [recuperação da interface e das rotinas v47](../../implementation/v48-workspace-recovery.md). A candidata deve evoluir a experiência existente; o planejamento não autoriza reduzir suas funcionalidades.

**Proposta revisável · 05/12/2026 · Issue #122 · envelope #121.**

A v48 reorganiza o desenho do ERP: núcleo com invariantes, módulos de negócio com donos claros e IA documental integrada por contratos. Esta pasta consolida apenas o desenho saneado do dossiê privado. Não contém documentos financeiros, manifestações do acervo, credenciais ou cópia da prévia com dados.

| Leitura | Conteúdo |
|---|---|
| [Arquitetura e IA](architecture.md) | Limites de configuração, substituição do papel do Paperless, tecnologias e providers |
| [Núcleo C0](core.md) | Escopo, dinheiro, concorrência, comandos, auditoria e jobs |
| [Módulos M1–M11](modules.md) | Funcionalidades, entidades, relações, comandos, telas e aceite |
| [Modelo lógico e E1–E6](entities.md) | Cardinalidades, campos e invariantes; decisões candidatas |
| [Fluxos F01–F06](flows.md) | Documento, banco primeiro, recorrência, manual, parcial e correção |
| [Sequência da IA](ai-sequence.md) | Extração, busca autorizada, contexto, revisão e comando de domínio |
| [Funções V48-01–24](functions.md) | Matriz rastreável de funcionalidades |
| [Execução e limites](execution.md) | Frentes, Issues, worktrees e laboratório privado |
| [Política candidata](resource-policy-candidate.json) | Orçamento proposto; não carregado pelo produto |

## Estado e autoridade

Base observada: `main@1739ffbc4da7f3dbf9e55b5c66eabc091a4c0fef`. A fundação relacional da #39 existe; bytes do original, upload HTTP e telas integradas continuam dependendo de #40–42 e do gate #104. Esta proposta não altera ADRs aceitos, migrations, código de produto, permissões ou o runtime shared-dev.

A v47 é referência de comportamento, não prova de persistência transacional multiusuário. Os módulos deste desenho são fronteiras de um monólito modular, não onze serviços. Revisão de documento não autoriza liquidação. Importação bancária/manual não precisa esperar OCR.

E1–E6 são direções propostas para revisão. O envelope autoriza consolidá-las e executar investigações independentes; não torna automaticamente aceitos os novos contratos de domínio. Cada fatia de produto deve reconciliar o contrato vigente e demonstrar seu efeito antes de implementar.

## Critério da primeira jornada de produto

Depois de satisfeitas as dependências: usuário autorizado seleciona empresa, envia um documento elegível, recupera os mesmos bytes em outra sessão, revisa um campo com sua evidência e confirma um vínculo tipado. Reconhecer obrigação e confirmar pagamento são comandos posteriores distintos. Falha do provider deve preservar a revisão manual.

O desenho amplo cobre 24 funções; a primeira entrega executável seleciona um subconjunto. Um índice navegável ou benchmark local não será apresentado como essa jornada implementada.
