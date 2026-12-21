param(
    [string]$PublicHost = "127.0.0.1",
    [string]$BindAddr = "127.0.0.1",
    [int]$WebClientPort = 1234,
    [int]$AdminClientPort = 1235,
    [int]$KrameriusApiPort = 8088,
    [int]$KrameriusDebugPort = 5005,
    [int]$KrameriusAjpPort = 8009,
    [string]$KeycloakPublicHost = "",
    [int]$KeycloakPort = 8990,
    [int]$SolrPort = 8983,
    [int]$LockServerPort1 = 5701,
    [int]$LockServerPort2 = 5702,
    [int]$LockServerPort3 = 5703,
    [int]$ProcessManagerPort = 8082,
    [int]$CuratorWorkerPort = 8084,
    [int]$PublicWorkerPort = 8086,
    [int]$KrameriusDbPort = 15432,
    [int]$ProcessDbPort = 25432,
    [int]$GigaTiffPort = 18082,
    [int]$DockhandPort = 3000,
    [int]$DashyPort = 18080,
    [string]$GigaTiffInternalBaseUrl = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$StackDirName = Split-Path -Leaf $Root

function Set-PropertyLine {
    param(
        [string]$Path,
        [string]$Key,
        [string]$Value
    )

    $lines = Get-Content -LiteralPath $Path
    $found = $false
    $updated = foreach ($line in $lines) {
        if ($line -match "^\s*$([regex]::Escape($Key))=") {
            $found = $true
            "$Key=$Value"
        } else {
            $line
        }
    }
    if (-not $found) {
        $updated += "$Key=$Value"
    }
    Set-Content -LiteralPath $Path -Encoding UTF8 -Value $updated
}

$envPath = Join-Path $Root ".env"
if (-not $GigaTiffInternalBaseUrl) {
    $GigaTiffInternalBaseUrl = "http://host.docker.internal:$GigaTiffPort/iiif/3"
}
if (-not $KeycloakPublicHost) {
    if ($PublicHost -eq "127.0.0.1" -or $PublicHost -eq "localhost") {
        $KeycloakPublicHost = "keycloak.localhost"
    } else {
        $KeycloakPublicHost = $PublicHost
    }
}
@(
    "KRAMERIUS_BIND_ADDR=$BindAddr"
    "KRAMERIUS_PUBLIC_HOST=$PublicHost"
    "WEB_CLIENT_PORT=$WebClientPort"
    "ADMIN_CLIENT_PORT=$AdminClientPort"
    "KRAMERIUS_API_PORT=$KrameriusApiPort"
    "KRAMERIUS_DEBUG_PORT=$KrameriusDebugPort"
    "KRAMERIUS_AJP_PORT=$KrameriusAjpPort"
    "KEYCLOAK_PUBLIC_HOST=$KeycloakPublicHost"
    "KEYCLOAK_PORT=$KeycloakPort"
    "SOLR_PORT=$SolrPort"
    "LOCK_SERVER_PORT_1=$LockServerPort1"
    "LOCK_SERVER_PORT_2=$LockServerPort2"
    "LOCK_SERVER_PORT_3=$LockServerPort3"
    "PROCESS_MANAGER_PORT=$ProcessManagerPort"
    "CURATOR_WORKER_PORT=$CuratorWorkerPort"
    "PUBLIC_WORKER_PORT=$PublicWorkerPort"
    "KRAMERIUS_DB_PORT=$KrameriusDbPort"
    "PROCESS_DB_PORT=$ProcessDbPort"
    "GIGATIFF_PORT=$GigaTiffPort"
    "GHCR_NAMESPACE=ghcr.io/bezverec"
    "STACK_VERSION=stack-0.1.22"
    "GIGATIFF_SERVER_VERSION=0.3.11"
    "GIGATIFF_INTERNAL_BASE_URL=$GigaTiffInternalBaseUrl"
    "GIGATIFF_SOURCE_DIR=../gigatiff"
    "GIGATIFF_CACHE_NAMESPACE=gigatiff-server-response-v14-grok22.1.0-classic"
    "ADMIN_CLIENT_DOCKERFILE=../$StackDirName/ops/admin-client/Dockerfile.gigatiff"
    "KEYCLOAK_REALM=kramerius"
    "KEYCLOAK_CLIENT_ID=krameriusClient"
    "DOCKHAND_PORT=$DockhandPort"
    "DASHY_PORT=$DashyPort"
) | Set-Content -LiteralPath $envPath -Encoding UTF8

$migration = Join-Path $Root "mnt/import/.kramerius4/migration.properties"
$gigaBase = "http://${PublicHost}:$GigaTiffPort/iiif/3"
Set-PropertyLine $migration "convert.imageServerTilesURLPrefix" $GigaTiffInternalBaseUrl
Set-PropertyLine $migration "convert.imageServerImagesURLPrefix" $GigaTiffInternalBaseUrl
Set-PropertyLine $migration "convert.imageServerSuffix.removeFilenameExtensions" "false"
Set-PropertyLine $migration "convert.imageServerSuffix.tiles" ""

$rewrite = Join-Path $Root "rewrite.config"
$rewriteText = Get-Content -LiteralPath $rewrite -Raw
$rewriteText = $rewriteText -replace "http://[^/\s]+:18082/iiif/3", $gigaBase
Set-Content -LiteralPath $rewrite -Encoding UTF8 -NoNewline -Value $rewriteText.TrimEnd()

$configuration = Join-Path $Root "mnt/import/.kramerius4/configuration.properties"
Set-PropertyLine $configuration "client" "http://${PublicHost}:$WebClientPort/"
Set-PropertyLine $configuration "keycloak.realm" "kramerius"
Set-PropertyLine $configuration "keycloak.clientId" "krameriusClient"
Set-PropertyLine $configuration "keycloak.tokenurl" "http://${KeycloakPublicHost}:$KeycloakPort/realms/kramerius/protocol/openid-connect/token"

$keycloak = Join-Path $Root "mnt/import/.kramerius4/keycloak.json"
$keycloakJson = Get-Content -LiteralPath $keycloak -Raw | ConvertFrom-Json
$keycloakJson.'auth-server-url' = "http://${KeycloakPublicHost}:$KeycloakPort/"
$keycloakJson | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $keycloak -Encoding UTF8

$configMain = Join-Path $Root "public/local-config/config-main.json"
$config = Get-Content -LiteralPath $configMain -Raw | ConvertFrom-Json
$config.app.name.cs = "GigaTIFF"
$config.app.name.en = "GigaTIFF"
if (-not ($config.app.name.PSObject.Properties.Name -contains "sk")) {
    $config.app.name | Add-Member -NotePropertyName "sk" -NotePropertyValue "GigaTIFF"
} else {
    $config.app.name.sk = "GigaTIFF"
}
if (-not ($config.app.name.PSObject.Properties.Name -contains "pl")) {
    $config.app.name | Add-Member -NotePropertyName "pl" -NotePropertyValue "GigaTIFF"
} else {
    $config.app.name.pl = "GigaTIFF"
}
$config.app.logo = "/favicon.svg"
$config.app.adminClientUrl = "http://${PublicHost}:$AdminClientPort"
$config.api.baseUrl = "http://${PublicHost}:$KrameriusApiPort"
$config | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath $configMain -Encoding UTF8

$libraries = Join-Path $Root "public/local-config/libraries.json"
$libraryJson = Get-Content -LiteralPath $libraries -Raw | ConvertFrom-Json
$libraryItems = if ($libraryJson -is [System.Array]) { $libraryJson } else { @($libraryJson) }
foreach ($library in $libraryItems) {
    $library.name = "GigaTIFF"
    $library.name_en = "GigaTIFF"
    $library.new_client_url = "http://${PublicHost}:$WebClientPort"
    $library.url = "http://${PublicHost}:$WebClientPort"
    $library.logo = "/favicon.svg"
}
$libraryJson | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $libraries -Encoding UTF8

Write-Host "Configured Kramerius test stack for http://${PublicHost}:$WebClientPort"
Write-Host "Review .env if you need additional port overrides."
