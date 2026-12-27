param([string]$Model='gemini-3.1-flash-lite')
$ErrorActionPreference = 'Stop'
if ($Model -notmatch '^gemini-[a-zA-Z0-9.-]+$') { throw 'Check the model ID.' }
$file = Join-Path $PSScriptRoot '.env'
$config = [IO.File]::ReadAllText($file)
$prompt = Read-Host 'Paste your Google AI Studio key and press Enter' -AsSecureString
try {
  $key = [Net.NetworkCredential]::new('', $prompt).Password.Trim()
  if ($key -notmatch '^[A-Za-z0-9_.-]{16,}$') { throw 'Paste only the API key.' }
  $config = [regex]::Replace($config, '(?m)^GEMINI_(API_KEY|MODEL)=[^\r\n]*\r?\n?', '')
  $config = $config.TrimEnd() + "`r`nGEMINI_API_KEY=$key`r`nGEMINI_MODEL=$Model`r`n"
  [IO.File]::WriteAllText($file, $config, [Text.UTF8Encoding]::new($false))
} finally {
  $prompt.Dispose()
  $key = $config = $null
}
node --env-file="$file" "$PSScriptRoot/check-connections.mjs" gemini

