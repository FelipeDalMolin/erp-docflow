# Arquitetura, adaptação por negócio e IA documental

**Desenho revisto em 06/12/2026 · #131 / PR #132. Implementação parcial na candidata; os contratos novos permanecem propostos.**


## Centro do desenho: negócio, trabalho e evidências

A operação econômica e seus itens ligam as intenções do negócio aos efeitos reconhecidos. [O núcleo econômico](economic-core.md) é a referência para significado, datas e relações; C0 é a base transversal que o mantém consistente. IA, documentação e bancos são capacidades integradas. A experiência é organizada por próximas ações, preservando as rotinas da v47.

```mermaid
flowchart TB
  USER["Operador: agenda, caixa e pendencias"] --> WORK["Ficha de trabalho e confirmacao contextual"]
  DOC["Documentos e IA: observacoes e evidencias"] --> WORK
  BANK["Bancos: extratos, cobertura e movimentos"] --> WORK
  MANUAL["Registro manual e contratos"] --> WORK
  WORK --> CORE["Nucleo economico: operacao e itens"]
  CORE --> REC["Reconhecimento por competencia"]
  CORE --> OBL["Obrigacoes e parcelas"]
  BANK --> SET["Liquidacoes e conciliacao"]
  OBL --> SET
  CORE --> ASSET["Ativos, direitos e financiamentos"]
  REC --> QUERY["Consultas canonicas com cobertura"]
  SET --> QUERY
  ASSET --> QUERY
  QUERY --> BI["Caixa, resultado e posicoes gerenciais"]
  QUERY --> RAG["Assistente: resposta, fontes e limitacoes"]
  DOC --> RAG
  BI --> USER
  RAG --> USER
```

A confirmação é uma ação de negócio que pode coordenar comandos de mais de um módulo. Não é permissão genérica para uma IA gravar no banco. Transação, idempotência, versão esperada e tratamento de conflito continuam explícitos. [Operação assistida](assisted-operation.md) descreve a superfície única; [integração bancária](banking-integration.md) trata o extrato como entrada independente de OCR.

## Coordenação persistente das propostas

O [V48-RC01](guided-start.md) exige uma responsabilidade explícita de coordenação em M4, articulada com M1/M2/M3/M7/M8/M9/M10. Ela combina leitura, candidatos de correspondência, regras determinísticas, exemplos revisados e consultas de domínio para produzir uma proposta versionada, perguntas e próxima ação. Não é um novo microserviço, outro GED ou uma tabela universal de objetos.

A proposta tem identidade independente do job que a preparou e da operação que poderá ser confirmada. A mesma operação pode receber novas evidências e versões de proposta; repetir leitura não cria nova dívida. A confirmação revalida permissões, fontes, versões e precondições. Mudanças invalidam a parte afetada; fatos já aceitos exigem correção/reversão explícita. [Entidades](entities.md) e [sequência da IA](ai-sequence.md) descrevem o contrato.

O ciclo de adaptação começa com memória de decisões e regras condicionais revisadas. Exemplo recuperado ajuda a sugerir; não autoriza escrita nem treina silenciosamente os pesos de um modelo. Novas versões de plano, contrato, política ou direito de acesso podem retirar a validade da reutilização. O custo de uma pergunta deve ser comparado ao trabalho que ela resolve, preservando perguntas críticas e o caminho manual.

## Organização física e dependências

O monólito mantém separadas interfaces de entrada, casos de uso, invariantes e adapters. O diretório atual `apps/api/src/erp_docflow_api/v48/` reúne a candidata; decompor responsabilidades deverá ocorrer por fatias verificadas, sem copiar novamente todo o produto. A UI atual e o legado recuperado são inventariados na matriz de continuidade. Diagramas de módulos não significam que já existam pacotes ou tabelas com esses nomes.

Código versionado, releases executáveis e dados privados têm raízes distintas. A estrutura verificada está no [roteiro de execução](execution.md). Um índice de planejamento não é a aplicação, e sua publicação não altera a release do ERP.

## Núcleo sólido, adaptação delimitada

O domínio precisa conhecer empresa, pessoa, obrigação, parcela, pagamento, conciliação e documento. A integridade dessas relações pertence ao código e ao banco. O que varia por negócio pode ser configuração versionada: categorias permitidas, campos complementares tipados, mapeamentos de classificação, templates, perfis documentais, aliases aprovados e políticas dentro das operações admitidas por cada módulo.

