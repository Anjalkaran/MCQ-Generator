<#
.SYNOPSIS
  Idempotent, secure GCP Secret Manager Cloudflare R2 PRODUCTION credential setup for Anjalkaran Academy 2.0.
  Prompts directly in your local terminal using masked input and stores the 6 server-only R2 secrets
  DIRECTLY in Google Cloud Secret Manager (project: quizwiz-be479) without leaving plaintext files on disk.
  Never echoes secrets to terminal, chat, logs, command-line arguments, Git, or NEXT_PUBLIC_* variables.

.PARAMETER LibraryOnly
  Loads helper functions without running interactive prompts (used by automated tests).
#>
param(
  [switch]$LibraryOnly
)

$ErrorActionPreference = 'Stop'

$script:PROD_PROJECT_ID = 'quizwiz-be479'
$script:PROD_BUCKET_NAME = 'anjalkaran-videos-prod'
$script:ALLOWED_R2_SECRETS = @(
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_ENDPOINT',
  'R2_SIGNED_URL_TTL_SECONDS'
)

function Get-Sha256Hex {
  param([Parameter(Mandatory = $true)][string]$Value)
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Value)
    $hash = $sha.ComputeHash($bytes)
    return ([System.BitConverter]::ToString($hash)).Replace('-', '').ToLowerInvariant()
  } finally {
    $sha.Dispose()
  }
}

function Classify-GcloudOutcome {
  param(
    [int]$ExitCode,
    [string]$OutputText
  )
  if ($ExitCode -eq 0) { return 'OK' }
  if ($OutputText -match '(?i)(NOT_FOUND|not found|404)') { return 'NOT_FOUND' }
  if ($OutputText -match '(?i)(UNAUTHENTICATED|Re-authenticate|not logged in|invalid_grant|RefreshError|no active account)') {
    return 'AUTH_ERROR'
  }
  if ($OutputText -match '(?i)(PERMISSION_DENIED|does not have permission|Forbidden|403)') {
    return 'PERMISSION_DENIED'
  }
  return 'NETWORK_OR_API_ERROR'
}

function Invoke-GcloudSafe {
  param(
    [Parameter(Mandatory = $true)][string[]]$Arguments,
    [string]$StdinValue = $null
  )

  if ($null -ne $StdinValue) {
    $gcloudCmd = (Get-Command 'gcloud.cmd' -ErrorAction SilentlyContinue)
    $exePath = if ($gcloudCmd) { $gcloudCmd.Source } else { 'gcloud' }

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $exePath
    $psi.Arguments = ($Arguments | ForEach-Object {
      if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ }
    }) -join ' '
    $psi.UseShellExecute = $false
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    [void]$proc.Start()
    $proc.StandardInput.Write($StdinValue)
    $proc.StandardInput.Close()
    $stdout = $proc.StandardOutput.ReadToEnd()
    $stderr = $proc.StandardError.ReadToEnd()
    $proc.WaitForExit()

    $combined = (($stdout + "`n" + $stderr).Trim())
    return [pscustomobject]@{
      ExitCode = $proc.ExitCode
      Output   = $combined
      Status   = Classify-GcloudOutcome -ExitCode $proc.ExitCode -OutputText $combined
    }
  }

  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $raw = & gcloud @Arguments 2>&1
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevPref
  }
  $text = (($raw | ForEach-Object { $_.ToString() }) -join "`n").Trim()
  return [pscustomobject]@{
    ExitCode = $code
    Output   = $text
    Status   = Classify-GcloudOutcome -ExitCode $code -OutputText $text
  }
}

