param([switch]$NoOpen)
$ErrorActionPreference = 'Stop'
$baseUrl = 'http://127.0.0.1:15182'
$listener = Get-NetTCPConnection -LocalPort 15182 -State Listen -ErrorAction SilentlyContinue
if (-not $listener) {
    $ssh = (Get-Command ssh).Source
    # The remote session keeps the existing user service manager available.
    $sshArguments = '-T -o BatchMode=yes -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o ServerAliveCountMax=3 -L 127.0.0.1:15182:127.0.0.1:5182 docflow-ops "systemctl --user start docflow-v48-postgres docflow-v48-storage docflow-v48-api docflow-v48-worker && exec sleep infinity"'
    Start-Process -FilePath $ssh -ArgumentList $sshArguments -WindowStyle Hidden | Out-Null
}
$ready = $false
for ($attempt = 0; $attempt -lt 20; $attempt++) {
    try {
        $version = Invoke-RestMethod -Uri "$baseUrl/version.json" -TimeoutSec 2
        if ($version.artifact -ne 'erp-docflow-v48-application') {
            throw 'A porta 15182 pertence a outra aplicação.'
        }
        $ready = $true
        break
    } catch { Start-Sleep -Milliseconds 500 }
}
if (-not $ready) { throw 'Não foi possível abrir o túnel. Confira a conexão SSH docflow-ops.' }
$accessUrl = (& ssh -T -o BatchMode=yes docflow-ops 'python3 /home/ops/Documents/Codex/v48-app-private/run_private.py /home/ops/Documents/Codex/v48-app-private/venv/bin/python -m erp_docflow_api.v48.cli access-url --port 15182' | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $accessUrl -notmatch '^http://127\.0\.0\.1:15182/#access=[A-Za-z0-9_-]+$') {
    throw 'Não foi possível emitir o acesso privado.'
}
if ($NoOpen) { $accessUrl } else {
    Start-Process -FilePath $accessUrl
    Write-Host 'ERP DocFlow v48 aberto. Acesso local: http://127.0.0.1:15182/'
}
