# Operação e acesso ao candidato v48

Envelope: [#131](https://github.com/FelipeDalMolin/erp-docflow/issues/131).
Código: branch `feature/issue-131-v48-app` na worktree dedicada do docflow-host.
O candidato inclui as dependências documentais/de recursos das #122/#123.
Não houve merge na main nem alteração da v47 ou shared-dev.

## Endereços e autenticação

| Local de uso | Endereço | Como chega ao serviço |
|---|---|---|
| Navegador no docflow-host | `http://127.0.0.1:5182/` | Loopback do servidor |
| Navegador no Windows | `http://127.0.0.1:15182/` | Túnel SSH para `127.0.0.1:5182` no servidor |
| Índice de planejamento no Windows | `http://127.0.0.1:15181/` | Dossiê separado da aplicação |

`localhost` sempre significa a máquina na qual o navegador está executando.
Digitar a porta 5182 no Windows não acessa o loopback do servidor remoto.

No Windows, execute `tools/v48_app/Abrir-DocFlow-v48.cmd` (ou o `.ps1`).
O atalho utiliza a configuração SSH existente `docflow-ops`, mantém o túnel em
segundo plano e emite um link descartável. Não armazena senha nem imprime token.
A sessão dura até 12 horas; reexecute o atalho se a sessão expirar.

Túnel manual, em PowerShell no Windows, mantendo essa janela aberta:

```powershell
ssh -N -L 127.0.0.1:15182:127.0.0.1:5182 docflow-ops
```

No terminal Linux do docflow-host, o launcher privado emite o acesso para
o navegador do próprio servidor:

```bash
python3 /home/ops/Documents/Codex/v48-app-private/run_private.py \
  /home/ops/Documents/Codex/v48-app-private/venv/bin/python \
  -m erp_docflow_api.v48.cli access-url --port 5182
```

Use `--port 15182` para abrir o link no Windows com túnel ativo. O link é secreto,
vale cinco minutos e só pode ser utilizado uma vez. Não copiá-lo para Issues ou logs.

## Persistência, serviços e release

Raiz privada: `/home/ops/Documents/Codex/v48-app-private`, fora da worktree.
`runtime.env` e credenciais ficam privados (0600); raiz e evidências com 0700/umask
0077. Banco 15432, S3 19000, API/web 5182. Nenhuma porta é vinculada à rede pública.

Unidades de usuário: `docflow-v48-postgres`, `docflow-v48-storage`,
`docflow-v48-api`, `docflow-v48-worker`. O dossiê continua na unidade/porta anterior.

```bash
systemctl --user status docflow-v48-api docflow-v48-worker
curl -fsS http://127.0.0.1:5182/version.json
```

O deployment copia código, migrations, build web e política de recursos para
`releases/<commit>`. `deployment.json` e `release.json` identificam o commit e
os hashes dos arquivos. Editar a worktree não altera a versão servida.

```bash
python3 tools/v48_app/deploy.py \
  --checkout /home/ops/Documents/Codex/erp-docflow-worktrees/v48-app \
  --private-root /home/ops/Documents/Codex/v48-app-private
```

Esse comando exige branch feature limpa e build concluído. Não instala dependências
nem executa migrations implicitamente. Revise e teste migrations e o lockfile antes
de cada atualização. Preserve a release anterior e backups; rollback de código não
reverte fatos financeiros ou schema por conta própria.

## Backup e restauração

`tools/v48_app/backup_restore.py` deve ser executado pelo launcher privado com
API/worker v48 parados por uma janela curta. Ele mantém PostgreSQL/S3 disponíveis,
gera dump e cópia dos objetos, verifica hashes e restaura em **nova** base e
**novo** bucket. Nunca sobrescreve a base operacional ou o original.

O manifesto privado registra hashes, contagens, caminhos e destinos restaurados.
A prova realizada verificou os 109 originais e as contagens das tabelas. Os backups
estão no mesmo host: são prova de restauração, não cópia externa contra perda física.
Retenção e réplica externa precisam de política própria.

## Roteiro de teste pelo usuário

1. Abra Caixa de entrada e um documento real; navegue pelas páginas.
2. Consulte texto nativo e, se necessário, peça OCR ou VLM de uma página.
3. Corrija e registre a revisão. Observe que nenhuma obrigação foi criada.
4. Cadastre/vincule contraparte ou ativo; consulte sua ficha e fontes.
5. Reconheça explicitamente a obrigação e suas parcelas.
6. Cadastre conta, confira o preview de um CSV/OFX e confirme a importação.
7. Destine movimentos a parcelas; teste parcial, agrupamento e reversão.
8. Confira caixa/competência e feche um mês conciliado; baixe o pacote.

O ambiente Movimento contém dados reais e suas confirmações serão persistidas.
Os testes automatizados de gravação usaram uma base separada, não preencheram
o financeiro operacional com fixtures e não aceitaram documentos em seu nome.

[Cobertura e limites funcionais](v48-application.md) ·
[Comandos de build e testes](../../apps/api/pyproject.toml).

## Compatibilidade de build

TypeScript 7 executa `tsc`; o alias `typescript` aponta à API TypeScript 6 para o
parser ESLint, conforme a [orientação oficial de coexistência](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0).
PDF.js e suas fontes/CMaps/WASM são empacotados localmente, seguindo sua
[API de renderização](https://mozilla.github.io/pdf.js/examples/). O navegador
verificado não enviou requisições externas durante a avaliação.