function Test-SecretManagerPreflight {
  param(
    [string]$ProjectId = $script:PROD_PROJECT_ID,
    [scriptblock]$GcloudRunner = ${function:Invoke-GcloudSafe}
  )

  $authRes = & $GcloudRunner -Arguments @('auth', 'list', '--filter=status:ACTIVE', '--format=value(account)')
  if ($authRes.Status -ne 'OK' -or [string]::IsNullOrWhiteSpace($authRes.Output)) {
    throw "AUTH_ERROR: No active gcloud authentication session. Run 'gcloud auth login' first."
  }

  $svcRes = & $GcloudRunner -Arguments @('services', 'list', '--enabled', "--project=$ProjectId", '--filter=name:secretmanager.googleapis.com', '--format=value(name)')
  if ($svcRes.Status -ne 'OK') {
    throw "$($svcRes.Status): Unable to verify Secret Manager API on project $ProjectId. $($svcRes.Output)"
  }
  if ($svcRes.Output -notmatch 'secretmanager\.googleapis\.com') {
    throw "API_DISABLED: secretmanager.googleapis.com is not enabled on project $ProjectId."
  }

  $listRes = & $GcloudRunner -Arguments @('secrets', 'list', "--project=$ProjectId", '--limit=1', '--format=value(name)')
  if ($listRes.Status -ne 'OK') {
    throw "$($listRes.Status): Secret Manager access check failed on project $ProjectId. $($listRes.Output)"
  }

  return $authRes.Output.Trim()
}

function Sync-ProductionR2Secrets {
  param(
    [Parameter(Mandatory = $true)][hashtable]$Secrets,
    [string]$ProjectId = $script:PROD_PROJECT_ID,
    [scriptblock]$GcloudRunner = ${function:Invoke-GcloudSafe},
    [scriptblock]$ConfirmUpdate = {
      param([string]$SecretName)
      $ans = (Read-Host "  Secret '$SecretName' already exists with a different value. Add new version? (y/N)").Trim()
      return ($ans -eq 'y' -or $ans -eq 'Y')
    }
  )

  $results = @()
  foreach ($name in $script:ALLOWED_R2_SECRETS) {
    if (-not $Secrets.ContainsKey($name) -or [string]::IsNullOrWhiteSpace($Secrets[$name])) {
      throw "VALIDATION_ERROR: Missing required production R2 configuration key '$name'."
    }
    $val = [string]$Secrets[$name]
    $newHash = Get-Sha256Hex -Value $val

    $descRes = & $GcloudRunner -Arguments @('secrets', 'describe', $name, "--project=$ProjectId", '--format=json')
    if ($descRes.Status -eq 'NOT_FOUND') {
      $createRes = & $GcloudRunner -Arguments @(
        'secrets', 'create', $name,
        '--replication-policy=automatic',
        '--labels=app=anjalkaran-academy,env=production,managed-by=stage-g',
        "--project=$ProjectId", '--quiet'
      )
      if ($createRes.Status -ne 'OK') {
        throw "$($createRes.Status): Failed to create secret '$name' in '$ProjectId'. $($createRes.Output)"
      }

      $addRes = & $GcloudRunner -Arguments @('secrets', 'versions', 'add', $name, '--data-file=-', "--project=$ProjectId", '--quiet') -StdinValue $val
      if ($addRes.Status -ne 'OK') {
        throw "$($addRes.Status): Created secret '$name' but failed to add initial version. $($addRes.Output)"
      }
      $results += [pscustomobject]@{ Secret = $name; Action = 'CREATED_AND_VERSIONED' }
      continue
    }

    if ($descRes.Status -ne 'OK') {
      throw "$($descRes.Status): Failed to inspect secret '$name' in '$ProjectId'. $($descRes.Output)"
    }

    # Secret already exists: verify hash of latest enabled version without printing either value
    $accessRes = & $GcloudRunner -Arguments @('secrets', 'versions', 'access', 'latest', "--secret=$name", "--project=$ProjectId")
    if ($accessRes.Status -eq 'OK') {
      $existingHash = Get-Sha256Hex -Value $accessRes.Output
      if ($existingHash -eq $newHash) {
        $results += [pscustomobject]@{ Secret = $name; Action = 'SKIPPED_IDENTICAL' }
        continue
      }
    } elseif ($accessRes.Status -ne 'NOT_FOUND') {
      throw "$($accessRes.Status): Failed to verify existing version for '$name'. $($accessRes.Output)"
    }

    $approved = & $ConfirmUpdate $name
    if (-not $approved) {
      $results += [pscustomobject]@{ Secret = $name; Action = 'SKIPPED_OWNER_DECLINED' }
      continue
    }

    $updateRes = & $GcloudRunner -Arguments @('secrets', 'versions', 'add', $name, '--data-file=-', "--project=$ProjectId", '--quiet') -StdinValue $val
    if ($updateRes.Status -ne 'OK') {
      throw "$($updateRes.Status): Failed to add new version for '$name'. $($updateRes.Output)"
    }
    $results += [pscustomobject]@{ Secret = $name; Action = 'UPDATED_NEW_VERSION' }
  }

  return $results
}

