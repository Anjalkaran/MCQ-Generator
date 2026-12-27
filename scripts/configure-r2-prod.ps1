<#
.SYNOPSIS
  Secure GCP Secret Manager Cloudflare R2 PRODUCTION credential configuration for Anjalkaran Academy 2.0.
  Prompts directly in your local terminal using masked input and stores secrets DIRECTLY in
  Google Cloud Secret Manager (project: quizwiz-be479) without leaving persistent plaintext files on disk.
  Never echoes secrets to terminal, chat, logs, Git, or frontend NEXT_PUBLIC_* variables.
#>
$ErrorActionPreference = 'Stop'

Write-Host "`n=== Anjalkaran Academy 2.0 — Secure PRODUCTION Cloudflare R2 Setup ===" -ForegroundColor Cyan
Write-Host "Target Bucket: anjalkaran-videos-prod | Target GCP Project: quizwiz-be479" -ForegroundColor Gray
Write-Host "Direct Secret Manager storage enabled (no persistent plaintext .env file).`n" -ForegroundColor Gray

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

$secrets = @{
  "R2_ACCOUNT_ID" = $accountId
  "R2_ACCESS_KEY_ID" = $accessKey
  "R2_SECRET_ACCESS_KEY" = $secretKey
  "R2_BUCKET_NAME" = $bucketName
  "R2_ENDPOINT" = $endpoint
  "R2_SIGNED_URL_TTL_SECONDS" = "600"
}

Write-Host "`nStoring 6 server-only R2 secrets directly in quizwiz-be479 Secret Manager..." -ForegroundColor Cyan
foreach ($kv in $secrets.GetEnumerator()) {
  $name = $kv.Key
  $val = $kv.Value
  $exists = gcloud secrets describe $name --project=quizwiz-be479 2>$null
  if (-not $exists) {
    gcloud secrets create $name --replication-policy="automatic" --project=quizwiz-be479 --quiet | Out-Null
  }
  $val | gcloud secrets versions add $name --data-file=- --project=quizwiz-be479 --quiet | Out-Null
  Write-Host "  Synced Secret Manager entry: $name" -ForegroundColor Green
}

# Securely clean up any leftover temporary plaintext credential file if present
$legacyLocalFile = Join-Path (Get-Location) ".env.r2.prod.local"
if (Test-Path $legacyLocalFile) {
  $len = (Get-Item $legacyLocalFile).Length
  if ($len -gt 0) {
    [System.IO.File]::WriteAllBytes($legacyLocalFile, (New-Object byte[] $len))
  }
  Remove-Item -Force $legacyLocalFile
  Write-Host "  Cleaned up temporary plaintext file (.env.r2.prod.local)." -ForegroundColor Gray
}

Write-Host "`nNext step: run 'npx tsx scripts/verify-prod-r2.mjs' (reads directly from Secret Manager in memory)." -ForegroundColor Yellow
