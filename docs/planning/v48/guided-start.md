# Começar com exemplos reais e receber trabalho organizado

**V48-RC01 · requisito central de experiência · revisão de 06/12/2026, #131.** Proposta de evolução do planejamento: os comportamentos deste documento não são atestados como implementados na candidata. O núcleo econômico continua sendo a autoridade sobre efeitos; este requisito define como o usuário chega a ele com menos preparação e trabalho repetitivo.

> O DocFlow deve iniciar a organização de um contexto de trabalho a partir de uma pequena amostra de documentos e extratos. Deve propor participantes, vínculos, classificações, compromissos e próximas ações com evidências verificáveis; pedir esclarecimentos de forma progressiva; e reaproveitar decisões revisadas dentro de condições explícitas. A qualidade será medida pela correção, pelo esforço poupado e pelo tratamento de exceções.

O resultado esperado para o usuário é: **trazer exemplos → conferir o entendimento → resolver propostas já montadas → aproveitar decisões anteriores nas próximas ocorrências**. Não se exige cadastrar todo o negócio nem conhecer um modelo de IA antes de receber uma primeira devolutiva útil. Uma amostra parcial permite organização e propostas parciais; não autoriza concluir que descreve todas as operações, contas ou obrigações da empresa.

## Três momentos da mesma jornada

| Momento | O que o operador faz | O que o sistema devolve | Critério de passagem |
|---|---|---|---|
| **Recebidos** | Seleciona arquivos ou uma pasta elegível e informa contexto que já conhece; pode incluir plano de contas e referências gerenciais | Inventário, fontes preservadas, período aparente, formatos, participantes observados, duplicidades e andamento compreensível | Cada fonte é recuperável e tem situação; falha de leitura não impede ver as demais nem seguir manualmente |
| **O que entendemos** | Confere organização, contas/titulares, papéis, referências e se o conjunto é amostra ou período pretendido | Entendimento inicial com evidências, divergências e poucas perguntas de maior impacto | Só o contexto necessário aos efeitos escolhidos precisa estar confirmado; o restante continua explicitamente pendente |
| **Trabalho sugerido** | Abre uma operação, confere proposta/efeitos e resolve a dúvida relevante ou adia com motivo | Agrupamento por situação de negócio, candidatos, fontes, prazo, responsável e próxima ação; resultado após confirmação | Caso elegível concluído com integridade, sem redigitar dados já disponíveis e sem duplicar efeitos |

São três momentos de experiência, não um novo ERP de três páginas nem uma obrigação de criar três rotas independentes. Recebidos reutiliza o acervo e a entrada; O que entendemos é uma visão de contexto; Trabalho sugerido compõe pendências da Home, Caixa de entrada, bancos e fichas existentes. Agenda, quatro visões financeiras, contratos, patrimônio, classificação, plano contábil e demais [rotinas v47](v47-continuity.md) continuam acessíveis. O operador pode voltar ao ponto de origem e retomar em outro dispositivo.

Selecionar uma pasta no navegador é um recebimento autorizado daquele conjunto. Não equivale a permitir varredura contínua do disco, watcher remoto ou acesso indiscriminado ao diretório do host. Canais futuros reutilizam a mesma identidade de recebimento, origem e regras de deduplicação.

```mermaid
flowchart LR
  IN["Recebidos: documentos e extratos"] --> CTX["O que entendemos: contexto e cobertura"]
  CTX --> ASK["Perguntas que destravam casos"]
  ASK --> CTX
  CTX --> PROP["Trabalho sugerido: operacao, fontes e efeitos"]
  PROP --> DEC["Conferir e confirmar"]
  DEC --> ERP["Comandos validados no nucleo economico"]
  DEC --> MEM["Decisao revisada com escopo de reutilizacao"]
  MEM --> PROP
  ERP --> NEXT["Resultado e proxima acao"]
```

## Conhecer o contexto sem inventar a organização

