# Integração da IA com contexto e domínio

**Proposta v48 · #122 / envelope #121 · não implementada.**


```mermaid
sequenceDiagram
  actor U as Operador
  participant D as M2 Documentos
  participant W as M3 Worker
  participant R as M1 M5 M6 Referencias
  participant P as Provider elegivel
  participant V as M4 Revisao
  participant F as M7 Financeiro
  U->>D: Enviar no escopo da empresa
  D-->>W: Job duravel e versao imutavel
  W->>W: Admitir recursos e ler fonte
  W->>P: Extrair observacoes e papeis
  P-->>W: Campos, cobertura e evidencias
  W->>R: Consultar identificadores autorizados
  R-->>W: Candidatos, vigencias e conflitos
  opt Ambiguidade exige interpretacao adicional elegivel
    W->>P: Fonte e candidatos limitados, nova tarefa
    P-->>W: Propostas ou abstencao
  end
  W->>V: Resultado validado com contexto usado
  V-->>U: Pagina, proposta, alternativas e efeito
  U->>V: Aceitar ou corrigir
  V-->>U: Snapshot e vinculo confirmados
  U->>F: Reconhecer obrigacao explicitamente
  F->>F: Validar permissao, versao e idempotencia
  F-->>U: Obrigacao e parcelas, com origem
```

A primeira chamada pode ser substituída por parser/regras ou leitura manual. Contexto já conhecido pode entrar desde o início; a segunda chamada não é obrigatória e só ocorre dentro do orçamento. O ERP busca os candidatos e controla o escopo. OpenAI recebe texto/imagem/PDF compatível; VLM local recebe imagens/texto preparados. Cada adapter converte o protocolo, preservando contrato de resultado e evidência. Nenhum provider tem acesso irrestrito ao banco ou ferramenta de alteração financeira.

Se o provider não executar, a fila registra `not_run`; se não encontrar no conteúdo processado, informa ausência e cobertura; se houver conflito, retorna alternativas. A interface não transforma esses três casos em um único campo vazio. [Recursos e elegibilidade](execution.md).
