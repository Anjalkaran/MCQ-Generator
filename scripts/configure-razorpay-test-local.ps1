<#
.SYNOPSIS
Securely configures Razorpay TEST-MODE credentials locally for Anjalkaran Academy staging.
Never prints secret values, strictly blocks rzp_live_* keys, and writes only to gitignored .env.razorpay-test.local.
#>
$ErrorActionPreference = 'Stop'

Write-Host "=== ANJALKARAN ACADEMY — RAZORPAY TEST-MODE SECURE LOCAL SETUP ===" -ForegroundColor Cyan
Write-Host "Only TEST-MODE keys (rzp_test_*) are accepted. Live keys are strictly blocked." -ForegroundColor Yellow

$keyId = (Read-Host "Enter RAZORPAY_KEY_ID (must start with rzp_test_)").Trim()
if (-not $keyId.StartsWith("rzp_test_")) {
  throw "BLOCKED: RAZORPAY_KEY_ID must start with 'rzp_test_'. Live Razorpay keys are strictly forbidden in staging."
}

$secKeySecure = Read-Host "Enter RAZORPAY_KEY_SECRET (input hidden)" -AsSecureString
$whSecretSecure = Read-Host "Enter RAZORPAY_WEBHOOK_SECRET (staging test webhook secret, input hidden)" -AsSecureString

$bstr1 = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secKeySecure)
$bstr2 = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($whSecretSecure)
try {
  $keySecret = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr1).Trim()
  $whSecret = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr2).Trim()
} finally {
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr1)
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr2)
}

if ([string]::IsNullOrWhiteSpace($keySecret) -or [string]::IsNullOrWhiteSpace($whSecret)) {
  throw "Both RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET are required."
}

$outPath = Join-Path (Get-Location) ".env.razorpay-test.local"
$lines = @(
  "# Gitignored local Razorpay TEST-MODE configuration for Anjalkaran staging",
  "NEXT_PUBLIC_RAZORPAY_KEY_ID=$keyId",
  "RAZORPAY_KEY_ID=$keyId",
  "RAZORPAY_KEY_SECRET=$keySecret",
  "RAZORPAY_WEBHOOK_SECRET=$whSecret"
)
Set-Content -Path $outPath -Value $lines -Encoding UTF8

Write-Host "Saved Razorpay TEST-MODE credentials securely to .env.razorpay-test.local (values hidden)." -ForegroundColor Green
