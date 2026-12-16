# Run locally; never paste a bank password, OTP or API token into chat.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$sepayBackendRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$sepayEnvPath = Join-Path $sepayBackendRoot '.env'
if (-not (Test-Path -LiteralPath $sepayEnvPath)) { throw 'backend/.env is missing. Configure your existing database first.' }

Write-Host 'Link your own MB account on https://my.sepay.vn first. Use a Production API token (Test Mode OFF).'
Write-Host 'The token grants SePay API access to account/transaction data and other API features. It stays in backend/.env.'
$sepaySecureToken = Read-Host 'SePay Production API token (hidden input)' -AsSecureString
$sepayTokenPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sepaySecureToken)
try {
    $sepayToken = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($sepayTokenPointer).Trim()
    if ([string]::IsNullOrWhiteSpace($sepayToken) -or $sepayToken -match '[\r\n]') { throw 'Invalid API token.' }
    $sepayHeaders = @{ Authorization = 'Bearer ' + $sepayToken }
    $sepayAccounts = @()
    for ($sepayPage = 1; $sepayPage -le 10; $sepayPage++) {
        try {
            $sepayResponse = Invoke-RestMethod -Uri ('https://userapi.sepay.vn/v2/bank-accounts?per_page=100&page=' + $sepayPage) -Headers $sepayHeaders -TimeoutSec 15
        } catch { throw 'Could not read SePay Production accounts. Check the API token, Test Mode and network. No settings were saved.' }
        if ($sepayResponse.status -ne 'success') { throw 'SePay did not return a successful response. No settings were saved.' }
        $sepayAccounts += @($sepayResponse.data | Where-Object {
            ($_.bank_code -in @('MB','MBB','MBBANK') -or $_.bank_short_name -in @('MB','MBB','MBBANK')) -and
            $_.active -eq 1 -and $_.connection_type -eq 'api' -and -not $_.va_only
        })
        if ($null -eq $sepayResponse.meta.pagination.last_page) { throw 'Unexpected SePay pagination. No settings were saved.' }
        if ($sepayPage -ge [int]$sepayResponse.meta.pagination.last_page) { break }
        if ($sepayPage -eq 10) { throw 'Too many account pages. No settings were saved.' }
    }
    if ($sepayAccounts.Count -eq 0) { throw 'No active MB API account found. Complete MB linking in SePay first (not static QR only).' }
    for ($sepayIndex = 0; $sepayIndex -lt $sepayAccounts.Count; $sepayIndex++) {
        $sepayAccount = $sepayAccounts[$sepayIndex]
        $sepaySuffix = $sepayAccount.account_number.Substring([Math]::Max(0, $sepayAccount.account_number.Length - 4))
        Write-Host ('[{0}] MB ****{1} - {2}' -f ($sepayIndex + 1), $sepaySuffix, $sepayAccount.account_holder_name)
    }
    $sepayChoice = 0
    if (-not [int]::TryParse((Read-Host 'Receiving account number from the list'), [ref]$sepayChoice) -or
        $sepayChoice -lt 1 -or $sepayChoice -gt $sepayAccounts.Count) { throw 'Invalid selection. No settings were saved.' }
    $sepaySelected = $sepayAccounts[$sepayChoice - 1]
    if ($sepaySelected.id -notmatch '^[A-Za-z0-9][A-Za-z0-9_-]{1,79}$' -or $sepaySelected.account_number -notmatch '^[0-9]{6,25}$' -or
        [string]::IsNullOrWhiteSpace($sepaySelected.account_holder_name) -or $sepaySelected.account_holder_name -match '[\r\n]') {
        throw 'Unexpected receiving-account details. No settings were saved.'
    }
    Write-Host ('Receiving account: MB {0} - {1}' -f $sepaySelected.account_number, $sepaySelected.account_holder_name)
    Write-Host 'This account will receive ALL bank payments in this app. Its number/name appear on checkout.'
    Write-Host 'Account number, amount and order memo are sent to the SePay VietQR image service at vietqr.app.'
    if ((Read-Host 'Type YES to use this receiving account and enable real bank transfers') -cne 'YES') {
        Write-Host 'Cancelled. No settings were saved.'
        return
    }
    $sepayRepoRoot = [IO.Path]::GetFullPath((Join-Path $sepayBackendRoot '..'))
    $sepayLocalRoot = Join-Path $sepayRepoRoot '.local'
    [IO.Directory]::CreateDirectory($sepayLocalRoot) | Out-Null
    $sepayBackupPath = Join-Path $sepayLocalRoot ('sepay-env-backup-' + (Get-Date -Format 'yyyyMMddHHmmss') + '.env')
    [IO.File]::Copy($sepayEnvPath, $sepayBackupPath, $false)
    $sepaySettings = [ordered]@{
        SEPAY_ENABLED='true'; SEPAY_API_TOKEN=$sepayToken; SEPAY_BANK_ACCOUNT_ID=$sepaySelected.id;
        SEPAY_ACCOUNT_NUMBER=$sepaySelected.account_number; SEPAY_ACCOUNT_NAME=$sepaySelected.account_holder_name;
        SEPAY_CHECKOUT_URL='http://localhost:5173/payment/bank'
    }
    $sepayEnvText = [IO.File]::ReadAllText($sepayEnvPath)
    foreach ($sepaySetting in $sepaySettings.GetEnumerator()) {
        $sepayPattern = '(?m)^' + [regex]::Escape($sepaySetting.Key) + '=.*$'
        $sepayReplacement = $sepaySetting.Key + '=' + $sepaySetting.Value
        if ([regex]::IsMatch($sepayEnvText, $sepayPattern)) {
            $sepayEnvText = [regex]::Replace($sepayEnvText, $sepayPattern, [Text.RegularExpressions.MatchEvaluator]{ param($m) $sepayReplacement })
        } else { $sepayEnvText = $sepayEnvText.TrimEnd() + "`r`n" + $sepayReplacement + "`r`n" }
    }
    [IO.File]::WriteAllText($sepayEnvPath, $sepayEnvText, (New-Object Text.UTF8Encoding($false)))
    Write-Host 'Saved backend-only settings. Existing database settings were preserved. Restart the backend.'
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($sepayTokenPointer)
    $sepayToken = $null
    $sepayHeaders = $null
    $sepayEnvText = $null
}
