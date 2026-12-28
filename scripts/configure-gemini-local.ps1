<#
.SYNOPSIS
Securely saves GEMINI_API_KEY locally for Anjalkaran Academy Phase 5 MCQ Audit.
Never prints the key, never commits to Git (writes to gitignored .env.gemini.local).
#>
$ErrorActionPreference = 'Stop'

Write-Host "=== ANJALKARAN ACADEMY — SECURE GEMINI API KEY SETUP ===" -ForegroundColor Cyan
Write-Host "Key is stored ONLY in gitignored .env.gemini.local (input hidden)." -ForegroundColor Yellow

$secKey = Read-Host "Enter GEMINI_API_KEY (input hidden)" -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secKey)
try {
  $plain = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr).Trim()
} finally {
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

if ([string]::IsNullOrWhiteSpace($plain) -or $plain.Length -lt 20) {
  throw "Invalid GEMINI_API_KEY."
}

$outPath = Join-Path (Get-Location) ".env.gemini.local"
Set-Content -Path $outPath -Value @(
  "# Gitignored local Gemini API key for Phase 5 MCQ Audit (anjalkaran-staging ONLY)",
  "GEMINI_API_KEY=$plain",
  "GEMINI_AUDIT_MODEL=gemini-2.5-flash"
) -Encoding UTF8

Write-Host "Saved GEMINI_API_KEY securely to .env.gemini.local (value hidden)." -ForegroundColor Green
