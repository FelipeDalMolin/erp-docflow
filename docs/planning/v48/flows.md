# Fluxos operacionais da v48

**Proposta v48 · #122 / envelope #121 · não implementada.**


### F01 · Documento até obrigação e conciliação

```mermaid
flowchart TB
  A["M2 Receber e preservar original"] --> B["M3 Job: texto nativo, OCR ou VLM elegivel"]
  B --> C["M3 Observacoes, cobertura e validacao"]
  R["M1 M5 M6 Referencias autorizadas"] --> C
  C --> D["M4 Conferir campos e vinculos"]
  D --> E["Snapshot aceito para a finalidade"]
  E --> F["M7 Comando: reconhecer obrigacao e parcelas"]
  X["M8 Importar extrato com preview e totais"] --> Y["Movimentos e candidatos de correspondencia"]
  F --> Y
  Y --> G["M7 Confirmar liquidacao e alocacoes"]
  G --> H["M8 Confirmar conciliacao"]
  H --> I["M9 Fechamento e M11 relatorios"]
  D --> P["Pendencia, correcao ou abstencao"]
  P --> B
```

O fluxo mostra o caso documental com liquidação. Retorno de uma pendência ao processamento depende de pedido explícito ou política de retry, sempre com limite. Nem toda revisão reconhece obrigação; nem toda conciliação exige settlement, pois pode apontar a fato. “Aceitar leitura”, “reconhecer obrigação”, “confirmar alocação” e “conciliar” são ações com consequências distintas. Uma ação de produto pode coordená-las quando a política permitir e a UI explicar o conjunto, preservando validação e trilha de cada efeito.

### F02 · Extrato primeiro e documento posterior

M8 recebe arquivo estruturado → preserva lote/linhas → apresenta duplicatas, totais e exceções → confirma movimentos → procura fatos/parcelas existentes → M7 registra o efeito cabível e suas alocações → M8 concilia. Documento recebido depois é nova evidência sobre esses registros. O vínculo tardio não cria outra despesa nem outra liquidação. Ausência de correspondência fica em fila; IA pode sugerir, mas não fechar ambiguidade por similaridade de texto.

### F03 · Contrato e recorrência

M2 recebe contrato/aditivo → M3 identifica partes e cláusulas com evidência → M4 confere → M6 publica a versão aceita e a programação autorizada → gera propostas de obrigações do período → M7 reconhece quando permitido. Reexecutar período/regra não duplica cobrança. Aditivo cria sucessor e análise de impacto; parcelas realizadas/fechadas não são reescritas.

### F04 · Operação manual ou importação estruturada

Operador/arquivo → escopo e fonte → preview/validação → correção de referências → comando do módulo responsável → auditoria/projeção. Um fato manual registra autoria e motivo; uma linha importada conserva lote/aba/linha. Essa rota atende o Golden Month sem exigir OCR, VLM ou documento original em PDF.

### F05 · Parcial, agrupamento, diferença e reversão

Movimento/settlement disponível → selecionar uma ou mais parcelas/fatos → propor montantes → explicitar juros/desconto/diferença → conferir soma e disponibilidade → confirmar transação com versões esperadas. Duas confirmações concorrentes disputam o mesmo saldo; só uma pode usar a disponibilidade ainda existente. Reversão autorizada referencia o efeito anterior, recalcula o saldo e reabre a pendência de conciliação quando necessário. Compensação sem banco usa tipo/meio e evidência próprios.

### F06 · Correção, reprocessamento e fechamento

Nova versão, regra ou referência → identificar propostas dependentes → preservar resultado anterior → produzir nova interpretação → mostrar diferenças → obter decisão sobre o que muda. Se o período estiver fechado, abrir análise de ajuste/reabertura no M9; nunca recalcular silenciosamente o snapshot publicado. Relatório informa corte e versão. Gerar pacote contábil produz arquivo/manifesto; envio é ação separada.

### Comandos observáveis e seus limites

| Ação do operador | Módulo dono | Pré-condições | Efeito e retorno |
|---|---|---|---|
| Enviar | M2 | Acesso, tipo/tamanho e integridade | Ocorrência/versão e job; estado recuperável |
| Reprocessar | M3 | Fonte disponível, perfil elegível e recurso reservado | Nova tentativa; resultado anterior preservado |
| Aceitar campo/vínculo | M4 | Evidência, alvo autorizado, versão esperada | Decisão/snapshot/vínculo; nenhum efeito financeiro implícito |
| Reconhecer obrigação | M7 | Fonte/aceite aplicável, moeda, contraparte e parcelas válidas | Obrigação/fato e parcelas identificados |
| Confirmar pagamento e alocação | M7 | Origem, autoridade, saldos e versões válidos | Settlement/allocation e saldo por corte; retorno único por idempotência |
| Conciliar | M8 | Movimento e alvo compatíveis, montantes disponíveis | Match confirmado com decisão; descrição não muda bruto do banco |
| Fechar período | M9 | Checklist, cobertura e exceções aprovadas | Snapshot e versão de fechamento; não executa pagamentos |
