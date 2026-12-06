# Operação e acesso ao candidato v48

Envelope: [#131](https://github.com/FelipeDalMolin/erp-docflow/issues/131).
Código: branch `feature/issue-131-v48-app` na worktree dedicada do docflow-host.
O candidato inclui as dependências documentais/de recursos das #122/#123.
Não houve merge na main nem alteração da v47 ou shared-dev.

## Endereço fixo e login

No Windows e no celular conectados à tailnet, use o endereço HTTPS privado da
v48 informado no canal privado. O formulário pede usuário e senha. A senha
pessoal funciona nos dois dispositivos; não há necessidade de solicitar links
de sessão. Ao expirar a sessão de 12 horas, basta entrar novamente.

O primeiro acesso usa uma senha inicial entregue pelo operador e exige definir
uma senha pessoal antes de consultar dados do ERP. A senha inicial não tem o
prazo de cinco minutos dos links antigos e deixa de funcionar após a troca.
Use de 12 a 128 caracteres; espaços e Unicode são preservados. Não há troca
periódica obrigatória. O menu **Minha senha** exige a senha atual e encerra
as sessões anteriores nos demais dispositivos.

A sessão usa cookie HttpOnly, SameSite=Strict e Secure quando servida por HTTPS.
Comandos autenticados exigem CSRF. A senha é armazenada como hash Argon2id com
salt aleatório (64 MiB, três passagens, paralelismo 1); duas verificações de hash
podem executar simultaneamente. A API limita credenciais a 4 KiB e registra
limites de oito tentativas por usuário e 60 por origem em 15 minutos no banco,
incluindo tentativas malsucedidas. As respostas não distinguem usuário inexistente,
senha incorreta ou conta inativa.

### Definição e recuperação pelo operador

No terminal do docflow-host, o comando abaixo pede a senha sem ecoá-la:

```bash
python3 /home/ops/Documents/Codex/v48-app-private/run_private.py \
  /home/ops/Documents/Codex/v48-app-private/venv/bin/python \
  -m erp_docflow_api.v48.cli set-password --user operador
```

A opção `--temporary` gera uma senha inicial aleatória com troca obrigatória;
sua saída é secreta e deve ser entregue somente ao titular, nunca em Issues,
PRs, arquivos públicos ou logs. Redefinir a senha revoga todas as sessões e
links anteriores. O usuário responsável continua sendo o mesmo ator do ERP,
com as mesmas empresas e permissões. Não há cadastro público ou recuperação por e-mail.

### Acesso local e contingência

| Local de uso | Endereço | Transporte |
|---|---|---|
| Navegador no docflow-host | `http://127.0.0.1:5182/` | Loopback do servidor |
| Navegador no Windows com túnel | `http://127.0.0.1:15182/` | SSH para o loopback do servidor |
| Índice de planejamento no Windows | `http://127.0.0.1:15181/` | Dossiê separado da aplicação |

`localhost` refere-se à máquina do navegador. O túnel alternativo pode ser
iniciado no Windows com `ssh -N -L 127.0.0.1:15182:127.0.0.1:5182 docflow-ops`,
quando o alias SSH estiver configurado. O formulário de senha também funciona
nessa origem. O atalho e `access-url` continuam disponíveis como contingência
do operador; não são o caminho cotidiano. Tokens de contingência conservam
cinco minutos/uso único e nunca são armazenados em logs.

A exposição continua privada via Tailscale Serve, restrita na política da
tailnet aos dispositivos autorizados e à porta da v48. Não há publicação
Cloudflare/Funnel, SSO corporativo nem autenticação multifator dentro do ERP.

### Verificação do login

A extensão da #131 foi validada com 106 testes backend, 18 frontend,
lint/typecheck/build e comparação de migrations/metadados. Os testes novos
cobrem entrada/saída/retorno, cookie HTTPS, troca obrigatória inicial, revogação
de sessões/links, CSRF/origem, respostas genéricas, limites concorrentes e
preservação de passphrases Unicode. Bancos/buckets de testes são separados
da empresa operacional. Verificar também a release servida após disponibilizar.

Referências: [Argon2id](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
e [autenticação](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
da OWASP; [API argon2-cffi](https://argon2-cffi.readthedocs.io/en/stable/howto.html).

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
