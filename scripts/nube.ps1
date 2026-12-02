# Enciende, apaga y muestra el estado del servidor en Google Cloud (proyecto sad-ucb-servidor).
# Windows (PowerShell 5.1 o 7) y macOS/Linux (PowerShell 7). Ver scripts/README.md.
#
#   pwsh scripts/nube.ps1                    # estado (por defecto)
#   pwsh scripts/nube.ps1 -Encender          # enciende la base (1–3 min) y espera a que el backend responda
#   pwsh scripts/nube.ps1 -Encender -Demo    # además, una instancia del backend siempre lista (presentaciones)
#   pwsh scripts/nube.ps1 -Apagar            # apaga la base y deja el backend en 0 instancias
#
# Solo Cloud SQL cobra por estar encendida (~0,84 USD por día). Cloud Run (backend e IA) se apaga solo sin visitas;
# -Demo evita los ~30 s de la primera pantalla el día de una presentación (cobra mientras esté puesto).
# Con la base apagada, https://sad-ucb.web.app abre pero no deja iniciar sesión. Los datos no se pierden.
param(
    [switch]$Encender,
    [switch]$Apagar,
    [switch]$Demo
)
$ErrorActionPreference = 'Stop'
$PROYECTO = 'sad-ucb-servidor'
$REGION = 'us-central1'
$BASE = 'sad-ucb-db'
$SALUD = 'https://sad-ucb-backend-208646453075.us-central1.run.app/actuator/health'
$enWindows = $PSVersionTable.PSEdition -eq 'Desktop' -or $IsWindows

# --- gcloud: en Windows es un .cmd y escribe el progreso en stderr; en macOS se llama directo -------------------
function Find-Gcloud {
    if ($enWindows) {
        return @(
            "$env:LOCALAPPDATA\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd",
            "${env:ProgramFiles(x86)}\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd",
            "$env:ProgramFiles\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
        ) | Where-Object { Test-Path $_ } | Select-Object -First 1
    }
    return (Get-Command gcloud -ErrorAction SilentlyContinue).Source
}
$gcloud = Find-Gcloud
if (-not $gcloud) {
    throw 'No encuentro gcloud. macOS: «brew install --cask google-cloud-sdk»; Windows: «winget install Google.CloudSDK». Luego «gcloud auth login».'
}
function Invoke-Gcloud([string[]]$argumentos) {
    $argumentos = $argumentos + "--project=$PROYECTO"
    $anterior = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        if ($enWindows) {
            $linea = ($argumentos | ForEach-Object { if ($_ -match '[\s"()&<>|^]') { '"' + $_ + '"' } else { $_ } }) -join ' '
            $salida = cmd /c "`"$gcloud`" $linea 2>&1"
        } else {
            $salida = & $gcloud @argumentos 2>&1
        }
        $codigo = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $anterior
    }
    $salida = @($salida | ForEach-Object { "$_" })
    if ($codigo -ne 0) { $salida | Out-Host; throw "Falló: gcloud $($argumentos -join ' ')" }
    return $salida
}

function Get-Salud {
    try { return (Invoke-RestMethod -Uri $SALUD -TimeoutSec 90).status }
    catch {
        $r = $_.Exception.Response
        if ($r) { return "sin servicio ($([int]$r.StatusCode))" }
        return 'no responde'
    }
}

function Show-Estado {
    $base = Invoke-Gcloud @('sql', 'instances', 'describe', $BASE, '--format=value(state,settings.activationPolicy)')
    $partes = ($base | Select-Object -Last 1) -split "`t"
    $enBase = if ($partes[1] -eq 'ALWAYS') { 'ENCENDIDA' } else { 'APAGADA' }
    $min = Invoke-Gcloud @('run', 'services', 'describe', 'sad-ucb-backend', "--region=$REGION",
        "--format=value(spec.template.metadata.annotations.'autoscaling.knative.dev/minScale')")
    $min = ($min | Select-Object -Last 1)
    if (-not $min) { $min = '0' }
    Write-Host ''
    Write-Host "  Base de datos (Cloud SQL):   $enBase  ($($partes[0]))"
    Write-Host "  Backend, instancias mínimas: $min  $(if ($min -ne '0') { '(modo demostración: cobra mientras esté así)' })"
    Write-Host "  Salud del backend:           $(Get-Salud)"
    Write-Host '  Aplicación:                  https://sad-ucb.web.app'
    Write-Host ''
}

if ($Encender -and $Apagar) { throw 'Elegir -Encender o -Apagar, no los dos.' }

if ($Encender) {
    Write-Host 'Encendiendo la base de datos (1–3 minutos)…'
    Invoke-Gcloud @('sql', 'instances', 'patch', $BASE, '--activation-policy=ALWAYS', '--quiet') | Out-Null
    if ($Demo) {
        Write-Host 'Modo demostración: una instancia del backend siempre lista…'
        Invoke-Gcloud @('run', 'services', 'update', 'sad-ucb-backend', "--region=$REGION", '--min-instances=1', '--quiet') | Out-Null
    }
    Write-Host 'Esperando a que el backend responda…'
    $hasta = (Get-Date).AddMinutes(5)
    do {
        $s = Get-Salud
        if ($s -eq 'UP') { break }
        Start-Sleep -Seconds 10
    } while ((Get-Date) -lt $hasta)
    Show-Estado
    if ($s -ne 'UP') { Write-Warning 'El backend todavía no responde UP: volver a mirar en un minuto con scripts/nube.ps1' }
}
elseif ($Apagar) {
    Write-Host 'Dejando el backend en 0 instancias mínimas…'
    Invoke-Gcloud @('run', 'services', 'update', 'sad-ucb-backend', "--region=$REGION", '--min-instances=0', '--quiet') | Out-Null
    Write-Host 'Apagando la base de datos…'
    Invoke-Gcloud @('sql', 'instances', 'patch', $BASE, '--activation-policy=NEVER', '--quiet') | Out-Null
    Show-Estado
}
else {
    Show-Estado
}
