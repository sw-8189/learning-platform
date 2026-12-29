# Run with an explicit schema name. Use the password prompt or an existing process credential.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^[a-zA-Z0-9_]+$')][string]$Database,
    [Parameter(Mandatory)][ValidateNotNullOrEmpty()][string]$User,
    [ValidateRange(1, 65535)][int]$Port = 3306,
    [string]$Server = '127.0.0.1'
)

$ErrorActionPreference = 'Stop'
$dump = (Get-Command mysqldump.exe).Source
$directory = Join-Path (Split-Path $PSScriptRoot) '.local-backups'
[void](New-Item -Type Directory -Path $directory -Force)
$name = '{0}-{1}-{2}.sql' -f $Database, (Get-Date -Format 'yyyyMMdd-HHmmss'), ([guid]::NewGuid().ToString('N').Substring(0, 8))
$destination = Join-Path $directory $name
$options = @(
    '--no-defaults', '--protocol=tcp', "--host=$Server", "--port=$Port", "--user=$User",
    '--single-transaction', '--quick', '--skip-lock-tables', '--no-tablespaces',
    '--set-gtid-purged=OFF', '--default-character-set=utf8mb4', '--hex-blob',
    '--routines', '--events', '--triggers', "--result-file=$destination.partial"
)
if (-not $env:MYSQL_PWD) { $options += '--password' }
& $dump @options $Database
if ($LASTEXITCODE -ne 0 -or (Get-Item -LiteralPath "$destination.partial").Length -eq 0) {
    throw 'Backup failed. Do not migrate; a .partial file is not a valid backup.'
}
Move-Item -LiteralPath "$destination.partial" -Destination $destination
Get-FileHash -LiteralPath $destination -Algorithm SHA256
