param([Parameter(Mandatory=$true)][string]$Script)
$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $Script)) {
  throw "ExtendScript file not found: $Script"
}

try {
  $app = New-Object -ComObject InDesign.Application
} catch {
  throw "Could not connect to Adobe InDesign via COM. Verify that Adobe InDesign is installed on Windows. Details: $($_.Exception.Message)"
}

$code = [System.IO.File]::ReadAllText($Script, [System.Text.Encoding]::UTF8)
$code = $code -replace '^#target indesign\r?\n', ''
$null = $app.DoScript($code, 1246973031)
