# Build and start Prelegal.
Set-Location -LiteralPath (Join-Path $PSScriptRoot "..") -ErrorAction Stop

docker compose up --build --detach --wait
if ($LASTEXITCODE -ne 0) {
    docker compose logs --tail 50
    Write-Error "Prelegal did not start."
    exit 1
}

Write-Host "Prelegal is running at http://localhost:8000"
