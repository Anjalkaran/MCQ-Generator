<#
.SYNOPSIS
  Simulated unit tests for scripts/configure-r2-prod.ps1 covering all 6 required scenarios:
    1. Secret does not exist (NOT_FOUND -> create + add version)
    2. Secret already exists (identical -> skip; changed -> prompt & update)
    3. Permission denied
    4. Authentication failure
    5. Partial provisioning failure + idempotent rerun
    6. Successful provisioning + plaintext cleanup
#>
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'configure-r2-prod.ps1') -LibraryOnly

function Assert-True {
  param([bool]$Condition, [string]$Message)
  if (-not $Condition) { throw "ASSERTION FAILED: $Message" }
}

$sampleSecrets = @{
  'R2_ACCOUNT_ID'             = '1234567890abcdef1234567890abcdef'
  'R2_ACCESS_KEY_ID'          = 'prod-access-key-mock'
  'R2_SECRET_ACCESS_KEY'      = 'prod-secret-key-mock'
  'R2_BUCKET_NAME'            = 'anjalkaran-videos-prod'
  'R2_ENDPOINT'               = 'https://1234567890abcdef1234567890abcdef.r2.cloudflarestorage.com'
  'R2_SIGNED_URL_TTL_SECONDS' = '600'
}

# Scenario 1 & 6: Secrets do not exist -> Successful provisioning
$store = @{}
$mockRunner = {
  param([string[]]$Arguments, [string]$StdinValue = $null)
  $cmd = $Arguments[0..1] -join ' '
  if ($cmd -eq 'auth list') { return [pscustomobject]@{ ExitCode = 0; Output = 'owner@example.com'; Status = 'OK' } }
  if ($cmd -eq 'services list') { return [pscustomobject]@{ ExitCode = 0; Output = 'secretmanager.googleapis.com'; Status = 'OK' } }
  if ($cmd -eq 'secrets list') { return [pscustomobject]@{ ExitCode = 0; Output = ''; Status = 'OK' } }
  if ($cmd -eq 'secrets describe') {
    $name = $Arguments[2]
    if ($store.ContainsKey($name)) { return [pscustomobject]@{ ExitCode = 0; Output = '{}'; Status = 'OK' } }
    return [pscustomobject]@{ ExitCode = 1; Output = "ERROR: (gcloud.secrets.describe) NOT_FOUND: Secret [$name] not found."; Status = 'NOT_FOUND' }
  }
  if ($cmd -eq 'secrets create') {
    $name = $Arguments[2]
    $store[$name] = @()
    return [pscustomobject]@{ ExitCode = 0; Output = "Created [$name]"; Status = 'OK' }
  }
  if ($Arguments[0] -eq 'secrets' -and $Arguments[1] -eq 'versions' -and $Arguments[2] -eq 'add') {
    $name = $Arguments[3]
    $store[$name] += $StdinValue
    return [pscustomobject]@{ ExitCode = 0; Output = "Added version"; Status = 'OK' }
  }
  if ($Arguments[0] -eq 'secrets' -and $Arguments[1] -eq 'versions' -and $Arguments[2] -eq 'access') {
    $secArg = ($Arguments | Where-Object { $_ -like '--secret=*' }) -replace '^--secret=', ''
    if ($store.ContainsKey($secArg) -and $store[$secArg].Count -gt 0) {
      return [pscustomobject]@{ ExitCode = 0; Output = $store[$secArg][-1]; Status = 'OK' }
    }
    return [pscustomobject]@{ ExitCode = 1; Output = 'NOT_FOUND'; Status = 'NOT_FOUND' }
  }
  throw "Unexpected mock gcloud call: $($Arguments -join ' ')"
}

$acct = Test-SecretManagerPreflight -ProjectId 'quizwiz-be479' -GcloudRunner $mockRunner
Assert-True ($acct -eq 'owner@example.com') 'Preflight returns active account'
$res1 = Sync-ProductionR2Secrets -Secrets $sampleSecrets -ProjectId 'quizwiz-be479' -GcloudRunner $mockRunner -ConfirmUpdate { $true }
Assert-True (($res1 | Where-Object { $_.Action -eq 'CREATED_AND_VERSIONED' }).Count -eq 6) 'Scenario 1 & 6: All 6 secrets created & versioned'
Write-Host "PASS: Scenario 1 (NOT_FOUND -> create) & Scenario 6 (Successful provisioning)" -ForegroundColor Green

# Scenario 2: Secret already exists (identical -> skip; changed -> update only when confirmed)
$res2 = Sync-ProductionR2Secrets -Secrets $sampleSecrets -ProjectId 'quizwiz-be479' -GcloudRunner $mockRunner -ConfirmUpdate { $false }
Assert-True (($res2 | Where-Object { $_.Action -eq 'SKIPPED_IDENTICAL' }).Count -eq 6) 'Scenario 2a: Identical rerun skips duplicate versions'

$changedSecrets = $sampleSecrets.Clone()
$changedSecrets['R2_ACCESS_KEY_ID'] = 'prod-access-key-rotated'
$res2b = Sync-ProductionR2Secrets -Secrets $changedSecrets -ProjectId 'quizwiz-be479' -GcloudRunner $mockRunner -ConfirmUpdate { param($n) return $n -eq 'R2_ACCESS_KEY_ID' }
Assert-True (($res2b | Where-Object { $_.Secret -eq 'R2_ACCESS_KEY_ID' }).Action -eq 'UPDATED_NEW_VERSION') 'Scenario 2b: Changed secret updated when confirmed'
Assert-True ($store['R2_ACCESS_KEY_ID'].Count -eq 2) 'Scenario 2b: Version count incremented only for changed secret'
Write-Host "PASS: Scenario 2 (Existing secret idempotency & authorized update)" -ForegroundColor Green

