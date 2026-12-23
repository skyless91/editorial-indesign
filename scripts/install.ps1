param(
  [string]$AntigravityPluginsDir = "$env:USERPROFILE\.gemini\config\plugins",
  [string]$CodexSkillsDir = ""
)
$ErrorActionPreference = 'Stop'

$sourceDir = Split-Path -Parent $PSScriptRoot
$targetDir = Join-Path $AntigravityPluginsDir 'editorial-indesign'

$srcFull = [System.IO.Path]::GetFullPath($sourceDir).TrimEnd('\')
$dstFull = [System.IO.Path]::GetFullPath($targetDir).TrimEnd('\')

if (-not (Test-Path -LiteralPath $AntigravityPluginsDir)) {
  New-Item -ItemType Directory -Path $AntigravityPluginsDir -Force | Out-Null
}

if ($srcFull -ieq $dstFull) {
  Write-Host "Running directly from the installed directory ($dstFull). Skipping file copy and updating configuration only." -ForegroundColor Yellow
} else {
  if (-not (Test-Path -LiteralPath $targetDir)) {
    New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
  }
  # Copy files in place so reinstalling works even if a host holds a handle on $targetDir.
  # Skip repository and local test artifacts.
  $exclude = @('.git', '.smoke-out', '.verify-v4', 'node_modules')
  Get-ChildItem -LiteralPath $sourceDir -Force | Where-Object { $_.Name -notin $exclude } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $targetDir -Recurse -Force
  }
}

# Rewrite mcp_config.json with forward-slash path to the installed server.mjs
$serverPath = (Join-Path $targetDir 'server.mjs') -replace '\\', '/'
$mcpConfig = @{
  mcpServers = @{
    'editorial-indesign' = @{
      command = 'node'
      type = 'stdio'
      args = @($serverPath)
    }
  }
} | ConvertTo-Json -Depth 5

[System.IO.File]::WriteAllText((Join-Path $targetDir 'mcp_config.json'), $mcpConfig + "`n", [System.Text.Encoding]::UTF8)

Write-Host "Antigravity plugin ready at: $targetDir" -ForegroundColor Green
Write-Host "MCP server configured at: $serverPath"

if ($CodexSkillsDir) {
  $destSkill = Join-Path $CodexSkillsDir 'editorial-presentations'
  $destSkillFull = [System.IO.Path]::GetFullPath($destSkill).TrimEnd('\')
  $srcSkillFull = [System.IO.Path]::GetFullPath((Join-Path $targetDir 'skills\editorial-presentations')).TrimEnd('\')
  if ($srcSkillFull -ieq $destSkillFull) {
    Write-Host "Codex skill already points to the same directory ($destSkillFull). Skipping copy." -ForegroundColor Yellow
  } else {
    New-Item -ItemType Directory -Path $CodexSkillsDir -Force | Out-Null
    if (Test-Path -LiteralPath $destSkill) { Remove-Item -LiteralPath $destSkill -Recurse -Force }
    Copy-Item -LiteralPath $srcSkillFull -Destination $destSkill -Recurse -Force
    Write-Host "Skill copied for Codex to: $destSkill" -ForegroundColor Green
  }
}

Write-Host ""
Write-Host "=== Claude Code ===" -ForegroundColor Cyan
Write-Host "claude --plugin-dir `"$targetDir`""
Write-Host ""
Write-Host "=== Codex (~/.codex/config.toml) ===" -ForegroundColor Cyan
Write-Host "[mcp_servers.editorial-indesign]"
Write-Host "command = `"node`""
Write-Host "args = [`"$serverPath`"]"
