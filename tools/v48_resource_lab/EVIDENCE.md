# Evidência do spike de recursos

Issue #123 / envelope #121. Execução no `docflow-host`, 05/12/2026 UTC. Apenas cargas sintéticas nesta evidência; não declara benchmark de modelo, precisão documental ou capacidade de produção.

Ambiente observado: systemd 255.4, cgroup v2, usuário sem Docker/sudo não interativo. Os controladores cpu/memory/pids estão disponíveis no systemd de usuário. Não foi necessário alterar privilégios, serviços existentes, CI ou o benchmark v1alpha.

`python3 -m unittest discover -s tools/v48_resource_lab -v`: **7 testes passaram**. A prova real `prove_host.py` confirmou:

| Ensaio | Resultado | Evidência principal |
|---|---|---|
| Filho aloca 20 MiB | SUCCESS | Pico agregado 36.536.320 bytes; 4 PIDs observados |
| Três filhos disputam CPU | SUCCESS | Contador `nr_throttled > 0`; quota efetiva verificada |
| Criar socket IP | SUCCESS | Criação negada no processo do workload |
| Exit code 7 | FAILED esperado | Falha não convertida em sucesso |
| Workload de 30 s | TIMEOUT esperado | Encerrado após aproximadamente 8 s |
| Alocação de 256 MiB em grupo de 64 MiB | OOM esperado | `memory.peak=67.108.864`, contador de OOM / resultado systemd, medição final completa |
| Segundo controlador concorrente | REJECTED esperado | `GLOBAL_SLOT_BUSY`; primeiro job concluiu normalmente |

Antes de liberar cada workload, o controlador conferiu `memory.max/high/swap.max` e `cpu.max`. O coletor final permaneceu no mesmo cgroup (inode conferido), incluindo no OOM. A unidade não ficou ativa ao fim dos testes.

Uma execução inicial do teste de alocação, com `memory.high=48 MiB`, foi limitada por pressão e chegou ao timeout antes de OOM. O teste de teto rígido foi separado em `probe_oom` com high=max=64 MiB; as classes nativo/OCR e VLM não foram relaxadas. Pressão e teto rígido têm efeitos diferentes e ambos devem ser observados.

Limites: o slot é global para este executor/usuário/host, não para programas que o contornem; a admissão por memória livre é uma fotografia; o controlador externo é excluído do consumo do workload; não há fila durável nem provider promovido. O ensaio de 64 MiB não demonstra que um VLM caiba ou tenha latência aceitável. Os relatórios brutos permanecem privados fora de Git.
