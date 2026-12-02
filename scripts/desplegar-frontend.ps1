# Construye el frontend y lo publica en Firebase Hosting (https://sad-ucb.web.app), apuntando al servidor de Cloud Run.
# Windows (PowerShell 5.1 o 7) y macOS/Linux (PowerShell 7). Ver scripts/README.md.
#
#   pwsh scripts/desplegar-frontend.ps1            # construye y publica
#   pwsh scripts/desplegar-frontend.ps1 -Simular   # construye y prepara dist/, pero no publica
#
# - Variables del build: .env.nube en la raíz del repo (fuera de git). Si no existe, se crea copiando
#   scripts/env.nube.ejemplo, que tiene los valores vigentes (ninguno es secreto).
# - draw.io (los flujogramas de la 3.2) se publica junto con el frontend, en /drawio. Sus estáticos salen de la imagen
#   de Docker jgraph/drawio:32.2.0 (la misma del docker-compose del backend) y quedan guardados en ~/.sad-ucb/drawio:
#   la primera vez hace falta Docker corriendo; después, no.
# - Publica con la sesión de `firebase login` (cuenta dueña del proyecto sad-ucb: andres.aviles@ucb.edu.bo).
param(
    [switch]$Simular
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
Set-Location $repo
$enWindows = $PSVersionTable.PSEdition -eq 'Desktop' -or $IsWindows
$IMAGEN_DRAWIO = 'jgraph/drawio:32.2.0'
$cache = Join-Path ([Environment]::GetFolderPath('UserProfile')) '.sad-ucb/drawio-32.2.0'

function Paso([string]$t) { Write-Host ''; Write-Host $t -ForegroundColor Cyan }

foreach ($c in 'npx', 'firebase') {
    if (-not (Get-Command $c -ErrorAction SilentlyContinue)) {
        throw "No encuentro «$c». Node: https://nodejs.org (trae npx). Firebase: «npm install -g firebase-tools» y «firebase login»."
    }
}

# 1. Variables del build --------------------------------------------------------------------------------------------
if (-not (Test-Path '.env.nube')) {
    Copy-Item (Join-Path $PSScriptRoot 'env.nube.ejemplo') '.env.nube'
    Write-Host 'Creado .env.nube a partir de scripts/env.nube.ejemplo.'
}

# 2. draw.io ---------------------------------------------------------------------------------------------------------
if (-not (Test-Path (Join-Path $cache 'index.html'))) {
    Paso "Sacando draw.io de la imagen $IMAGEN_DRAWIO (solo la primera vez)"
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Hace falta Docker para sacar draw.io de su imagen.' }
    docker info *> $null
    if ($LASTEXITCODE -ne 0) { throw 'Docker no está corriendo: abrir Docker Desktop y volver a intentar.' }
    $id = (docker create $IMAGEN_DRAWIO | Select-Object -Last 1).Trim()
    if ($LASTEXITCODE -ne 0 -or -not $id) { throw "No se pudo crear un contenedor de $IMAGEN_DRAWIO." }
    try {
        New-Item -ItemType Directory -Force $cache | Out-Null
        docker cp "${id}:/usr/local/tomcat/webapps/draw/." $cache
        if ($LASTEXITCODE -ne 0) { throw 'docker cp falló.' }
    } finally {
        docker rm $id *> $null
    }
    # Lo de Tomcat no se publica.
    foreach ($d in 'WEB-INF', 'META-INF') { Remove-Item -Recurse -Force (Join-Path $cache $d) -ErrorAction SilentlyContinue }
    Write-Host "  guardado en $cache"
}

# 3. Build -----------------------------------------------------------------------------------------------------------
Paso '1. Construyendo (vite build --mode nube)'
$log = Join-Path ([IO.Path]::GetTempPath()) 'sad-ucb-build-nube.log'
if ($enWindows) { cmd /c "npx vite build --mode nube > `"$log`" 2>&1" } else { & npx vite build --mode nube *> $log }
if ($LASTEXITCODE -ne 0) { throw "Falló el build (ver $log)" }

Paso '2. Copiando draw.io a dist/drawio'
$destino = Join-Path $repo 'dist/drawio'
New-Item -ItemType Directory -Force $destino | Out-Null
Copy-Item -Recurse -Force (Join-Path $cache '*') $destino

if ($Simular) {
    Write-Host ''
    Write-Host 'Simulación: dist/ quedó listo, no se publicó nada.' -ForegroundColor Yellow
    return
}

Paso '3. Publicando en Firebase Hosting'
if ($enWindows) { cmd /c 'firebase deploy --only hosting --project sad-ucb' } else { & firebase deploy --only hosting --project sad-ucb }
if ($LASTEXITCODE -ne 0) { throw 'Falló la publicación' }
Write-Host ''
Write-Host 'Listo: https://sad-ucb.web.app' -ForegroundColor Green