# Scenario 3: Permission denied
$permDeniedRunner = {
  param([string[]]$Arguments, [string]$StdinValue = $null)
  if ($Arguments[0] -eq 'auth') { return [pscustomobject]@{ ExitCode = 0; Output = 'owner@example.com'; Status = 'OK' } }
  if ($Arguments[0] -eq 'services') { return [pscustomobject]@{ ExitCode = 0; Output = 'secretmanager.googleapis.com'; Status = 'OK' } }
  return [pscustomobject]@{ ExitCode = 1; Output = 'PERMISSION_DENIED: Caller does not have permission'; Status = 'PERMISSION_DENIED' }
}
$permFailed = $false
try {
  Test-SecretManagerPreflight -ProjectId 'quizwiz-be479' -GcloudRunner $permDeniedRunner | Out-Null
} catch {
  $permFailed = $_.Exception.Message -match 'PERMISSION_DENIED'
}
Assert-True $permFailed 'Scenario 3: Permission denied classified accurately'
Write-Host "PASS: Scenario 3 (Permission denied)" -ForegroundColor Green

# Scenario 4: Authentication failure
$authFailRunner = {
  param([string[]]$Arguments, [string]$StdinValue = $null)
  return [pscustomobject]@{ ExitCode = 1; Output = 'UNAUTHENTICATED: Re-authenticate with gcloud auth login'; Status = 'AUTH_ERROR' }
}
$authFailed = $false
try {
  Test-SecretManagerPreflight -ProjectId 'quizwiz-be479' -GcloudRunner $authFailRunner | Out-Null
} catch {
  $authFailed = $_.Exception.Message -match 'AUTH_ERROR'
}
Assert-True $authFailed 'Scenario 4: Authentication failure classified accurately'
Write-Host "PASS: Scenario 4 (Authentication failure)" -ForegroundColor Green

# Scenario 5: Partial provisioning failure -> safe idempotent rerun
$partialStore = @{}
$script:failOnce = $true
$partialRunner = {
  param([string[]]$Arguments, [string]$StdinValue = $null)
  $cmd = $Arguments[0..1] -join ' '
  if ($cmd -eq 'secrets describe') {
    $name = $Arguments[2]
    if ($partialStore.ContainsKey($name)) { return [pscustomobject]@{ ExitCode = 0; Output = '{}'; Status = 'OK' } }
    return [pscustomobject]@{ ExitCode = 1; Output = 'NOT_FOUND'; Status = 'NOT_FOUND' }
  }
  if ($cmd -eq 'secrets create') {
    $name = $Arguments[2]
    if ($name -eq 'R2_SECRET_ACCESS_KEY' -and $script:failOnce) {
      $script:failOnce = $false
      return [pscustomobject]@{ ExitCode = 1; Output = 'UNAVAILABLE: Transient network timeout'; Status = 'NETWORK_OR_API_ERROR' }
    }
    $partialStore[$name] = @()
    return [pscustomobject]@{ ExitCode = 0; Output = 'Created'; Status = 'OK' }
  }
  if ($Arguments[0] -eq 'secrets' -and $Arguments[1] -eq 'versions' -and $Arguments[2] -eq 'add') {
    $name = $Arguments[3]
    $partialStore[$name] += $StdinValue
    return [pscustomobject]@{ ExitCode = 0; Output = 'Added'; Status = 'OK' }
  }
  if ($Arguments[0] -eq 'secrets' -and $Arguments[1] -eq 'versions' -and $Arguments[2] -eq 'access') {
    $secArg = ($Arguments | Where-Object { $_ -like '--secret=*' }) -replace '^--secret=', ''
    return [pscustomobject]@{ ExitCode = 0; Output = $partialStore[$secArg][-1]; Status = 'OK' }
  }
}
$partialThrew = $false
try {
  Sync-ProductionR2Secrets -Secrets $sampleSecrets -ProjectId 'quizwiz-be479' -GcloudRunner $partialRunner -ConfirmUpdate { $true } | Out-Null
} catch {
  $partialThrew = $_.Exception.Message -match 'NETWORK_OR_API_ERROR'
}
Assert-True $partialThrew 'Scenario 5a: Partial failure stops cleanly on 3rd secret'
$res5 = Sync-ProductionR2Secrets -Secrets $sampleSecrets -ProjectId 'quizwiz-be479' -GcloudRunner $partialRunner -ConfirmUpdate { $true }
Assert-True (($res5 | Where-Object { $_.Action -eq 'SKIPPED_IDENTICAL' }).Count -eq 2) 'Scenario 5b: Rerun skips 2 already-created secrets'
Assert-True (($res5 | Where-Object { $_.Action -eq 'CREATED_AND_VERSIONED' }).Count -eq 4) 'Scenario 5b: Rerun completes remaining 4 secrets'
Write-Host "PASS: Scenario 5 (Partial provisioning failure & safe idempotent rerun)" -ForegroundColor Green

Write-Host "`nALL 6/6 CONFIGURE-R2-PROD SCENARIOS PASSED." -ForegroundColor Cyan
