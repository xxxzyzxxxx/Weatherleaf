const { execFile } = require('node:child_process');
const path = require('node:path');
const { promisify } = require('node:util');

const run = promisify(execFile);
// Use Windows PowerShell's WinRT projection. Only the rounded position leaves this process.
const locate = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$locator = [Windows.Devices.Geolocation.Geolocator,Windows.Devices.Geolocation,ContentType=WindowsRuntime]::new()
$locator.DesiredAccuracyInMeters = 3000
$operation = $locator.GetGeopositionAsync([TimeSpan]::FromMinutes(1), [TimeSpan]::FromSeconds(8))
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Length -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'
} | Select-Object -First 1
$type = [Windows.Devices.Geolocation.Geoposition,Windows.Devices.Geolocation,ContentType=WindowsRuntime]
$coordinate = $asTask.MakeGenericMethod($type).Invoke($null, @($operation)).GetAwaiter().GetResult().Coordinate
if (!$coordinate -or $coordinate.Accuracy -gt 25000 -or $coordinate.PositionSource.ToString() -eq 'Default') {
  exit 1
}
$point = $coordinate.Point.Position
[PSCustomObject]@{
  latitude = [Math]::Round($point.Latitude, 2)
  longitude = [Math]::Round($point.Longitude, 2)
} | ConvertTo-Json -Compress
`;

async function windowsLocation() {
  if (process.platform !== 'win32') return null;
  try {
    const powershell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const { stdout } = await run(powershell, ['-NoProfile', '-NonInteractive', '-Command', locate],
      { windowsHide: true, timeout: 12000 });
    const { latitude, longitude } = JSON.parse(stdout);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
    return { latitude, longitude };
  } catch {
    return null;
  }
}

module.exports = { windowsLocation };
