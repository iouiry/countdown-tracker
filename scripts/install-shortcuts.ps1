# Adds a "Countdowns" shortcut to the Desktop and the Start menu.
#   install-shortcuts.ps1             add them
#   install-shortcuts.ps1 -Uninstall  remove them (and stop the background server)
param([switch]$Uninstall)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$launcher = Join-Path $PSScriptRoot "start-app.ps1"
$places = @(
  (Join-Path ([Environment]::GetFolderPath("Desktop")) "Countdowns.lnk"),
  (Join-Path ([Environment]::GetFolderPath("Programs")) "Countdowns.lnk")
)

if ($Uninstall) {
  & $launcher -Stop
  foreach ($p in $places) { Remove-Item $p -ErrorAction SilentlyContinue; Write-Host "Removed $p" }
  exit 0
}

$shell = New-Object -ComObject WScript.Shell
foreach ($p in $places) {
  $lnk = $shell.CreateShortcut($p)
  $lnk.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
  $lnk.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$launcher`""
  $lnk.WorkingDirectory = $root
  $lnk.IconLocation = (Join-Path $root "app\favicon.ico") + ",0"
  $lnk.Description = "Live release countdowns for movies, shows and games"
  $lnk.WindowStyle = 7 # minimized, so the launcher doesn't flash a console
  $lnk.Save()
  Write-Host "Created $p"
}