| Camada do contexto | Conteúdo | Autoridade e tratamento de conflito |
|---|---|---|
| **Informado** | O que o usuário declarou: atividade, empresa administrada, titularidade conhecida, finalidade e alcance do envio | Registrar autor, data e escopo; declaração não elimina evidência divergente nem equivale a cobertura bancária verificada |
| **Observado** | O que cada fonte contém ou permite inferir: nomes, identificadores, papéis, contas, condições, datas e possíveis relações | Preservar fonte/versão/localização e método; separar observação literal de inferência e explicitar ausências |
| **Confirmado para uma finalidade** | Decisão revisada sobre empresa, papel, conta, contrato ou regra aplicável | Guardar fundamento, responsável, vigência e alcance; conflito posterior gera revisão e não substituição silenciosa |

Um contrato social com vários CNPJs pode mencionar a empresa objeto, uma sócia pessoa jurídica e outras participantes. O sistema propõe papéis separados, busca cadastros autorizados e mostra a evidência; não cria uma empresa administrada para cada CNPJ. Titular da conta, pagador e beneficiário econômico são relações distintas. Confirmar que duas contas são do mesmo contexto não basta para classificar todo movimento entre elas como transferência própria.

**Empresa inicialmente desconhecida:** no modelo alvo, o recebimento preliminar fica em escopo privado de tenant/workspace já autorizado, acessível somente aos atores permitidos, com destinação pendente. A consulta de candidatos continua limitada às empresas às quais o ator tem acesso. Confirmar a destinação promove/vincula a fonte ao contexto adequado por comando validado; não concede acesso a outras empresas. Se o contrato físico vigente exigir empresa no recebimento, a implementação precisa reconciliar esse estágio preliminar antes de disponibilizá-lo, ou pedir uma destinação autorizada. Nunca criar uma empresa fictícia, usar empresa global ou ampliar permissões para contornar o requisito.

Um conjunto pode conter fontes de empresas diferentes. Separar candidatas e conservar a pendência de destinação; não misturar seus saldos, memórias ou propostas. Declarações sobre o negócio e padrões observados no lote têm versões próprias: chegar uma folha de pagamento ou um contrato novo pode ampliar o entendimento sem invalidar a utilidade do lote anterior.

## Cobertura e referências desde o primeiro envio

O recebimento registra intenção do usuário — exemplos ou intervalo pretendido — e o alcance efetivamente examinado. Datas mínima/máxima dos arquivos não provam período completo; páginas não lidas, contas não recebidas, exclusões, meses ausentes e layouts não suportados continuam visíveis. “Período completo” informado pelo usuário é uma declaração; [cobertura bancária](banking-integration.md) exige verificações próprias de conta, base, intervalo e saldos.

CSV/OFX seguem parsing estruturado, normalização, identidade e conferência de saldo. PDFs e imagens seguem texto/OCR/VLM quando elegíveis. Essas rotas convergem na proposta, preservando a evidência de cada uma; um número lido de comprovante não ganha a autoridade de movimento bancário efetivado. Banco pode entrar antes do documento ou do reconhecimento da operação, sem obrigação artificial nem duplicação de caixa posterior.

Classificação gerencial, Indexador de referência e plano de contas vigente são camadas diferentes. Se o usuário já possui estrutura, importar/propor correspondência com versão e origem; não substituí-la por taxonomia inventada. Se não possui, oferecer poucos grupos gerenciais relacionados aos casos encontrados, com justificativa e localização na hierarquia permitida. A aprovação da estrutura inicial não aprova automaticamente a classificação de todas as operações. Conta contábil exige plano/versão e mapeamento próprios; ausência não deve ser preenchida com um código presumido.

## A proposta é um registro de trabalho

O sistema conserva identidade estável da proposta e versões de seu conteúdo, ligadas ao caso de trabalho e às fontes. Uma nova leitura ou documento pode atualizar o que está sendo proposto, mas deve mostrar diferenças e preservar a revisão anterior. Agrupar documentos significa propor que participam da mesma operação; não funde identidades nem confirma obrigação ou pagamento.