function Remove-PlaintextR2FileIfPresent {
  param([string]$RootDir = (Get-Location).Path)
  $legacyLocalFile = Join-Path $RootDir '.env.r2.prod.local'
  if (Test-Path $legacyLocalFile) {
    $len = (Get-Item $legacyLocalFile).Length
    if ($len -gt 0) {
      [System.IO.File]::WriteAllBytes($legacyLocalFile, (New-Object byte[] $len))
    }
    Remove-Item -Force $legacyLocalFile
    return $true
  }
  return $false
}

if (-not $LibraryOnly) {
  Write-Host "`n=== Anjalkaran Academy 2.0 — Secure PRODUCTION Cloudflare R2 Setup ===" -ForegroundColor Cyan
  Write-Host "Target Bucket: $script:PROD_BUCKET_NAME | Target GCP Project: $script:PROD_PROJECT_ID" -ForegroundColor Gray
  Write-Host "Direct Secret Manager storage enabled (no persistent plaintext file; secrets never echoed).`n" -ForegroundColor Gray

  $activeAccount = Test-SecretManagerPreflight -ProjectId $script:PROD_PROJECT_ID
  Write-Host "Preflight PASS: Authenticated as $activeAccount; Secret Manager API & IAM verified on $script:PROD_PROJECT_ID.`n" -ForegroundColor Green

  $accountId = (Read-Host "Enter Cloudflare R2 Account ID (32-char hex)").Trim()
  if ([string]::IsNullOrWhiteSpace($accountId)) { throw "R2_ACCOUNT_ID is required." }

  $secAccessKey = Read-Host "Enter Production R2 Access Key ID (scoped to $script:PROD_BUCKET_NAME ONLY)" -AsSecureString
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

  $secretsPayload = @{
    'R2_ACCOUNT_ID'             = $accountId
    'R2_ACCESS_KEY_ID'          = $accessKey
    'R2_SECRET_ACCESS_KEY'      = $secretKey
    'R2_BUCKET_NAME'            = $script:PROD_BUCKET_NAME
    'R2_ENDPOINT'               = "https://$accountId.r2.cloudflarestorage.com"
    'R2_SIGNED_URL_TTL_SECONDS' = '600'
  }

  Write-Host "`nProvisioning 6 server-only R2 secrets in $script:PROD_PROJECT_ID Secret Manager..." -ForegroundColor Cyan
  $syncSummary = Sync-ProductionR2Secrets -Secrets $secretsPayload -ProjectId $script:PROD_PROJECT_ID
  foreach ($item in $syncSummary) {
    Write-Host "  $($item.Secret): $($item.Action)" -ForegroundColor Green
  }

  if (Remove-PlaintextR2FileIfPresent) {
    Write-Host "  Cleaned up legacy temporary plaintext file (.env.r2.prod.local)." -ForegroundColor Gray
  }

  Write-Host "`nNext step: run 'npx tsx scripts/verify-prod-r2.mjs' (reads directly from Secret Manager in memory)." -ForegroundColor Yellow
}
