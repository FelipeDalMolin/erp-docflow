# Fluxos operacionais da v48

**Revisão de desenho em 06/12/2026, na #131.** F01–F06 conservam seus identificadores. O candidato tem partes desses percursos, com limites na [matriz implementada](../../implementation/v48-application.md); a jornada assistida, a resolução contextual e o núcleo econômico completo abaixo são propostas, não funcionalidades já aceitas.

O trabalho começa por uma necessidade do negócio: cumprir um prazo, conferir uma cobrança, registrar uma ocorrência, identificar um pagamento ou entender o resultado. Documento, extrato e digitação são entradas possíveis da mesma [operação econômica](economic-core.md). Uma tarefa pode existir sem documento ou valor financeiro. O operador deve encontrar **responsável, prazo, situação e próxima ação** sem conhecer a divisão interna dos módulos.

## F01 · Documento até operação, obrigação e conciliação

```mermaid
flowchart TB
  A["Enviar ou Criar no contexto da empresa"] --> B["Preservar original ou conteúdo e origem"]
  B --> C["Ler observações e medir cobertura"]
  C --> D["Consultar cadastros, contratos e operações autorizados"]
  D --> E["Ficha preenchida: proposta, fontes, alternativas e efeitos"]
  E --> F{"Informação suficiente?"}
  F -->|Sim| G["Confirmar conjunto de efeitos explicitados"]
  F -->|Não| P["Resolver somente a pendência ou salvar tarefa"]
  P --> E
  G --> H["Validar comandos de domínio e registrar seus resultados"]
  H --> I["Operação e itens; obrigação e reconhecimento quando cabíveis"]
  X["F02 Extrato validado"] --> J["Proposta de destinação ou conciliação"]
  I --> J
  J --> K["Confirmar alocação e conciliação cabíveis"]
  K --> L["Agenda atualizada, consultas e fechamento"]
```

A proposta chega preenchida com os valores observados e as referências encontradas, distinguindo-os dos valores aceitos. Se fatura e boleto sustentam a mesma cobrança, o resultado é uma operação com várias evidências. Se um contrato já contém pessoa, ativo, regra e vencimento, o ERP reutiliza esse contexto; a IA não precisa reinventar o cadastro. Confiança numérica do modelo não substitui unicidade, vigência ou conferência.

Uma confirmação de produto pode aceitar campos, vincular evidências e reconhecer o compromisso **quando esses efeitos forem listados antes da ação e permitidos pela política**. Não exige visitar Revisão, Pessoas, Obrigações e Histórico para concluir um caso simples. Cada comando conserva autorização, versão esperada, validação, idempotência e resultado próprio. Aceitar uma leitura isoladamente não cria dívida, receita, despesa ou pagamento. O reconhecimento econômico depende da natureza e da regra temporal dos itens, não do total do documento lançado automaticamente em uma data.

## F02 · Extrato primeiro e documento posterior

1. **Importar ou sincronizar em conta identificada.** Preservar arquivo/resposta, lote, linhas, identificadores e período solicitado; conector futuro não é declarado disponível.
2. **Conferir o lote.** Mostrar saldos observados com data-base, cobertura, continuidade, duplicatas, linhas rejeitadas e totais por direção. Confirmar somente o subconjunto válido com as exceções explícitas; não declarar o período completo quando houver lacuna.
3. **Encontrar a destinação.** Procurar operações, parcelas, pagamentos e transferências existentes. Mostrar candidatos e os motivos de aproximação ou conflito; uma descrição parecida não confirma vínculo.
4. **Conferir na mesma ficha.** Expor movimentos, destinos, montantes, diferença e documentos. Permitir um pagamento parcial, vários movimentos para várias parcelas, tarifa, transferência entre contas próprias, adiantamento ou lançamento ainda sem identificação, conforme o tipo de domínio.
5. **Confirmar os efeitos cabíveis.** Uma tarifa ou fato à vista pode demandar item/reconhecimento, sem fabricar uma obrigação artificial para todo movimento. Transferência não é receita/despesa. Baixa decorre da alocação válida; conciliação associa evidências e registros compatíveis.
6. **Receber o documento depois.** Acrescentar evidência e, se necessário, propor correção do item existente. Não repetir despesa, obrigação, movimento ou liquidação.

Importação, destinação, conciliação, classificação econômica e cobertura bancária têm estados próprios. “Movimento importado” não quer dizer “conciliado”; “conciliado” não certifica um mês sem lacunas. A conta bancária e a empresa econômica do item são dimensões distintas; operação entre empresas exige tratamento explícito. O desenho completo, incluindo adapters, N:N e critérios de cobertura, está em [Integração bancária](banking-integration.md).

## F03 · Contrato e recorrência

Contrato/aditivo recebido ou informado → conferir partes, ativo, cláusulas, vigência e fonte → aceitar versão → definir programação revisável → apresentar ocorrências do período → reconhecer somente o conjunto autorizado. O calendário mostra responsável, vencimento, valor esperado, divergências e próxima ação. Um documento recebido pode corroborar a ocorrência existente, sem gerar cobrança duplicada.