| Parte da proposta | Informação que o operador precisa conseguir conferir |
|---|---|
| Situação de negócio | O que parece ter acontecido; operação existente ou ocorrência candidata; empresa e finalidade |
| Componentes e papéis | Contrato/nota como origem; obrigação/parcela existente ou proposta; comprovante como evidência; movimento do extrato como observação bancária |
| Fundamento | Identificadores, documentos/versões/trechos, registros consultados, regra ou decisão anterior e sua vigência |
| Alternativas e confiança | Por campo, vínculo ou efeito: observado, derivado, sugerido, confirmado, ambíguo, conflitante, não encontrado ou etapa não executada |
| Pendências | Informação que falta, por que importa, pergunta relacionada e efeito que permanece bloqueado |
| Efeitos selecionáveis | O que cada confirmação criará, vinculará ou alterará, incluindo montantes/bases, versões esperadas e consequência nos saldos |
| Revisão e resultado | O que foi aceito, corrigido, rejeitado ou adiado; autor/motivo; IDs dos comandos/resultados e próxima ação |
| Reutilização | Se a decisão pode orientar somente esta operação, este contrato ou outra condição explicitamente delimitada |

O motor de propostas combina leitura, correspondência, memória permitida e validações do domínio. Não ganha autoridade para gravar diretamente em vários módulos. A confirmação na ficha coordena comandos idempotentes; estes revalidam acesso, versões, saldos e dependências. O contrato lógico e seus relacionamentos ficam no [modelo de entidades](entities.md); não se cria um segundo cadastro de operações só para a IA.

Uma proposta pode ter valor bem extraído e vínculo de pagamento ambíguo. Mostrar essa distinção é mais útil que uma confiança única. Probabilidade numérica só entra após calibração em casos representativos; um score de similaridade ou explicação convincente não comprova correção. A evidência precisa ser acessível, inclusive quando contradiz a proposta.

## Exemplo de tratamento integrado

Caso a selecionar no trabalho real: contrato recorrente, cobrança e débito bancário potencialmente relacionados, com diferença de valor. A ficha reúne os documentos e o movimento, mostra referências/contraparte/período que sustentam a associação e verifica se já existe obrigação. A diferença permanece pendente; pagamento parcial, desconto, retenção e encargo são hipóteses até haver fundamento.

A pergunta concreta é sobre a informação que explica a diferença. Confirmar o contrato ou a contraparte pode avançar sem forçar a baixa integral. No efeito financeiro, conservar principal extinto, acréscimos, desconto, retenção e caixa aplicado nas bases corretas. O operador resolve a ocorrência numa ficha, com documentos ao alcance, em vez de receber alertas desconectados para cada arquivo. Um documento posterior pode completar a proposta sem duplicar reconhecimento ou caixa.

O exemplo numérico sintético do texto trazido pelo usuário ilustra essa interface; não é caso de validação nem resultado obtido com o acervo real. Ausência de ocorrência real elegível é lacuna de cobertura a registrar, não motivo para fabricar um sucesso.

## Perguntas progressivas que reduzem trabalho

Começar pelo que já foi informado ou consta de cadastro autorizado. Perguntar somente quando houver conflito ou informação necessária: organização administrada e titularidade das contas; referências gerenciais/contábeis existentes; alcance do lote. Essas perguntas são prioridades possíveis, não formulário obrigatório de três itens se a resposta já for conhecida.

Ordenar dúvidas por efeito bloqueado, impacto de interpretar errado, prazo e quantidade de casos realmente dependentes. Agrupar pelo mesmo significado, empresa, vigência e condição; semelhança de texto não basta. Mostrar os casos incluídos, suas diferenças relevantes e o que a resposta afetará. “Não sei”, “não se aplica” e “ver depois” são respostas válidas e geram pendência com responsável/próxima ação, sem resposta inventada.

Responder que um contrato se aplica a um conjunto prepara novas versões das propostas elegíveis. Não confirma os efeitos financeiros de todo o conjunto. Aceite em lote, quando implementado, tem seleção explícita, prévia dos efeitos por ocorrência, validação individual de escopo/versão e resultado por item; conflitos ficam pendentes, sem sucesso parcial escondido. A resposta e seu contexto são recuperáveis para evitar repetir a mesma pergunta desnecessariamente.

