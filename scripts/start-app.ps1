# Opens Countdowns in its own app window, starting the local server first if needed.
# Used by the Desktop / Start menu shortcut (see scripts/install-shortcuts.ps1).
#   start-app.ps1         start (or reuse) the server and open the window
#   start-app.ps1 -Stop   stop the background server
# Written for Windows PowerShell 5.1, which every Windows PC has.
param([switch]$Stop)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$port = 3210 # not 3000, so it never clashes with `npm run dev`
$url = "http://localhost:$port"
$dataDir = Join-Path $root "data"
$pidFile = Join-Path $dataDir "app-server.pid"
$logFile = Join-Path $dataDir "app-server.log"
$buildId = Join-Path $root ".next\BUILD_ID"

function Test-Server {
  try { return (Invoke-WebRequest "$url/api/status" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 }
  catch { return $false }
}

function Stop-Server {
  if (Test-Path $pidFile) {
    $serverPid = Get-Content $pidFile -ErrorAction SilentlyContinue
    if ($serverPid) {
      # /T also ends the child processes `next start` spawns.
      & taskkill.exe /PID $serverPid /T /F 2>$null | Out-Null
    }
    Remove-Item $pidFile -ErrorAction SilentlyContinue
  }
}

# The build is out of date when any source file is newer than it.
function Test-BuildStale {
  if (-not (Test-Path $buildId)) { return $true }
  $built = (Get-Item $buildId).LastWriteTime
  $paths = "app", "components", "lib", "public" | ForEach-Object { Join-Path $root $_ }
  $newest = Get-ChildItem $paths -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  $config = Get-ChildItem (Join-Path $root "*") -Include "package.json", "next.config.ts" -File
  foreach ($f in @($newest) + @($config)) { if ($f -and $f.LastWriteTime -gt $built) { return $true } }
  return $false
}

function Show-Error($message) {
  Add-Type -AssemblyName PresentationFramework
  [System.Windows.MessageBox]::Show($message, "Countdowns") | Out-Null
}

if ($Stop) { Stop-Server; exit 0 }

New-Item -ItemType Directory -Force $dataDir | Out-Null
$stale = Test-BuildStale

if ((Test-Server) -and $stale) { Stop-Server } # restart on the new code

if (-not (Test-Server)) {
  if ($stale) {
    # Visible window: the first build (and any after an update) takes a minute.
    $build = Start-Process powershell.exe -WorkingDirectory $root -Wait -PassThru -ArgumentList @(
      "-NoProfile", "-Command",
      "Write-Host 'Getting Countdowns ready. This takes about a minute and only happens after an update.'; npm run build; exit `$LASTEXITCODE"
    )
    if ($build.ExitCode -ne 0) { Show-Error "Countdowns couldn't be built. Run 'npm run build' in $root to see why."; exit 1 }
  }
  $node = (Get-Command node.exe).Source
  $server = Start-Process $node -WorkingDirectory $root -WindowStyle Hidden -PassThru `
    -ArgumentList "node_modules\next\dist\bin\next", "start", "-p", "$port" `
    -RedirectStandardOutput $logFile -RedirectStandardError "$logFile.err"
  Set-Content $pidFile $server.Id
  $deadline = (Get-Date).AddSeconds(60)
  while (-not (Test-Server)) {
    if ($server.HasExited -or (Get-Date) -gt $deadline) {
      Show-Error "Countdowns' server didn't start. See $logFile.err."
      exit 1
    }
    Start-Sleep -Milliseconds 400
  }
}

# Its own window: no tabs or address bar. Chrome if installed, else Edge.
$browsers = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$browser = $browsers | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($browser) { Start-Process $browser "--app=$url" } else { Start-Process $url }
