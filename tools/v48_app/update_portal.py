"""Attach verified application access to the existing planning dossier, using CAS."""

import argparse
import hashlib
import json
from pathlib import Path
import zipfile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--index", type=Path, required=True)
    parser.add_argument("--private-root", type=Path, required=True)
    parser.add_argument("--expected-sha256", required=True)
    parser.add_argument("--commit", required=True)
    args = parser.parse_args()
    index = args.index.resolve(strict=True)
    original = index.read_bytes()
    sha = hashlib.sha256(original).hexdigest()
    if sha != args.expected_sha256:
        raise SystemExit("Portal changed since inspection; review before retrying")
    backup = args.private_root / "backups" / ("portal-" + sha + ".html")
    backup.parent.mkdir(parents=True, exist_ok=True)
    if not backup.exists():
        backup.write_bytes(original)
        backup.chmod(0o600)
    text = original.decode("utf-8")
    if 'id="v48-application-access"' in text:
        raise SystemExit("Application card already present")
    card = f"""<section id="v48-application-access" class="outline" aria-labelledby="application-title">
<p class="eyebrow">Aplicação disponível · candidato privado · 05/12/2026</p>
<h2 id="application-title" style="margin-top:.2em">A v48 já pode ser testada</h2>
<p>Acervo real de 109 documentos, revisão, cadastros, contratos, obrigações,
extratos, conciliação e fechamento. PostgreSQL e originais próprios; v47 e
shared-dev preservados. As confirmações no ambiente Movimento serão persistidas.</p>
<div class="start"><a id="v48-open-app" href="http://127.0.0.1:15182/">Abrir a aplicação v48 <span>↗</span></a>
<a href="acesso-v48.zip" download>Baixar atalho de acesso para Windows <span>↓</span></a></div>
<p>O atalho cria o túnel SSH e a sessão. No Windows: porta <code>15182</code>.
No navegador do docflow-host: porta <code>5182</code>. Localhost sempre se refere
à máquina do navegador; o índice de planejamento continua separado.</p>
<p><a href="https://github.com/FelipeDalMolin/erp-docflow/blob/feature/issue-131-v48-app/docs/implementation/v48-application.md">Cobertura implementada e limites das 24 funções</a> ·
<a href="https://github.com/FelipeDalMolin/erp-docflow/blob/feature/issue-131-v48-app/docs/implementation/v48-operations.md">Acesso, operação e restauração</a></p>
<small>Release {args.commit[:12]} · 96 testes backend, 14 frontend e prova de
restauração dos 109 originais. VLM permanece experimental; aceite humano obrigatório.</small>
</section>
<script>(()=>{{const link=document.getElementById('v48-open-app');const u=new URL(location.href);u.port=location.port==='5181'?'5182':'15182';u.pathname='/';u.search='';u.hash='';link.href=u.href;}})();</script>
"""
    anchor = "<h2>Execução e evidências</h2>"
    if anchor not in text:
        raise SystemExit("Expected dossier anchor not found")
    text = text.replace(anchor, card + anchor, 1)
    text = text.replace(
        "O que falta para implementar o ERP", "Histórico do planejamento e dos ensaios"
    )
    text = text.replace(
        "política do produto ainda pendente de integração.",
        "limites agora conectados à fila da aplicação candidata.",
    )
    text = text.replace(
        "Este portal não é o ERP v48 operacional.",
        "Este portal documenta o desenho; o acesso à aplicação e sua cobertura atual estão abaixo.",
    )
    index.write_text(text, encoding="utf-8")
    with zipfile.ZipFile(
        index.parent / "acesso-v48.zip", "w", zipfile.ZIP_DEFLATED
    ) as archive:
        for name in ("Abrir-DocFlow-v48.cmd", "Abrir-DocFlow-v48.ps1"):
            data = Path(__file__).with_name(name).read_bytes()
            if name.endswith(".ps1") and not data.startswith(b"\xef\xbb\xbf"):
                data = b"\xef\xbb\xbf" + data
            archive.writestr(name, data)
    record = {
        "application_commit": args.commit,
        "previous_index_sha256": sha,
        "index_sha256": hashlib.sha256(index.read_bytes()).hexdigest(),
        "issue": 131,
        "product_runtime_separate": True,
    }
    (index.parent / "application-deployment.json").write_text(
        json.dumps(record, indent=2)
    )
    print(json.dumps(record))


if __name__ == "__main__":
    main()
