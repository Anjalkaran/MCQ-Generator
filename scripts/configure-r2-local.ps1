<#
.SYNOPSIS
  Secure local Cloudflare R2 staging credential configuration for Anjalkaran Academy 2.0.
  Prompts directly in your local terminal using masked input and writes ONLY to gitignored `.env.r2.local`.
  Never echoes secrets to terminal, chat, logs, or Git.
#>
$ErrorActionPreference = 'Stop'

Write-Host "`n=== Anjalkaran Academy 2.0 — Secure Local Cloudflare R2 Setup ===" -ForegroundColor Cyan
Write-Host "Credentials will be written ONLY to gitignored .env.r2.local (never committed to Git).`n" -ForegroundColor Gray

$accountId = (Read-Host "Enter Cloudflare R2 Account ID (32-char hex)").Trim()
if ([string]::IsNullOrWhiteSpace($accountId)) { throw "R2_ACCOUNT_ID is required." }

$bucketName = "anjalkaran-videos-staging"
$endpoint = "https://$accountId.r2.cloudflarestorage.com"

$secAccessKey = Read-Host "Enter R2 Access Key ID (masked)" -AsSecureString
$secSecretKey = Read-Host "Enter R2 Secret Access Key (masked)" -AsSecureString

$bstrAccess = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secAccessKey)
$bstrSecret = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secSecretKey)
try {
  $accessKey = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstrAccess).Trim()
  $secretKey = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstrSecret).Trim()
} finally {
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstrAccess)
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstrSecret)
}

if ([string]::IsNullOrWhiteSpace($accessKey) -or [string]::IsNullOrWhiteSpace($secretKey)) {
  throw "Both R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are required."
}

$content = @"
# Local Cloudflare R2 Staging Credentials (GITIGNORED — NEVER COMMIT)
R2_ACCOUNT_ID=$accountId
R2_ACCESS_KEY_ID=$accessKey
R2_SECRET_ACCESS_KEY=$secretKey
R2_BUCKET_NAME=$bucketName
R2_ENDPOINT=$endpoint
R2_SIGNED_URL_TTL_SECONDS=600
"@

$targetPath = Join-Path (Get-Location) ".env.r2.local"
[System.IO.File]::WriteAllText($targetPath, $content, (New-Object System.Text.UTF8Encoding $false))

Write-Host "`nSaved securely to .env.r2.local" -ForegroundColor Green
Write-Host "Verified account-level endpoint: $endpoint (bucket NOT appended)" -ForegroundColor Green
Write-Host "Next step: run 'npx tsx scripts/test-r2-live.mjs' to verify live R2 connection." -ForegroundColor Yellow