Reexecutar período/regra devolve o resultado existente. Aditivo cria sucessor e impacto nas ocorrências futuras; não reescreve parcelas pagas, decisões aceitas ou períodos fechados. Sugestão recorrente obtida do histórico é expectativa identificada como tal: precisa de cobertura e revisão, pode ser descartada/reprogramada e não vira dívida ao vencer. A retomada da heurística v47 depende de integração e validação próprias; o candidato oferece previsões informadas e geração mensal explícita.

## F04 · Operação manual ou importação estruturada

Empresa/contexto → **Criar** ou arquivo estruturado → pré-preenchimento com referências existentes → composição e regra temporal → preview → confirmação dos comandos do módulo responsável → trilha e próxima ação. Entrada manual guarda autor/motivo; linha importada conserva lote/aba/linha e transformação aplicada. Enviar e Criar convergem no acervo quando houver documento; não obrigar criar PDF para cadastrar tarefa ou operação manual legítima.

O operador pode iniciar pela tarefa, contrato, ativo, parcela, calendário ou movimento. O formulário herda apenas contexto válido da empresa e mostra sua origem. Cadastros ausentes podem ser propostos na própria ficha com dados mínimos e confirmação explícita; cadastro e vínculo não são inferidos como já existentes. A rota manual permanece utilizável se OCR, VLM ou conexão estiverem indisponíveis.

## F05 · Parcial, agrupamento, diferença e reversão

Movimentos/settlement disponíveis → parcelas ou fatos de destino → montantes propostos → diferença explicada → soma e disponibilidade conferidas → transação com versões esperadas. Fontes e destinos podem ser N:N, sem inventar um rateio par a par que não foi informado. Principal, juros, multa, desconto e tarifa têm tratamento explícito e fonte; diferença desconhecida continua pendente.

Quando houver desconto ou retenção aceitos, distinguir principal extinto, caixa efetivamente aplicado e componentes de ajuste com seus destinos próprios. O match bancário consome somente o caixa líquido correspondente; registrar a baixa não cria outro movimento de caixa.

Duas confirmações concorrentes não podem consumir o mesmo saldo disponível. Reversão autorizada referencia o efeito anterior, preserva a decisão e reabre o saldo/pendência pertinente. Desfazer destinação não apaga a linha bancária; devolução real tem movimento próprio. Compensação sem banco usa tipo/meio e evidência próprios. Inconsistência ou fechamento bloqueia somente o efeito dependente e explica a próxima ação.

## F06 · Correção, reprocessamento e fechamento

Nova versão/regra/referência → identificar propostas dependentes → preservar leitura e decisão anteriores → nova interpretação → diferença visível → aplicar somente a mudança confirmada. Reprocessar não desfaz aceites nem rescreve cadastros. Se a proposta envelheceu porque o alvo mudou, pedir nova conferência do trecho afetado, conservando o restante válido.

Para fechar, conferir cobertura bancária, destinações, reconhecimentos, classificações, divergências e documentação exigida pela finalidade. Exceção aceita tem motivo, responsável e efeito na qualidade do relatório. Período fechado conserva snapshot; ajuste ou reabertura produz nova versão e impacto explicado. Gerar pacote produz arquivo/manifesto; envio é ação separada. [BI e RAG](analytics-rag.md) consomem a versão e a cobertura do mesmo conjunto confirmado.

## Comandos e efeitos que a confirmação deve explicar

| Intenção na ficha | Autoridade | Efeito permitido |
|---|---|---|
| Receber ou criar conteúdo | M2 | Ocorrência/versão e proveniência; eventual job recuperável |
| Obter ou atualizar leitura | M3 | Nova tentativa, evidência e cobertura; decisões anteriores preservadas |
| Aceitar campo ou vínculo | M4 | Decisão/snapshot e referência; efeito financeiro somente se outro comando estiver explicitado |
| Cadastrar referência ausente | M1/M5/M6 | Cadastro mínimo validado e vínculo, com resultado próprio |
| Registrar operação e reconhecer compromisso/efeito | M7 | Itens, obrigação/parcelas e reconhecimento conforme regras aplicáveis, nunca por dedução de estado documental |
| Confirmar pagamento/alocação | M7 | Settlement/allocation e saldo por corte, com controle concorrente |
| Conciliar ou relacionar transferência | M8 | Correspondência tipada e evidências; preservar bruto e duas pernas |
| Agendar ou concluir tarefa | M10 | Prazo, responsável e estado da atividade; nenhum pagamento implícito |
| Fechar ou revisar período | M9 | Checklist, snapshot/versionamento e exceções; nenhum pagamento executado |

Uma operação coordenada informa os passos concluídos e os pendentes. Efeitos financeiros que precisam ser indivisíveis usam transação; trabalho assíncrono conserva identificador e retomada idempotente. Não apresentar sucesso integral se somente o arquivo foi recebido. [Contrato da operação assistida](assisted-operation.md) · [Funções V48-01–24](functions.md).
