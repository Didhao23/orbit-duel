$ErrorActionPreference = 'Stop'
$before = @{}
foreach ($key in 'OVERPAY_TOKEN','ZECD_PASSWORD','ZECD_USER','ZECD_PORT','ORBIT_UTEST_ADDRESS','ORBIT_TESTNET') {
  $before[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
}
function Read-OrbitSecret([string]$Prompt) {
  $secret = Read-Host -Prompt $Prompt -AsSecureString
  return [System.Net.NetworkCredential]::new('', $secret).Password
}
Write-Host 'Orbit Duel | Zcash TESTNET only | no mainnet funds'
Write-Host '1. Manual receipt check in a testnet wallet'
Write-Host '2. Local zecd testnet RPC (automatic receipt check)'
$mode = Read-Host 'Choose 1 or 2'
Push-Location -LiteralPath $PSScriptRoot
try {
  if ($mode -eq '1') {
    $env:ORBIT_UTEST_ADDRESS = (Read-Host 'Public receiving address from your TESTNET wallet (utest1...)').Trim()
    if ($env:ORBIT_UTEST_ADDRESS -notmatch '^utest1') { throw 'Mainnet addresses are disabled.' }
  } elseif ($mode -eq '2') {
    $env:ORBIT_UTEST_ADDRESS = $null
    $env:ZECD_USER = Read-Host 'Local zecd RPC username'
    $env:ZECD_PASSWORD = Read-OrbitSecret 'Local zecd RPC password'
    $env:ZECD_PORT = Read-Host 'Local zecd RPC port [18234]'
  } else { throw 'Choose 1 or 2.' }
  Write-Host 'Each confirmed order can authorize up to $0.05 of your Overpay credits.'
  $env:OVERPAY_TOKEN = Read-OrbitSecret 'Limited Overpay developer token (hidden, never enter a wallet seed)'
  $env:ORBIT_TESTNET = '1'
  node merchant.js
} finally {
  foreach ($key in $before.Keys) {
    [Environment]::SetEnvironmentVariable($key, $before[$key], 'Process')
  }
  Pop-Location
}