## Aprender com decisões revisadas, sob condições explícitas

O primeiro mecanismo é memória de exemplos revisados e regras publicadas com escopo; não pressupõe retreinamento automático, fine-tuning ou alteração dos pesos de um modelo. A memória recuperada é contexto de uma nova proposta, e não autorização para executar pagamento, publicar categoria ou alterar fatos.

Por padrão, a correção resolve a ocorrência revisada. Quando houver potencial de reaproveitamento, oferecer abrangência compreensível: somente esta operação; ocorrências deste contrato/versão; ou determinado tipo de operação/documento do fornecedor, naquela empresa e finalidade. Escolher uma abrangência maior apresenta exemplos afetados e condições/exceções antes de registrar a regra. O mesmo fornecedor pode fornecer equipamentos e manutenção; nome comum não define a finalidade econômica.

| Controle da memória/regra | Comportamento exigido |
|---|---|
| Origem | Decisão revisada, exemplos/fonte, autor, data, campo/efeito a que se refere e justificativa |
| Escopo | Empresa, permissões, contrato/contexto, tipo de operação e demais condições tipadas admitidas; sem compartilhamento implícito entre empresas |
| Alvo válido | Conceito/categoria existente, grupo, versão/plano aplicável e vigência; conceito ausente vira proposta separada de criação |
| Uso em nova ocorrência | Checar condições e versões, recuperar evidência permitida, indicar regra/exemplo e diferenças; não copiar valor, competência ou entidade sem validação |
| Conflito | Regras compatíveis competem com precedência explícita; conflito não resolvido produz pergunta/abstenção, não escolha silenciosa pela sugestão mais recente |
| Correção, expiração ou revogação | Suspender reutilização dependente quando fonte/decisão é corrigida, contrato deixa de ser vigente para a ocorrência, plano aplicável muda ou regra é revogada; invalidar resultados/caches pertinentes |
| Impacto no histórico | Preservar decisões e fatos anteriores; apresentar ocorrências potencialmente afetadas para revisão, sem reclassificar retroativamente ou reabrir período fechado |
| Exceção e recuperação | Registrar exceção sem destruir a regra válida nos demais casos; desfazer vínculo/efeito pelos comandos de correção/reversão do domínio |

O aprendizado precisa mostrar melhora em ocorrências posteriores. Aceitar muitas sugestões sem conferência independente pode apenas reproduzir um erro anterior. Escopo correto, validade da fonte e conflitos têm precedência sobre frequência de um padrão.

## Como IA, RAG, BI e núcleo econômico cooperam

M2 recebe e preserva fontes; M3 produz observações; M4 coordena caso, perguntas, proposta e revisão com os módulos donos dos efeitos. M1/M5/M6/M9 fornecem referências válidas; M7/M8 verificam reconhecimento, dívida, caixa e conciliação; M10 acompanha o trabalho; M11 apresenta consultas e explicações. Não se cria um novo módulo universal que substitua esses donos.

RAG recupera contratos, políticas e decisões anteriores permitidas. BI calcula diferenças, posições e recorrências com consultas estruturadas, grão e cobertura explícitos. A [sequência da IA](ai-sequence.md) e o [contrato RAG/BI](analytics-rag.md) delimitam contexto, orçamento e autoridade. Um VLM pode melhorar a observação visual, mas não conhece automaticamente a empresa nem resolve sozinho os vínculos. Providers externos continuam sujeitos à autorização de envio; este requisito não habilita nenhum serviço.

A primeira devolutiva pode organizar fontes, sugerir vínculos, exibir pendências e agenda e propor recorrências. Somente registros confirmados alimentam suas respectivas visões de realizado; observações, propostas e cenários continuam identificados. A interpretação econômica distingue cliente, transferência, financiamento, aporte, devolução, aquisição de ativo e consumo conforme evidência. A amostra não vira DRE ou balanço completo por ter sido classificada.

A mesma linguagem de pendências pode ser usada futuramente em integrações fiscais. Este requisito não decide adoção de emissão, apuração própria ou transmissão fiscal, nem habilita conectores; essas capacidades precisam de escopo e contratos próprios.

