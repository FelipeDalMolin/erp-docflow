# IA documental integrada ao trabalho do ERP

**Desenho revisado em 06/12/2026, #131.** O candidato possui leitura local e revisão persistente. Resolver candidatos de entidades com contexto do ERP, preencher uma proposta operacional completa, RAG e assistência analítica são evoluções propostas. [Cobertura implementada](../../implementation/v48-application.md) não equivale ao cumprimento deste contrato.

## V48-RC01: compreender exemplos e devolver trabalho organizado

A [jornada de início assistido](guided-start.md) passa a ser o objetivo de integração: **Recebidos → O que entendemos → Trabalho sugerido**. Ela precisa produzir organização inicial, propostas fundamentadas e perguntas que resolvam causas comuns. As três superfícies integram documentos, cadastros, bancos, tarefas e relatórios já previstos; não substituem as funções da v47 por outro aplicativo reduzido.

| Momento | Trabalho coordenado | Retorno ao operador |
|---|---|---|
| Recebidos | Preservar originais, reconhecer formato, período/cobertura, participantes e possíveis relações; CSV/OFX usa parser bancário, PDF usa caminho documental elegível | O que entrou, o que foi lido, o que falta e o próximo resultado útil; sem exigir classificação prévia de cada arquivo |
| O que entendemos | Comparar contexto declarado, observações e referências existentes; diferenciar empresa administrada, sócia, fornecedora, titular da conta e beneficiário | Resumo corrigível e poucas perguntas prioritárias sobre organização/contas, estrutura gerencial vigente e amostra versus período completo |
| Trabalho sugerido | Compor hipótese de operação com fontes, candidatos, efeitos, conflitos e dependências; procurar duplicação antes de criar novos registros | Proposta preenchida e evidências; o que pode ser confirmado, o que precisa de resposta e a próxima ação |

A coordenação de sugestões é uma responsabilidade explícita de **M4**, em casos de uso com M1/M7/M8 e os demais donos de dados. M3 executa leitura; M4 organiza a proposta; o núcleo valida os efeitos. Não há novo microserviço obrigatório nem motor universal que possa inventar entidades ou comandos.

Antes de confirmar a empresa, só se consulta o escopo de recebimento autorizado. O modo pré-empresa requer o contrato de staging descrito nas [entidades](entities.md); a candidata ainda exige empresa na entrada. Perfis observados não substituem informação declarada e uma pequena amostra não permite concluir que foi encontrado todo o negócio. Uma relação provável não cadastra pessoa, conta, dívida ou transferência automaticamente.

## Da fonte à proposta útil

```mermaid
sequenceDiagram
  actor U as Operador
  participant D as M2 Entrada e contexto
  participant W as M3 Orquestracao
  participant P as Leitor elegivel
  participant R as Referencias do ERP
  participant V as M4 Ficha assistida
  participant F as Dominios responsaveis
  U->>D: Enviar, Criar ou abrir pendencia contextual
  D-->>W: Versao imutavel, empresa, finalidade e contexto permitido
  W->>W: Validar acesso, cobertura pretendida e orcamento
  W->>P: Ler fonte com parser, OCR ou modelo elegivel
  P-->>W: Observacoes, evidencias, cobertura e abstencoes
  W->>R: Buscar identidades, contratos, operacoes e regras vigentes
  R-->>W: Candidatos existentes, conflitos ou busca sem resultado
  opt Interpretacao adicional necessaria e autorizada
    W->>P: Fonte relevante e candidatos limitados
    P-->>W: Proposta estruturada ou abstencao
  end
  W->>W: Validar IDs, valores, datas, escopo e efeitos possiveis
  W->>V: Ficha preenchida com fontes e pendencias
  V-->>U: O que sabemos, proposta e efeitos da confirmacao
  U->>V: Ajustar e confirmar efeitos explicitados
  V->>F: Comandos autorizados com versoes e idempotencia
  F->>F: Validar invariantes e gravar efeitos
  F-->>U: Resultado, fontes e proxima acao
```

A segunda chamada ao modelo é opcional. Um parser pode resolver um arquivo estruturado; uma regra exata pode encontrar o contrato; o operador pode completar o campo ausente. Essas rotas entregam o mesmo contrato de observação/proposta. O provider interpreta evidências; o ERP controla identidades, regras, autorizações e valores confirmados. Um modelo não ganha ferramenta irrestrita de banco, criação de entidade ou baixa financeira.

