# Stop Prelegal and remove its container.
Set-Location -LiteralPath (Join-Path $PSScriptRoot "..") -ErrorAction Stop

docker compose down
exit $LASTEXITCODE
