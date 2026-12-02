<#
.SYNOPSIS
  Levanta el entorno de desarrollo local de SAD-UCB, en orden y esperando a cada pieza.
  Windows (PowerShell 5.1 o 7) y macOS/Linux (PowerShell 7). Ver scripts/README.md.

.DESCRIPTION
  Usa las carpetas hermanas ../sad-ucb-backend y ../sad-ucb-ia (los tres repositorios en la misma carpeta).
  Lo que ya está corriendo no se vuelve a lanzar.
    1. Docker (si no está abierto, lo abre y espera)
    2. docker compose up -d en sad-ucb-backend: base Postgres + pgvector (:5432) y draw.io (:8090)
    3. IA (uvicorn, :8000), con Gemini (por omisión), Ollama o ninguna
    4. Backend (Spring Boot, perfil dev, :8080), hasta que /actuator/health dé UP
    5. Frontend (Vite, :5173)
  La IA, el backend y el frontend quedan en segundo plano; su salida va a <temporal>/sad-ucb-logs/.
  Para bajar todo: scripts/bajar-local.ps1.

.PARAMETER Ia
  gemini (por omisión): la clave se lee de Secret Manager del proyecto sad-ucb-servidor con gcloud (no hace falta
  ningún archivo). ollama: el modelo local llama3.1:8b. ninguna: el backend arranca sin IA (sus botones dan 503).

.PARAMETER Abrir
  Al terminar, abre http://localhost:5173.

.EXAMPLE
  pwsh scripts/levantar-local.ps1
.EXAMPLE
  pwsh scripts/levantar-local.ps1 -Ia ninguna -Abrir
#>
param(
    [ValidateSet('gemini', 'ollama', 'ninguna')]
    [string]$Ia = 'gemini',
    [switch]$Abrir
)
$ErrorActionPreference = 'Continue'
$enWindows = $PSVersionTable.PSEdition -eq 'Desktop' -or $IsWindows
$frontend = Split-Path $PSScriptRoot -Parent
$github = Split-Path $frontend -Parent
$backend = Join-Path $github 'sad-ucb-backend'
$iaDir = Join-Path $github 'sad-ucb-ia'
$logs = Join-Path ([IO.Path]::GetTempPath()) 'sad-ucb-logs'
New-Item -ItemType Directory -Force $logs | Out-Null
$inicio = Get-Date