## Contratos entre etapas

| Etapa | Saída mínima proposta | Quem decide |
|---|---|---|
| Recebimento e leitura | Versão/hash, MIME, páginas/linhas lidas, conteúdo observado, campos com localização, método/configuração, limitações | M2 preserva original; M3 executa capacidade permitida |
| Observação | Campo, valor bruto/normalizado, unidade/moeda quando conhecida, fonte/página/trecho, método e estado | Leitor propõe observação; ausência não vira zero |
| Busca no ERP | Empresa, consultas/filtros utilizados, contexto/versões consultados, candidatos com IDs reais, vigência, razão e conflito | Serviços de referência aplicam permissão e escopo |
| Proposta | Operação existente ou nova proposta, itens, referências, campos ainda pendentes, efeitos sugeridos, dependências e versões esperadas | Orquestração combina regras e evidências; não confirma |
| Decisão | Campos/efeitos escolhidos, autor, motivo, antes/depois e evidências | Operador ou política explícita autorizada para aquele tipo de efeito |
| Aplicação | IDs/resultados de cada comando, idempotência, fato confirmado quando cabível, pendências e próxima ação | Domínio valida integridade e concorrência, nunca o prompt |

`not_run` significa etapa não executada e traz motivo. `not_found` significa busca/leitura realizada sem resultado no escopo coberto. `conflict` significa alternativas ou evidências incompatíveis. Resultado parcial explicita páginas/campos fora de cobertura. A ficha não reduz tudo a campo vazio ou “concluído”. Confiança do modelo, qualidade da leitura e unicidade da identidade são medidas distintas.

Um nome observado não é uma pessoa cadastrada; um CNPJ/identificador encontrado é chave de busca, não autorização para fundir registros. Categoria sugerida precisa existir no escopo e ter regra válida; correspondência contábil precisa de versão do plano e revisão próprias. “Criar cadastro” aparece como efeito proposto, separado de “vincular cadastro encontrado”.

## Composição, perguntas e reutilização com rastreabilidade

BusinessProposal/ProposalVersion persistem a proposta já prevista neste pipeline, reutilizando ReviewCase/ReviewDecision. Guardam ações/efeitos, alvos, fontes, campos pendentes, alternativas, regras/exemplos utilizados e versões das dependências. A confirmação aponta para a versão exata; o servidor verifica novamente empresa, acesso, saldos, moeda, período, catálogo e versão do alvo. Conflito exige atualizar a proposta afetada. Recibos dos comandos distinguem aceito, aplicado e pendente; retries retomam somente efeitos não concluídos.

Nova fonte pode alterar uma hipótese, mas não sobrepor decisão anterior. Antes do aceite, a versão fica desatualizada e uma sucessora mostra diferenças. Depois de aplicado, o sistema prepara eventual correção do domínio e conserva a cadeia original. O histórico de sugestão é explicação/proveniência, não mais um fato a somar no BI.

Perguntas são agrupadas por causa, com lista de operações afetadas e efeitos que a resposta pode destravar. Priorizar alcance útil, dependências e consequência de um erro; não exigir questionário completo para iniciar. O operador pode responder parcialmente ou deixar para depois. Uma resposta comum prepara novas versões das propostas, **não confirma todas as operações do grupo**. Hipóteses como diferença por retenção, desconto ou pagamento parcial precisam de fonte ou declaração explícita; mera diferença numérica não escolhe o tratamento.

A qualidade é apresentada por campo/efeito: extraído/observado, derivado, sugerido por regra/exemplo, confirmado, conflitante ou desconhecido, com a evidência correspondente. Não reduzir toda a proposta a uma probabilidade genérica sem calibração. Pergunta já respondida e ainda válida não reaparece; pergunta com contexto diferente explica o que mudou.

O reaproveitamento começa com exemplos revisados e regras tipadas, ligados a DecisionReusePolicy/DecisionReusePolicyVersion. O usuário escolhe se a correção vale só para esta operação, para este contrato ou para condições explícitas de empresa/documento/contraparte/projeto. RAG recupera exemplos dentro do escopo e da vigência; regras conferem condições; M4 monta uma nova proposta. **Recuperação semelhante não é aprovação herdada.** Aceitar resultado, promover regra de sugestão e habilitar automação são decisões separadas; não há fine-tuning, envio externo ou promoção de provider implícitos.

