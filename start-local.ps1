# Starts the Pongal static site (http://localhost:8080) and local dev API (http://127.0.0.1:8787)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not (Test-Path "$root\serverless\.dev.vars")) {
  Copy-Item "$root\serverless\.dev.vars.example" "$root\serverless\.dev.vars"
}

$apiJob = Start-Process -FilePath "py" -ArgumentList "`"$root\serverless\local-worker-dev.py`"" -PassThru -WindowStyle Minimized
Write-Host "Started Local Auth & Data API on http://127.0.0.1:8787 (PID: $($apiJob.Id))"
Write-Host "Starting Static Website on http://localhost:8080/index.html (Admin: http://localhost:8080/admin/login.html)"
Write-Host "Press Ctrl+C to stop the static server."

try {
  py -m http.server 8080 --directory "$root"
} finally {
  if ($apiJob -and -not $apiJob.HasExited) {
    Stop-Process -Id $apiJob.Id -Force
  }
}