O catálogo de referências é uma fachada de consulta dos cadastros M1/M5/M6/M9. Não cria um editor universal de entidades ou relações. O adapter de cada módulo publica campos pesquisáveis, escopo, versão e vínculos permitidos. Uma nova entidade com ciclo de vida, cálculo financeiro, permissionamento ou efeito transacional requer evolução do módulo e contrato explícito. Um campo adicional não pode redefinir saldo, moeda ou empresa responsável.

| Extensão | Como varia | Limite |
|---|---|---|
| Perfil documental | Campos, evidências, cobertura e capacidades necessárias | Não cria comando financeiro nem concede acesso |
| Alias / identificador | Correspondência aprovada, emissor e vigência | Não funde pessoas por similaridade |
| Campo complementar | Tipo, validação, dono, versão e aplicação a entidade admitida | Não substitui FK ou valor financeiro canônico |
| Regra de classificação | Condição permitida e mapeamento vigente | Não altera pagamentos/fechamentos históricos |
| Rotina / template | Ordem e parâmetros de comandos existentes | Novo efeito exige implementação e testes do domínio |

Esse limite permite aprender as peculiaridades do negócio sem transformar todo o ERP em uma linguagem genérica de configuração. Correções aceitas podem formar exemplos privados e sugestões; aprender um padrão não autoriza publicar regra nova ou alterar fatos antigos.

## Equivalente documental sem depender do Paperless

O exemplo Paperless descreve uma combinação de GED e processamento; o DocFlow pode assumir essas responsabilidades diretamente. Isso exige construir e provar cada componente, não apenas chamar um modelo.

```mermaid
flowchart LR
  IN["Enviar / Criar / importacao autorizada"] --> GED["M2 Original imutavel e metadados"]
  GED --> Q["C0/M3 Job duravel e politica"]
  Q --> P["Probe / texto / OCR / VLM"]
  P --> R["Observacoes + EvidenceRef + cobertura"]
  R --> REVIEW["M4 Revisao e vinculos"]
  REF["M1/M5/M6/M9 Cadastros autorizados"] --> REVIEW
  REVIEW --> CMD["Comando explicito de dominio"]
  CMD --> ERP["M7/M8 Fatos e conciliacao"]
  GED --> SEARCH["Busca e recuperacao autorizadas"]
```

M2 conserva original, versões, recuperação e indexação. C0/M3 oferece fila, tentativas e limites. M4 oferece decisão e evidência. A busca textual pode começar com índice do PostgreSQL; embeddings só entram se houver pergunta e benefício mensuráveis. Integrações de scanner/pasta/email são canais posteriores com cursor e deduplicação; selecionar arquivo no navegador não comprova watcher.

## Tecnologias cumprem tarefas diferentes

| Tecnologia | Entrada e resultado | Papel possível no ERP | Custo / limite |
|---|---|---|---|
| Parser de PDF nativo | Camada de texto e posições → texto/trechos | Primeiro caminho para PDF com texto utilizável | CPU baixa em comparação com inferência; texto existente pode estar ilegível ou fora da ordem |
| Visão computacional / OCR | Pixels → regiões, texto, orientação, tabelas | Ler página digitalizada, detectar estrutura | Visão é uma área ampla; OCR é uma tarefa. Não resolve identidade de contraparte sozinho |
| BERT e encoders semelhantes | Texto/token → representação, classe ou spans | Classificação/NER com tarefa e treinamento adequados | BERT textual não lê PDF/imagem diretamente nem é substituto de VLM; fine-tuning exige rótulos e avaliação |
| Embeddings | Texto/imagem → vetor | Recuperar candidatos semelhantes e contexto autorizado | Similaridade não prova identidade, dívida ou pagamento |
| VLM | Imagem + texto → resposta sobre conteúdo visual | Interpretar layout, tabelas, carimbos e relações em página | Mais memória/latência; pode omitir ou inventar campos; não garantir caixas de evidência precisas |
| LLM textual | Texto + contexto → classificação/extração/proposta | Trabalhar sobre texto nativo/OCR e referências | Não enxerga o layout original se a imagem não foi enviada |
| Regras determinísticas | Valores tipados → validação/normalização | Datas, somas, moeda, identificadores, restrições de domínio | Verificam coerência; não tornam verdadeiro um valor extraído errado |

VLMs também são modelos de visão computacional; as categorias se sobrepõem. A escolha ocorre por capacidade e perfil, preservando o caminho manual. Não se exige treinar BERT nem executar VLM em todos os documentos.

