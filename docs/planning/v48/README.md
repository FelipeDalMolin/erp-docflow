# v48: gestão do negócio sustentada por fatos e evidências

**Revisão de planejamento · 06/12/2026 · #131 / PR #132 · proposta de evolução, sem implementação nesta revisão.**

A aplicação deve ajudar a saber o que vence, quem precisa agir, quanto há de caixa, o que falta receber/pagar, onde os recursos foram aplicados e quais documentos sustentam cada decisão. A tela inicial organiza esse trabalho. O núcleo econômico e gerencial conserva seu significado; documentos, bancos, IA e consultas o alimentam.

O centro do desenho é a **operação econômica com itens, reconhecimento, obrigações, liquidação e efeitos patrimoniais**, não a fila de PDFs. Entrada manual, contrato, documento e extrato convergem a esse núcleo, preservando a origem. C0 continua sendo a fundação técnica de segurança e consistência. Os módulos M1–M11 são fronteiras de um monólito modular, não onze aplicações para o operador percorrer.

## V48-RC01 · Começar ajudando, a partir de exemplos reais

**O usuário traz documentos e extratos; o DocFlow organiza o contexto observado, prepara propostas fundamentadas e faz poucas perguntas que destravam o trabalho. As decisões revisadas ajudam nas próximas ocorrências, dentro de condições explícitas.** Este é o requisito central de experiência; o núcleo econômico sustenta seus efeitos e a continuidade v47 preserva as ferramentas já úteis.

A primeira jornada tem três momentos: **Recebidos → O que entendemos → Trabalho sugerido**. Não exige cadastrar toda a empresa antes de receber ajuda. Distingue perfil informado, observado e confirmado; uma amostra não representa automaticamente o negócio inteiro. O usuário pode corrigir a interpretação, responder depois ou tratar uma operação manualmente.

[Início assistido e aprendizado contextual](guided-start.md) especifica o requisito, as perguntas, a abrangência das decisões e o aceite. As três superfícies se integram a Home, documentos, bancos e fichas existentes; não substituem o ERP por um novo site com apenas três telas. Proposta aceita, regra de reutilização publicada e automação financeira são decisões diferentes.

## Roteiro de leitura

| Pergunta | Documento |
|---|---|
| Como começar com poucos exemplos e melhorar com decisões revisadas? | [V48-RC01: início assistido](guided-start.md) |
| Como o ERP representa o negócio e alimenta gestão e patrimônio? | [Núcleo econômico e gerencial](economic-core.md) |
| O que o operador faz hoje, em que ordem e com qual ajuda? | [Operação assistida](assisted-operation.md) e [fluxos F01–F06](flows.md) |
| Como extratos, bancos, pagamentos e saldos se integram? | [Integração bancária](banking-integration.md) |
| O que deve ser preservado da v47? | [Continuidade funcional](v47-continuity.md) |
| Quais objetos e relações sustentam isso? | [Modelo lógico](entities.md), [módulos](modules.md), [fundação C0](core.md) |
| Como sair de uma leitura para uma sugestão útil? | [Sequência da IA](ai-sequence.md) e [arquitetura/providers](architecture.md) |
| Como perguntar, analisar e acompanhar a evolução? | [IA, RAG e BI](analytics-rag.md) |
| Quais funções e entregas serão verificadas? | [Funções](functions.md) e [execução incremental](execution.md) |
| De onde vêm os fundamentos financeiros? | [Referências e limites de aplicação](references.md) |

## O que existe e o que ainda falta

A candidata privada #131 está disponível; [cobertura implementada](../../implementation/v48-application.md) e [recuperação da experiência v47](../../implementation/v48-workspace-recovery.md) registram a entrega. O baseline inspecionado desta revisão é `019d4069d47156df68debc2f6c6b0179fe05b975`. Ela contém persistência, login normal, acervo e processamento, rotinas financeiras e partes da experiência v47. **Ainda não prova paridade nem o núcleo econômico aqui especificado.**

As extrações atuais não constituem resolução de entidades nem uma proposta contextual completa. Categorias e plano do contador precisam ser recuperados como estruturas distintas. A importação por arquivo não comprova cobertura de saldo nem conexão bancária automática. O resultado atual por competência não é uma DRE integral. Os novos contratos, posições patrimoniais e consultas RAG/BI deste desenho continuam propostos.

A main canônica permanece em `1739ffbc4da7f3dbf9e55b5c66eabc091a4c0fef`; os gates históricos #104/#40–42 não se tornam aceitos pela candidata. Este desenho não altera ADRs aceitos, v47, shared-dev ou dados do negócio. Arquivos financeiros reais ficam no acervo privado e servem ao aceite operacional; não são anexados ao GitHub.

## Critério de sucesso

Uma obrigação, um documento ou uma linha bancária abrem uma ficha contextual com proposta, evidência, pendências e efeitos. O usuário confirma o que compreendeu; a aplicação coordena os comandos e retoma falhas sem duplicar registros. Da mesma ficha é possível chegar à fonte e ao relatório afetado. Escolha de algoritmo, gerenciamento de fila e auditoria técnica ficam em superfícies de apoio.

Aceitar uma leitura não baixa uma dívida. Concluir uma tarefa não significa pagar. Importar extrato não classifica o resultado. Essas separações são internas ao modelo e explicadas na ação; não obrigam o operador a repetir dados em várias telas.

A configuração adapta aliases, categorias, contas, perfis e políticas dentro de entidades tipadas. Uma nova responsabilidade financeira exige contrato e implementação. Não haverá um editor universal de entidades e efeitos.
