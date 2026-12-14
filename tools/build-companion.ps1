# Builds the desktop companion from the web app in this folder.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools\build-companion.ps1
#        [-Runtime D:\path\to\install] [-DesktopShortcut]
#
# -Runtime is the install folder. On first use it must contain an extracted
# official Electron distribution (win32-x64). The default is a per-user
# Programs folder: the Chromium sandbox failed to initialise when the runtime
# was launched from a sandboxed workspace folder, so do not run the pet from
# there. The pet is started through a shortcut (no extra arguments, sandbox on).
param(
  [string]$Runtime = (Join-Path $env:LOCALAPPDATA 'Programs\Weatherleaf'),
  [switch]$DesktopShortcut
)

$ErrorActionPreference = 'Stop'
$source = (Split-Path -Parent $PSScriptRoot)
$app = Join-Path $Runtime 'resources\app'
$appFolder = Split-Path -Parent $Runtime

if (-not (Test-Path (Join-Path $Runtime 'resources'))) {
  throw "No Electron distribution found at '$Runtime'. Extract electron-v<version>-win32-x64.zip there first."
}
if (-not (Test-Path $appFolder)) { New-Item -ItemType Directory -Force -Path $appFolder | Out-Null }

# 1. Web app (runtime files only).
$web = Join-Path $app 'web'
$cityFile = Join-Path $source 'js/cn-locations.js'
if (!(Test-Path $cityFile)) { throw 'Run tools/prepare-cities.ps1 first.' }
if (Test-Path $web) { throw 'Use a fresh, dedicated Electron directory.' }
New-Item -ItemType Directory -Force -Path $web | Out-Null
foreach ($item in 'index.html', 'styles.css') {
  Copy-Item -LiteralPath (Join-Path $source $item) -Destination $web
}
$client = Join-Path $web 'js'
New-Item -ItemType Directory -Path $client | Out-Null
foreach ($item in 'main.js', 'icons.js', 'wide-scene.js', 'dog-record.js', 'demo.js', 'solar.js', 'weather.js', 'city-search.js', 'cn-locations.js') {
  Copy-Item -LiteralPath (Join-Path $source "js/$item") -Destination $client
}

# Include the render-only files. The desktop build does not ship preview captures.
$pixelPreview = Join-Path $web 'prototype-2d'
New-Item -ItemType Directory -Path $pixelPreview -Force | Out-Null
$pixelSource = Join-Path $source 'prototype-2d'
foreach ($item in 'index.html', 'style.css', 'display-mode.js', 'main.js', 'courtyard.js', 'panorama.js', 'live-profile.js', 'weather-motion.js', 'seasons.js', 'sky.js', 'yard-life.js', 'labrador.js', 'dreams.js', 'dream-art.js', 'day-dreams.js', 'fixtures.js', 'garden.js', 'engine') {
  Copy-Item -LiteralPath (Join-Path $pixelSource $item) -Destination $pixelPreview -Recurse
}

# 2. Shell: main process, preload, icons.
Copy-Item (Join-Path $source 'companion\*') -Destination $app -Recurse -Force

# 3. Weatherleaf runtime and shortcut.
$petName = 'Weatherleaf'
$runtimeExe = Join-Path $Runtime 'Weatherleaf.exe'
foreach ($candidate in 'yifang-pet.exe','electron.exe') {
  $original = Join-Path $Runtime $candidate
  if ((Test-Path $original) -and -not (Test-Path $runtimeExe)) {
    Rename-Item -LiteralPath $original -NewName 'Weatherleaf.exe'
  }
}
$icon = Join-Path $app 'icon.ico'
$shortcutPath = Join-Path $Runtime ($petName + '.lnk')
$shell = New-Object -ComObject WScript.Shell
$targets = @($shortcutPath)
if ($DesktopShortcut) { $targets += Join-Path ([Environment]::GetFolderPath('Desktop')) ($petName + '.lnk') }
foreach ($target in $targets) {
  $shortcut = $shell.CreateShortcut($target)
  $shortcut.TargetPath = $runtimeExe
  $shortcut.Arguments = ''
  $shortcut.WorkingDirectory = $Runtime
  $shortcut.IconLocation = "$icon,0"
  $shortcut.Description = 'Weatherleaf - desktop companion'
  $shortcut.Save()
}

$files = (Get-ChildItem $app -Recurse -File | Measure-Object Length -Sum)
Write-Output "Companion built: $shortcutPath"
Write-Output ("App files: {0}, {1:N1} MB; runtime: Electron {2}" -f $files.Count, ($files.Sum / 1MB), (Get-Content (Join-Path $Runtime 'version')))
if ($DesktopShortcut) { Write-Output ("Desktop shortcut: {0}" -f (Join-Path ([Environment]::GetFolderPath('Desktop')) ($petName + '.lnk'))) }