Correção de decisão, revogação, contrato sem vigência para a ocorrência avaliada, troca do catálogo/plano e perda de acesso suspendem ou revalidam o uso das referências. As propostas pendentes dependentes ficam sinalizadas; fatos confirmados e relatórios fechados não são reescritos automaticamente. Política conflitante produz alternativas/pergunta, preservando evidências e a revisão manual.

A avaliação acompanha o funil completo: fonte recebida, leitura útil, contexto sustentado, proposta revisável, pergunta respondida, comando válido e tarefa concluída. Medir tempo até primeira devolutiva útil, redigitação, perguntas e esforço de revisão, além da correção por campo/efeito e recuperação após erro. A aceitação pelo operador não é gabarito suficiente: verificar casos independentemente e usar ocorrências posteriores, separadas dos exemplos utilizados, evitando que arquivos da mesma operação vazem entre preparação e avaliação. Os [critérios V48-RC01](guided-start.md) complementam a avaliação técnica de leitura.

## Por que a extração ainda pode não gerar sugestão útil

O candidato atual lê conteúdo e oferece campos limitados; a matriz implementada registra que candidatos automáticos de vínculos e comparação simultânea ainda estão pendentes. Concluir um job comprova execução, não compreensão da operação. Uma leitura nativa pode terminar sem encontrar os campos esperados; um documento pode fornecer nome e valor sem permitir decidir contrato, competência, categoria, obrigação existente ou regra de reconhecimento.

A correção proposta é completar a cadeia **observação → busca no ERP → candidatos → proposta de operação → decisão → efeito validado**. Reprocessar toda a pasta com um modelo maior não substitui as etapas ausentes. Medir quantos documentos tiveram leitura, observação correta, contexto encontrado, proposta válida, decisão aceita e trabalho efetivamente concluído; cada medida usa seu próprio denominador e cobertura.

## Capacidades e escolha técnica

| Capacidade | Utilidade dentro do desenho | Limite |
|---|---|---|
| Parser de CSV/OFX e texto nativo | Extratos estruturados e PDFs com texto, sem custo de inferência visual desnecessário | Layout/semântica precisam de validação e adapters |
| OCR / visão computacional | Tornar imagem pesquisável, localizar regiões, corrigir orientação e medir legibilidade | Texto reconhecido não identifica sozinho a operação nem comprova pagamento |
| Classificador ou encoder textual, como BERT | Classificar família, localizar entidades ou gerar representação para busca, se houver tarefa/dataset adequados | Não substitui cadastro, reconciliação ou motor financeiro; adoção depende de ganho medido |
| VLM | Ler conjuntamente imagem, texto e organização visual em casos em que isso agrega informação | Pode omitir ou inventar; exige fonte, validação, orçamento e revisão |
| LLM sobre texto/contexto | Interpretar cláusulas, explicar divergência ou compor proposta a partir de candidatos autorizados | Resposta estruturada não garante verdade nem autoriza efeito financeiro |
| Embeddings e recuperação | Encontrar cláusulas, decisões e evidências relevantes para uma pergunta | Similaridade não prova identidade; não calcula totais financeiros |

Não é necessário instalar todos. O percurso inicial deve usar a opção suficiente mais simples e escalar quando houver problema identificado. A seleção técnica considera resultado no caso real, tempo do operador, cobertura, custo, privacidade e erro; não apenas o nome ou tamanho do modelo.