## O que chega a cada provider

1. O servidor valida ator, empresa, finalidade, perfil de dados e orçamento. Resolve a versão imutável do original.
2. O probe informa tipo, páginas, criptografia e qualidade do texto. Não confundir presença de caracteres com leitura correta.
3. O adapter prepara texto nativo, páginas rasterizadas ou PDF, segundo a capacidade real do endpoint. Lotes mantêm mapa de páginas e cobertura; redução e cortes ficam registrados.
4. A tarefa contém campos pedidos, regras de abstenção, schema e contexto mínimo. Conteúdo documental é dado não confiável, nunca instrução para executar ferramentas ou escrever no ERP.
5. O resultado retorna observações literais/normalizadas, ausências, conflitos e evidências. O servidor valida schema e invariantes; se não houver localização comprovável, a resposta declara evidência insuficiente.
6. Busca por referência ocorre com permissões no servidor. Uma segunda chamada contextual é opcional; IDs sugeridos são validados contra a lista autorizada.
7. M4 apresenta a proposta e a fonte. Só um comando autorizado cria/atualiza o fato correspondente, com idempotência e versão esperada.

### OpenAI via API

“Provider do ChatGPT” neste desenho significa adapter da API OpenAI, separado da interface ChatGPT e de sua assinatura. Uma integração existente precisa fixar modelo/endpoint/capacidades. Em endpoint/modelo compatível, PDF pode ser processado como texto extraído e imagens das páginas; outros adapters podem enviar texto ou imagens explicitamente. Isso afeta tokens, tamanho, cobertura e custo. O backend calcula orçamento por documento/lote e limita saída/tentativas; schema estruturado não comprova verdade semântica.

Não se envia o diretório inteiro nem se concede acesso ao banco ao modelo. Upload de arquivo pode gerar artefato remoto; retenção, exclusão e políticas de dados precisam de decisão própria. **Neste envelope, chamadas externas com documentos estão desabilitadas.** Não há medição de qualidade/custo OpenAI com o acervo privado.

Referências oficiais: [entrada PDF](https://platform.openai.com/docs/guides/pdf-files), [saídas estruturadas](https://platform.openai.com/docs/guides/structured-outputs), [controles de dados](https://platform.openai.com/docs/guides/your-data).

### Provider local

Runtime e pesos são instalados e inventariados antes do job; não se baixa modelo durante o processamento. Um adapter visual pode precisar rasterizar o PDF e enviar uma imagem por vez. O modelo roda no mesmo grupo de recursos do worker e subprocessos, ou a medição é inconclusiva. Runtime/modelo/quantização/contexto/resolução são parte da identidade do ensaio.

O resultado tem o mesmo contrato da API externa, mas privacidade local não implica precisão nem baixa latência. Um VLM pequeno pode ser útil para página visual difícil, enquanto a maioria dos PDFs com texto pode usar caminho nativo. Reprocessar preserva resultados/aceites anteriores.

## Capacidade do host e o antigo valor de 4 GiB

A coleta privada observou 4 núcleos/4 threads, cerca de 31,24 GiB de RAM e ausência de GPU dedicada identificada. Isso admite investigação de VLM pequeno quantizado em CPU, mas não prova velocidade aceitável. O tamanho de pesos em disco não é RAM total: modelo, projeção visual, contexto/KV, imagens, bibliotecas, worker e cache também contam.

O valor de 4 GiB está no alvo operacional do benchmark v1alpha. A coleta não demonstrou que ele fosse um teto global do host. Sua métrica de RSS do processo do harness não basta para medir um runtime externo. W3 cria ensaio separado, preservando o baseline, para medir todo o grupo.

Proposta: reservar 8 GiB para sistema/serviços existentes, 6 GiB para serviços ERP, até 12 GiB para processamento e aproximadamente 5,24 GiB de margem. Nativo/OCR usa classe de 4 GiB; VLM pequeno usa até 12 GiB, pressão em 10 GiB, CPU equivalente a 2 núcleos e apenas um job pesado. São limites/orçamentos candidatos, não garantias de capacidade ou configuração de produção aplicada.

Critério de comparação: cobertura por página, erro por campo e vínculo, abstenção, revisão humana necessária, tempo cold/warm, memória agregada, CPU, falhas/retry e impacto na API. A falta de gabarito independente impede declarar acurácia. A decisão de promover provider permanece humana.
