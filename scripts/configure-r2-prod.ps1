<#
.SYNOPSIS
  Secure local & Secret Manager Cloudflare R2 PRODUCTION credential setup for Anjalkaran Academy 2.0.
  Prompts directly in your local terminal using masked input and writes ONLY to gitignored `.env.r2.prod.local`
  and optionally uploads to Google Cloud Secret Manager on `quizwiz-be479`.
  Never echoes secrets to terminal, chat, logs, or Git.
#>
$ErrorActionPreference = 'Stop'

Write-Host "`n=== Anjalkaran Academy 2.0 — Secure PRODUCTION Cloudflare R2 Setup ===" -ForegroundColor Cyan
Write-Host "Target Bucket: anjalkaran-videos-prod | Target GCP Project: quizwiz-be479" -ForegroundColor Gray
Write-Host "Credentials are never echoed to terminal, chat, logs, or Git.`n" -ForegroundColor Gray

$accountId = (Read-Host "Enter Cloudflare R2 Account ID (32-char hex)").Trim()
if ([string]::IsNullOrWhiteSpace($accountId)) { throw "R2_ACCOUNT_ID is required." }

$bucketName = "anjalkaran-videos-prod"
$endpoint = "https://$accountId.r2.cloudflarestorage.com"

$secAccessKey = Read-Host "Enter Production R2 Access Key ID (scoped to anjalkaran-videos-prod ONLY)" -AsSecureString
$secSecretKey = Read-Host "Enter Production R2 Secret Access Key (masked)" -AsSecureString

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
# Local Cloudflare R2 PRODUCTION Credentials (GITIGNORED — NEVER COMMIT)
R2_ACCOUNT_ID=$accountId
R2_ACCESS_KEY_ID=$accessKey
R2_SECRET_ACCESS_KEY=$secretKey
R2_BUCKET_NAME=$bucketName
R2_ENDPOINT=$endpoint
R2_SIGNED_URL_TTL_SECONDS=600
"@

$targetPath = Join-Path (Get-Location) ".env.r2.prod.local"
[System.IO.File]::WriteAllText($targetPath, $content, (New-Object System.Text.UTF8Encoding $false))
Write-Host "`nSaved locally to .env.r2.prod.local (gitignored)." -ForegroundColor Green

$pushSecrets = (Read-Host "Upload these 6 secrets to GCP Secret Manager on project quizwiz-be479 now? (y/N)").Trim()
if ($pushSecrets -eq 'y' -or $pushSecrets -eq 'Y') {
  $secrets = @{
    "R2_ACCOUNT_ID" = $accountId
    "R2_ACCESS_KEY_ID" = $accessKey
    "R2_SECRET_ACCESS_KEY" = $secretKey
    "R2_BUCKET_NAME" = $bucketName
    "R2_ENDPOINT" = $endpoint
    "R2_SIGNED_URL_TTL_SECONDS" = "600"
  }
  foreach ($kv in $secrets.GetEnumerator()) {
    $name = $kv.Key
    $val = $kv.Value
    $exists = gcloud secrets describe $name --project=quizwiz-be479 2>$null
    if (-not $exists) {
      gcloud secrets create $name --replication-policy="automatic" --project=quizwiz-be479 --quiet | Out-Null
    }
    $val | gcloud secrets versions add $name --data-file=- --project=quizwiz-be479 --quiet | Out-Null
    Write-Host "  Synced secret: $name" -ForegroundColor Green
  }
}

Write-Host "`nNext step: run 'node scripts/verify-prod-r2.mjs' to verify all 9 production R2 security & permission checks." -ForegroundColor Yellow