## Aceite da experiência e da capacidade de generalizar

| ID | Critério verificável | Evidência esperada |
|---|---|---|
| RC01-A | Entrada sem classificação prévia completa | Lote real heterogêneo preservado, formatos tratados e primeiro resultado útil com os metadados disponíveis |
| RC01-B | Entendimento delimitado | Perfil informado/observado/confirmado e cobertura distinguíveis; várias pessoas jurídicas e conta de titular diferente não são fundidas |
| RC01-C | Proposta útil por operação | Fontes, candidatos, efeitos e pendências juntos; próximo passo compreensível; busca realmente feita ou indisponibilidade declarada |
| RC01-D | Perguntas com efeito demonstrável | Número de perguntas/respostas, casos destravados e perguntas repetidas; resposta comum não confirma efeitos financeiros em massa |
| RC01-E | Menor esforço com correção | Tempo até primeira devolutiva útil e tempo ativo por operação, redigitação, interações e trocas de contexto comparados à rotina anterior |
| RC01-F | Memória restrita e corrigível | Decisão reaproveitada em caso posterior elegível, recusada em caso semelhante fora de escopo; correção/expiração/revogação suspende reutilização |
| RC01-G | Exceções e recuperação | Parcial, diferença, transferência, duplicata, lote e conflito concorrente; retomada/reversão preserva valores e explicação |
| RC01-H | Qualidade além da aceitação | Conferência independente de campos, vínculos e efeitos; erros por impacto, abstenções e cobertura; sugestões aceitas erradas aparecem na métrica |
| RC01-I | Generalização e acesso | Avaliação em ocorrências posteriores, sem vazamento do mesmo evento entre preparação e avaliação; documentos de empresa não autorizada não aparecem |
| RC01-J | Continuidade e disponibilidade | Jornada em Windows/celular, retomada em outra sessão, retorno ao contexto e matriz v47 preservada; etapas técnicas acessíveis sob demanda |

Separar preparação de regras/memória e avaliação temporal. Documentos, reenvios, comprovantes, parcelas e versões da mesma operação ficam no mesmo grupo para evitar que o mesmo caso seja conhecido nos dois lados. Na avaliação, usar somente informação disponível no corte de conhecimento correspondente; um documento posterior não pode explicar retrospectivamente uma sugestão como se já estivesse presente. Conservar gabarito independente e auditar uma amostra de aceites, rejeições e abstenções.

Registrar denominadores: fontes recebidas/lidas, campos cobertos, operações candidatas/elegíveis, propostas avaliadas, decisões e trabalhos concluídos. Comparar com a rotina v47/candidata nos mesmos tipos de caso, distinguindo execução fria e reutilização posterior; tempo de processamento e tempo ativo do operador são medidas separadas. Metas numéricas serão definidas com baseline observado, sem inventar acurácia, ganho ou número obrigatório de arquivos. Fixtures técnicas podem testar integridade; o aceite operacional usa exemplos reais autorizados e originais preservados, com evidência privada.

## Primeiro recorte verificável

V48-RC01 atravessa as fatias [R0–R3](execution.md) e permanece critério das demais. Primeiro recorte: uma amostra autorizada suficiente para demonstrar recebimento, entendimento revisável e uma proposta útil por contexto — incluindo ao menos um caminho documental e um bancário quando existirem fontes elegíveis — sem esperar todos os conectores, relatórios ou modelos. Selecionar e registrar as lacunas reais antes de prometer cobertura.

A demonstração deve incluir uma situação que o sistema consegue encaminhar e uma que exige esclarecimento, seguida de uma ocorrência posterior que testa reaproveitamento e outra que testa sua abstenção. O operador precisa conseguir conferir a fonte, corrigir o entendimento e continuar. Encerrar OCR, preencher um painel ou ter três telas acessíveis, isoladamente, não satisfaz V48-RC01.

[Operação assistida](assisted-operation.md) · [Núcleo econômico](economic-core.md) · [Bancos e extratos](banking-integration.md) · [Entidades e relações](entities.md) · [Continuidade v47](v47-continuity.md).
