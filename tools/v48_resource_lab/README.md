# v48 resource lab

Spike independente da Issue #123, envelope #121. Executa um programa local confiável em unidade systemd de usuário com cgroup v2. Não é worker/fila do produto, não integra o harness v1alpha e não promove provider.

## Requisitos e execução

Linux, cgroup v2, systemd de usuário com controladores cpu/memory/pids e Python 3.12 ou 3.13. Somente biblioteca padrão; não há dependências de terceiros nem lock de pacotes a resolver. O resultado registra versão Python, kernel, hashes da política e do executável. O experimento registra separadamente commit, dependências/pesos e inputs do programa executado.

```bash
python3 -m unittest discover -s tools/v48_resource_lab -v
python3 tools/v48_resource_lab/run.py --class probe \
  --output-root /caminho/privado/fora-do-git -- /usr/bin/python3 -c 'print("ok")'
```

O diretório de resultados precisa pertencer ao usuário e ter modo 0700. stdout/stderr/argumentos podem conter dados privados e nunca devem ser publicados. O resumo impresso não inclui argumentos nem conteúdo do documento.

Classes: `probe` 64 MiB/1 CPU/8 s; `probe_oom` 64 MiB/1 CPU/15 s com high=max somente para exercitar o teto rígido; `native_ocr` 4 GiB/2 CPU/300 s; `local_vlm_small` 12 GiB/2 CPU/900 s. O `probe` comum pressiona a partir de 48 MiB: throttling pode levar ao timeout antes de atingir OOM. Swap zero, um slot, reserva de 5 GiB no host e amostragem a cada 50 ms. O tempo do controlador/finalização é registrado separado do tempo do workload. Uma única tentativa por invocação; retries exigem nova execução explícita e não são automáticos.

## Garantias e limites

- `flock` compartilhado pelo usuário e nome fixo da unidade impedem sobreposição dos jobs deste executor. Não controlam processos iniciados fora dele ou por outro usuário.
- O supervisor aguarda o controlador conferir limites efetivos antes de executar o workload. `memory.max/high/swap.max` e `cpu.max` diferentes do solicitado falham fechados.
- Worker, executável e descendentes pertencem ao mesmo grupo. Modelo deve ser CLI local; não é permitido apontar para um runtime de inferência já ativo fora do grupo.
- `RestrictAddressFamilies=AF_UNIX` bloqueia criação de sockets IP no workload. Pesos precisam existir antes do job. Isso não é sandbox para código hostil: não execute programas não confiáveis e não trate texto do documento como comando.
- Timeout encerra o grupo do processo; stop/erro também encerra a unidade inteira. O slot só é liberado depois do stop. `OOMPolicy=kill` evita deixar descendentes após OOM.
- `memory.peak` do kernel inclui memória cobrada e cache; RSS somado pode contar páginas compartilhadas mais de uma vez. PSS/RSS e amostragem são métricas auxiliares, não substitutos do pico do cgroup.
- `ExecStopPost` coleta os contadores finais, inclusive em OOM. Falha/incompletude de medição nunca vira sucesso. O controlador externo de baixo custo não participa do orçamento do workload e é explicitamente excluído.
- Não implementa fila durável, lease distribuído, autenticação ERP, storage ou API. Não estabelece SLA de inferência.

Se o controlador for interrompido abruptamente, a unidade mantém `RuntimeMaxSec` e termina sozinha; novas execuções recusam unidade ativa. Parada manual restrita ao laboratório:

```bash
XDG_RUNTIME_DIR=/run/user/$(id -u) systemctl --user stop docflow-v48-resource-job.service
```

Primeiro provar sucesso com subprocesso, concorrência, timeout, OOM pequeno e negação de socket IP. Só depois processar documentos/pesos locais autorizados. Não alterar o alvo de 4 GiB nem a autorização de dados do benchmark v1alpha.

Referências primárias: [cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html) e [systemd resource control](https://www.freedesktop.org/software/systemd/man/latest/systemd.resource-control.html).
