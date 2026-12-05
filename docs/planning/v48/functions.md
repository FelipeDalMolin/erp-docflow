# Funções rastreáveis aos módulos e fluxos

> **Aplicação candidata disponível na #131:** consulte a [cobertura implementada e seus limites](../../implementation/v48-application.md). Este documento permanece o desenho de referência; não representa aceite integral dos módulos.

**Proposta v48 · #122 / envelope #121 · não implementada.**


| ID | Funcionalidade e módulo | Entidade central | Fluxo e resultado esperado |
|---|---|---|---|
| V48-01 | Selecionar empresa e aplicar acesso — C0/M1 | Membership / Company | Todas as jornadas revalidam escopo no servidor |
| V48-02 | Cadastrar contraparte e papel — M1 | Party / PartyRole | F01/F03: nome observado resolve identidade sem fusão automática |
| V48-03 | Enviar e recuperar original — M2 | IntakeOccurrence / DocumentVersion | F01: bytes e hash recuperáveis por usuário autorizado |
| V48-04 | Gerar documento a partir de dados aceitos — M2 | GeneratedDocument / DocumentEnvelope | Mesma entrada documental, origem de geração e template versionado |
| V48-05 | Processar por capacidade e orçamento — M3 | ProcessingJob / ProviderExecution | F01: texto/OCR/VLM com cobertura e métricas |
| V48-06 | Conferir campos e vínculos — M4 | ReviewDecision / AcceptedSnapshot | F01: evidência visível, correção e aceite por finalidade |
| V48-07 | Explicar uma relação — M4 | EntityLink / EvidenceRef | F01/F06: fonte, regra, candidatos e histórico |
| V48-08 | Manter ficha de ativo — M5 | Asset / AssetIdentifier | F01/F03: relações vigentes e retorno aos documentos |
| V48-09 | Registrar contrato/aditivo — M6 | ContractVersion | F03: partes, condições e versão aceita |
| V48-10 | Programar recorrência — M6 | BillingSchedule | F03: uma ocorrência por período/regra |
| V48-11 | Reconhecer obrigação e parcelas — M7 | Obligation / Charge | F01/F04: fonte multiorigem e valores coerentes |
| V48-12 | Ratear valor — M7 | AllocationSplit | F05: soma exata por dimensão e regra de residual |
| V48-13 | Importar extrato com preview — M8 | ImportBatch / BankMovement | F02: bruto, duplicatas, exceções e totais |
| V48-14 | Confirmar parcial ou agrupamento — M7 | SettlementAllocation | F05: concorrência correta e saldo por corte |
| V48-15 | Conciliar e transferir — M8 | ReconciliationMatch / TransferPair | F02/F05: correspondências tipadas e duas pernas |
| V48-16 | Reverter ou corrigir — M7/M8 | Settlement do tipo REVERSAL / versão de match | F05/F06: histórico e impacto nos saldos |
| V48-17 | Publicar classificação e mapa — M9 | AccountingMapping | Vigência e autoridade próprias |
| V48-18 | Planejar e converter previsão — M10 | ForecastEntry | F04: previsto separado do realizado e conversão única |
| V48-19 | Acompanhar tarefa e pendência — M10 | Activity / Task | Revisão/contrato gera tarefa contextual, sem baixa implícita |
| V48-20 | Consultar caixa e competência — M11 | ReportRun | Corte, entradas/saídas e trilha até a fonte |
| V48-21 | Fechar e reabrir período — M9 | PeriodClose | F06: checklist, exceções e snapshot versionado |
| V48-22 | Gerar pacote contábil — M9 | AccountingDeliveryPackage | Manifesto/hashes e origem no fechamento; envio separado |
| V48-23 | Reprocessar com comparação — M3/M4 | ProcessingAttempt / ReviewCase | F06: interpretação nova preserva decisão anterior |
| V48-24 | Operar fila, falhas e recursos — C0/M3 | Job / ResourcePolicy | Recuperação, admissão e budgets sem comprometer a API |

As 24 funções são o escopo funcional do desenho. A primeira entrega executável selecionará um subconjunto com evidência ponta a ponta; não presume implementar todas em uma única branch. [Fichas dos módulos](modules.md) · [Plano de execução](execution.md).
