# Referências e tradução para o desenho do DocFlow

**Consulta em 06/12/2026.** Estas fontes fundamentam conceitos financeiros; a arquitetura e a sequência de implementação são propostas do projeto. Não se atribui ao Assaf Neto uma recomendação de entidades de software ou de IA.

- [Instituto Assaf — metodologia para empresas de capital aberto](https://institutoassaf.com.br/wp-content/uploads/2021/05/Relatorio-de-Metodologia-Instituto-Assaf_site.pdf): análise baseada em demonstrações financeiras, com indicadores de desempenho, liquidez, estrutura de capital e geração de caixa. A transposição ao DocFlow é organizar dados rastreáveis e definições de métricas. Não importar indicadores de companhias abertas sem ajustar base, período e finalidade ao negócio.
- [CPC 27 — Ativo Imobilizado, página oficial e pronunciamento](https://www.cpc.org.br/CPC/Documentos-Emitidos/Pronunciamentos/Pronunciamento?Id=58): distingue reconhecimento, mensuração, depreciação, perdas e baixa. No desenho, cadastrar um bem e pagar sua compra não bastam para determinar seu valor contábil. Políticas e dados de origem devem sustentar eventos e posições; aplicabilidade e tratamento são definidos com a contabilidade.
- [Discussão indicada pelo usuário](https://chatgpt.com/share/6b14e2de-470c-83e8-93f0-e938dfc75fa1): direção de núcleo econômico e rastreabilidade gerencial. É insumo de projeto, não evidência de código executado ou fonte normativa.
- Referências privadas da v47: Indexador e planilhas de trabalho preservam a forma de classificar e operar. O plano de contas do contador é outra estrutura, versionada por empresa e vigência. [Matriz de continuidade](v47-continuity.md) identifica a evidência e a lacuna de cada função.

## Tradução proposta para o produto

O dado entra por documento, banco, contrato ou declaração. O domínio reconhece sua natureza, as datas de efeito e a empresa responsável. Obrigações acompanham direitos/deveres; liquidações explicam realização financeira; eventos patrimoniais explicam a evolução dos bens e financiamentos. As consultas compõem posições e fluxos com cobertura e linhagem. A automação reduz transcrição e procura; não elimina a necessidade de significado econômico.

Inicialmente, caixa e pendências podem ser úteis com cobertura limitada e explícita. Resultado por competência exige reconhecimento adequado. Posição patrimonial gerencial exige saldos de abertura e eventos. Balanço contábil exige base contábil completa/reconciliada, não apenas PDFs e contas a pagar. Indicadores de retorno e criação de valor só devem aparecer quando suas bases, ajustes e política estiverem identificados, sem preencher falta de informação com zero.

## Referências de interação e correspondência para o início assistido

Consulta em 06/12/2026. O texto anexado pelo usuário é a origem de V48-RC01; as fontes abaixo sustentam partes da experiência, não comprovam que o DocFlow já as implementa.

- [Microsoft HAX — correção eficiente](https://www.microsoft.com/en-us/haxtoolkit/guideline/support-efficient-correction/) e [explicação da ação](https://www.microsoft.com/en-us/haxtoolkit/guideline/make-clear-why-the-system-did-what-it-did/): orientar interfaces que permitem entender e corrigir a atuação da IA. No DocFlow, a explicação deve abrir a evidência e permitir ajustar o efeito proposto.
- [Paperless-ngx — documentação oficial de correspondência](https://github.com/paperless-ngx/paperless-ngx/blob/dev/docs/advanced_usage.md): associa correspondentes, tipos e etiquetas por métodos configuráveis. É referência de capacidade documental; não é dependência adotada nem modelo suficiente para a operação econômica.
- [Odoo 19 — modelos de conciliação](https://www.odoo.com/documentation/19.0/applications/finance/accounting/bank/reconciliation_models.html): regras com condições de correspondência e contrapartidas, em modos manual/automático. O DocFlow toma a proposta explicável como referência; eventual automação de efeitos requer política própria, não é herdada dessa comparação.

Recepção de documentos fiscais pode participar do mesmo contexto documental. Emissão integrada, transmissão e apuração própria continuam alternativas a estudar em escopo específico; V48-RC01 não introduz essas capacidades por mencionar documentos fiscais.