function Paso([string]$t) { Write-Host ''; Write-Host $t -ForegroundColor Cyan }
function Bien([string]$t) { Write-Host "  $t" -ForegroundColor Green }
function Nota([string]$t) { Write-Host "  $t" -ForegroundColor DarkGray }
function Aviso([string]$t) { Write-Host "  $t" -ForegroundColor Yellow }
function Fallar([string]$t, [string]$log) {
    Write-Host "  $t" -ForegroundColor Red
    if ($log -and (Test-Path $log)) {
        Write-Host "  Últimas líneas de ${log}:" -ForegroundColor Red
        Get-Content $log -Tail 20 | ForEach-Object { Write-Host "    $_" -ForegroundColor DarkGray }
    }
    exit 1
}
function Escucha([int]$puerto) {
    if ($enWindows) { return [bool](Get-NetTCPConnection -LocalPort $puerto -State Listen -ErrorAction SilentlyContinue) }
    return [bool](& lsof -nP "-iTCP:$puerto" -sTCP:LISTEN -t 2>$null)
}
# Repite la prueba cada 2 s hasta que dé verdadero o se acabe el tiempo.
function Esperar([scriptblock]$prueba, [int]$segundos) {
    $limite = (Get-Date).AddSeconds($segundos)
    Write-Host '  esperando' -NoNewline -ForegroundColor DarkGray
    while ((Get-Date) -lt $limite) {
        $ok = $false
        try { $ok = & $prueba } catch { $ok = $false }
        if ($ok) { Write-Host ''; return $true }
        Write-Host '.' -NoNewline -ForegroundColor DarkGray
        Start-Sleep -Seconds 2
    }
    Write-Host ''
    return $false
}
# En segundo plano, con la salida a un log. Hereda las variables de entorno de este script.
function Lanzar([string]$carpeta, [string]$comando, [string]$log) {
    if ($enWindows) {
        Start-Process cmd -WindowStyle Hidden -WorkingDirectory $carpeta -ArgumentList '/c', "$comando > `"$log`" 2>&1" | Out-Null
    } else {
        # En macOS/Linux, Start-Process une -ArgumentList con espacios y lo vuelve a partir: sin las comillas dobles,
        # «bash -c» recibe solo «cd» y el resto se pierde sin error (2026-12-02, primera prueba en la Mac).
        Start-Process /bin/bash -ArgumentList '-c', "`"cd '$carpeta' && nohup $comando > '$log' 2>&1 &`"" | Out-Null
    }
}
function Leer-SecretoGemini {
    $gcloud = if ($enWindows) {
        @("$env:LOCALAPPDATA\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd",
          "${env:ProgramFiles(x86)}\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd") | Where-Object { Test-Path $_ } | Select-Object -First 1
    } else { (Get-Command gcloud -ErrorAction SilentlyContinue).Source }
    if (-not $gcloud) { return $null }
    $argumentos = 'secrets versions access latest --secret=gemini-clave --project=sad-ucb-servidor'
    $clave = if ($enWindows) { cmd /c "`"$gcloud`" $argumentos 2>nul" } else { & $gcloud secrets versions access latest --secret=gemini-clave --project=sad-ucb-servidor 2>$null }
    if ($LASTEXITCODE -ne 0) { return $null }
    return (@($clave) -join '').Trim()
}

$npm = if ($enWindows) { 'npm.cmd' } else { 'npm' }
foreach ($c in 'docker', 'mvn', $npm) { if (-not (Get-Command $c -ErrorAction SilentlyContinue)) { Fallar "No encuentro «$c» en el PATH." } }
if ($Ia -ne 'ninguna' -and -not (Get-Command uv -ErrorAction SilentlyContinue)) { Fallar 'No encuentro «uv» (o usar -Ia ninguna).' }
foreach ($carpeta in @($backend) + $(if ($Ia -ne 'ninguna') { @($iaDir) } else { @() })) {
    if (-not (Test-Path $carpeta)) { Fallar "No encuentro ${carpeta}: los tres repositorios van en la misma carpeta." }
}

# 1. Docker ----------------------------------------------------------------------------------------------------------
Paso '1. Docker'
docker info *> $null
if ($LASTEXITCODE -eq 0) { Nota 'ya estaba corriendo' }
else {
    if ($enWindows) {
        $exe = @("$env:LOCALAPPDATA\Programs\DockerDesktop\Docker Desktop.exe", "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe") |
            Where-Object { Test-Path $_ } | Select-Object -First 1
        if (-not $exe) { Fallar 'No encuentro Docker Desktop.' }
        Start-Process $exe
    } else {
        & open -a Docker
    }
    if (-not (Esperar { docker info *> $null; $LASTEXITCODE -eq 0 } 240)) { Fallar 'Docker no respondió en 4 minutos.' }
    Bien 'listo'
}

# 2. Base y draw.io --------------------------------------------------------------------------------------------------
Paso '2. Base de datos y draw.io (docker compose)'
docker compose --project-directory $backend up -d 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { Fallar 'docker compose up -d falló; probarlo a mano en sad-ucb-backend.' }
$db = docker compose --project-directory $backend ps -q db 2>$null
if (-not (Esperar { (docker inspect --format '{{.State.Health.Status}}' $db 2>$null) -eq 'healthy' } 90)) {
    Fallar 'La base no quedó «healthy» en 90 s (docker compose logs db).'
}
Bien 'base en :5432, draw.io en :8090'

# 3. IA --------------------------------------------------------------------------------------------------------------
if ($Ia -eq 'ninguna') { Paso '3. IA: se omite (-Ia ninguna)' }
else {
    Paso "3. IA (uvicorn, :8000, con $Ia)"
    if (Escucha 8000) { Nota 'ya estaba corriendo (si es con otro modelo, bajarla y volver a correr este script)' }
    else {
        if ($Ia -eq 'gemini') {
            $clave = Leer-SecretoGemini
            if (-not $clave) { Fallar 'No pude leer la clave de Gemini de Secret Manager (¿gcloud auth login?). O usar -Ia ollama / -Ia ninguna.' }
            $env:SAD_UCB_IA_LLM_PROVEEDOR = 'gemini'
            $env:SAD_UCB_IA_GEMINI_CLAVE = $clave
            $env:SAD_UCB_IA_LLM_PRECARGAR = 'false'
        } else {
            $env:SAD_UCB_IA_LLM_PROVEEDOR = 'ollama'
            try { $modelos = Invoke-RestMethod http://localhost:11434/api/tags -TimeoutSec 3 } catch { $modelos = $null }
            if (-not $modelos) { Aviso 'Ollama no responde en :11434: abrirlo («ollama serve» o la aplicación).' }
            elseif (-not ($modelos.models | Where-Object { $_.name -like 'llama3.1:8b*' })) { Aviso 'Falta el modelo: «ollama pull llama3.1:8b».' }
        }
        Lanzar $iaDir 'uv run uvicorn app.main:app --port 8000' (Join-Path $logs 'ia.log')
        # La clave queda solo en el proceso de la IA, no en esta terminal.
        Start-Sleep -Seconds 2
        Remove-Item Env:SAD_UCB_IA_GEMINI_CLAVE, Env:SAD_UCB_IA_LLM_PROVEEDOR, Env:SAD_UCB_IA_LLM_PRECARGAR -ErrorAction SilentlyContinue
    }
    if (-not (Esperar { (Invoke-RestMethod http://localhost:8000/health -TimeoutSec 3).estado -eq 'ok' } 180)) {
        Fallar 'La IA no respondió en 3 minutos.' (Join-Path $logs 'ia.log')
    }
    Bien 'lista'
}

# 4. Backend ---------------------------------------------------------------------------------------------------------
Paso '4. Backend (Spring Boot, perfil dev, :8080)'
if (Escucha 8080) { Nota 'ya estaba corriendo' }
else {
    if ($Ia -eq 'ninguna') { Remove-Item Env:SAD_UCB_IA_URL -ErrorAction SilentlyContinue } else { $env:SAD_UCB_IA_URL = 'http://localhost:8000' }
    Lanzar $backend 'mvn spring-boot:run -Dspring-boot.run.profiles=dev' (Join-Path $logs 'backend.log')
}
if (-not (Esperar { (Invoke-RestMethod http://localhost:8080/actuator/health -TimeoutSec 3).status -eq 'UP' } 420)) {
    Fallar 'El backend no quedó UP en 7 minutos.' (Join-Path $logs 'backend.log')
}
Bien 'UP'

# 5. Frontend --------------------------------------------------------------------------------------------------------
Paso '5. Frontend (Vite, :5173)'
if (Escucha 5173) { Nota 'ya estaba corriendo' }
else {
    if (-not (Test-Path (Join-Path $frontend 'node_modules'))) { Aviso 'Falta node_modules: correr «npm ci» en sad-ucb-frontend.' }
    Lanzar $frontend "$npm run dev" (Join-Path $logs 'frontend.log')
}
if (-not (Esperar { (Invoke-WebRequest http://localhost:5173 -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200 } 120)) {
    Fallar 'El frontend no respondió en 2 minutos.' (Join-Path $logs 'frontend.log')
}
Bien 'listo'

Write-Host ''
Write-Host "Todo arriba en $([int]((Get-Date) - $inicio).TotalSeconds) s." -ForegroundColor Green
Write-Host '  Frontend   http://localhost:5173'
Write-Host '  Backend    http://localhost:8080   (Swagger: /swagger-ui.html)'
if ($Ia -ne 'ninguna') { Write-Host "  IA         http://localhost:8000   ($Ia)" }
Write-Host '  draw.io    http://localhost:8090'
Write-Host '  Usuario    admin@ucb.edu.bo / admin123 (solo en desarrollo)'
Write-Host "  Logs       $logs"
Write-Host '  Para bajar todo: scripts/bajar-local.ps1'
if ($Abrir) { if ($enWindows) { Start-Process 'http://localhost:5173' } else { & open 'http://localhost:5173' } }