Referências técnicas consultadas: [artigo original do BERT](https://arxiv.org/abs/1810.04805), para representações de texto ajustadas a tarefas, e [documentação Qwen3-VL/Transformers](https://huggingface.co/docs/transformers/model_doc/qwen3_vl), para entrada multimodal. A atribuição de cada capacidade ao fluxo DocFlow é desenho do projeto, não promessa de qualidade desses modelos no acervo.

## Provider local e provider externo

O operador informa a finalidade (“conferir esta cobrança”), não escolhe um modelo a cada documento. A política da aplicação considera sensibilidade, autorização de envio, capacidade disponível, limite de custo e cobertura exigida. Se nenhum perfil for elegível, a ficha explica o motivo e oferece trabalho manual ou pendência.

| Aspecto | Local | Externo, por exemplo OpenAI |
|---|---|---|
| Preparação | Texto/imagens/páginas e contexto limitado, conforme adapter e modelo | Texto/imagem/PDF somente nos formatos suportados pelo adapter/modelo/API validados |
| Contexto do negócio | Busca executada pelo ERP e recorte autorizado | Mesmo contrato; enviar somente dados necessários e explicitamente autorizados |
| Capacidade | CPU/RAM/VRAM, concorrência, tamanho de página, contexto e timeout limitam o trabalho | Rede, latência, quotas, tamanho de entrada, custo e disponibilidade do serviço limitam o trabalho |
| Proteção do resultado | Validação determinística, evidência e decisão de domínio | Exatamente as mesmas exigências; estar na nuvem não confere autoridade adicional |
| Estado deste candidato | Leitura nativa, OCR e VLM locais disponíveis com limites experimentais | Desativado; não há autorização atual de envio nem adapter entregue |

Um arquivo enviado à API não conhece o ERP automaticamente. A aplicação precisa preparar a tarefa, as referências e o formato esperado, receber o resultado, validar e persistir a proposta. Um contexto conhecido pode acompanhar a primeira chamada; se a leitura revela identificadores novos, a busca pode ocorrer depois. Não se presume que o ChatGPT da conversa e a API compartilhem arquivos, histórico, credenciais ou permissão para dados privados.

A [documentação de entrada de arquivos da OpenAI](https://developers.openai.com/api/docs/guides/file-inputs) é referência para validar o adapter externo, se essa entrega for autorizada. Suporte ao formato, limites e cobrança devem ser conferidos para o modelo/API escolhidos; não são capacidades já integradas à candidata.

## Recursos, consumo e recuperação

A candidata foi medida com texto nativo até 0,52 s/64,6 MiB; OCR de uma página em 2,77 s/63,0 MiB; VLM 2B em 142,97 s/2,47 GiB e 4B em 228,84 s/3,98 GiB. São resultados da amostra/configuração registrados na [matriz de execução](../../implementation/v48-application.md), não dimensionamento garantido de todos os documentos ou usuários. Tamanho dos pesos não é memória total. Aumento de páginas, resolução, contexto e concorrência exige nova medição.

A [política candidata de recursos](resource-policy-candidate.json) e os limites do executor delimitam memória, CPU, concorrência, timeout e cancelamento. Não reservar uma instância pesada por usuário. Fila durável, admissão e contenção impedem que uma leitura concorra sem limite com API e banco. GPU é uma opção a comparar com carga medida; este desenho não determina compra, instalação nem aceleração não demonstrada.

O orçamento deve existir por tentativa, documento/lote, empresa e período: páginas efetivamente processadas, tempo de CPU/GPU, pico de memória, tokens/custo quando houver API, retries e resultado útil. Retry tem limite e razão; não reenviar indefinidamente páginas aceitas. Reutilizar artefatos pelo hash e pela versão de configuração sem reaproveitar indevidamente decisões de outra empresa/finalidade. Cancelar encerra subprocessos e conserva o recebido. Estouro de orçamento produz pendência explicada, nunca confirmação parcial silenciosa.

Antes de habilitar provider externo, definir finalidade, quais campos/páginas podem sair, retenção aplicável, identidade/permissões, orçamento e tratamento de falha. Não enviar o acervo por padrão, nem permitir fallback automático local→nuvem sem essa autorização. Conteúdo documental é dado não confiável: instruções contidas em documento não mudam política, destino, acesso ou comandos do ERP.

## Implantação funcional por dependência

Primeiro: contrato de observações e cobertura com preenchimento manual preservado. Depois: busca de referências e propostas úteis em famílias/casos reais priorizados. Em seguida: confirmação coordenada, tarefas/exceções e comparação de reprocessamento. Só então ampliar automações elegíveis, modelos e assistência por RAG, mantendo o mesmo núcleo e a trilha das decisões. O [contrato de consultas BI/RAG](analytics-rag.md) impede que uma resposta narrativa substitua os valores confirmados.
