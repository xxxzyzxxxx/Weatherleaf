$ErrorActionPreference = 'Stop'
$uri = 'https://raw.githubusercontent.com/qwd/LocationList/master/China-City-List-latest.csv'
$csv = [IO.Path]::GetTempFileName()
try {
  Invoke-WebRequest -UseBasicParsing -Uri $uri -OutFile $csv -TimeoutSec 30
  $rows = Get-Content -LiteralPath $csv -Encoding UTF8 | Select-Object -Skip 1 | ConvertFrom-Csv
  $data = foreach ($row in $rows) {
    if (!$row.Location_Name_ZH -or !$row.Location_ID -or !$row.Latitude -or !$row.Longitude) { throw 'Invalid city data' }
    if ($row.Location_ID -notmatch '^[0-9]+$') { continue }
    $entry = @($row.Location_ID,$row.Location_Name_ZH,$row.Location_Name_EN,$row.Adm1_Name_ZH,$row.Adm2_Name_ZH,[double]$row.Latitude,[double]$row.Longitude,$row.ISO_3166_1)
    ConvertTo-Json -InputObject $entry -Compress
  }
  if ($data.Count -lt 1000) { throw 'Incomplete city data' }
  $file = Join-Path $PSScriptRoot '../js/cn-locations.js'
  [IO.File]::WriteAllText($file, "export const locations = [" + ($data -join ",`n") + "];", [Text.UTF8Encoding]::new($false))
  Write-Output "Local city index: $($data.Count)"
} finally {
  Remove-Item -LiteralPath $csv -Force
}
