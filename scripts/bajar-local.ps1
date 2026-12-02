<#
.SYNOPSIS
  Baja el entorno de desarrollo local que levanta scripts/levantar-local.ps1.
  Windows (PowerShell 5.1 o 7) y macOS/Linux (PowerShell 7). Ver scripts/README.md.

.DESCRIPTION
  Detiene lo que escucha en 5173 (frontend), 8080 (backend) y 8000 (IA), junto con quien lo lanzó (npm, mvn, uv), y
  después corre `docker compose down` en ../sad-ucb-backend (la base y draw.io). Los datos de la base quedan en su
  volumen de Docker. No toca Docker Desktop ni Ollama. No toca nada de Google Cloud (para eso: scripts/nube.ps1).

.PARAMETER Simular
  Solo muestra lo que bajaría.

.PARAMETER SinDocker
  No baja los contenedores (la base y draw.io quedan arriba).

.EXAMPLE
  pwsh scripts/bajar-local.ps1
#>
param(
    [switch]$Simular,
    [switch]$SinDocker
)
$ErrorActionPreference = 'Continue'
$enWindows = $PSVersionTable.PSEdition -eq 'Desktop' -or $IsWindows
$backend = Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) 'sad-ucb-backend'
$servicios = @(
    @{ Puerto = 5173; Nombre = 'Frontend (Vite)'; Lanzador = 'run dev|vite' },
    @{ Puerto = 8080; Nombre = 'Backend (Spring Boot)'; Lanzador = 'spring-boot:run' },
    @{ Puerto = 8000; Nombre = 'IA (uvicorn)'; Lanzador = 'uvicorn app\.main:app' }
)
if ($Simular) { Write-Host 'Simulación: no se detiene nada.' -ForegroundColor Yellow }

# En Windows: sube desde el proceso que escucha hasta el envoltorio que lo lanzó (cmd, npm, mvn, uv) y mata el árbol.
$envoltorios = 'cmd.exe', 'node.exe', 'java.exe', 'python.exe', 'uv.exe', 'uvicorn.exe', 'conhost.exe'
$deLanzamiento = 'spring-boot:run|npm-cli\.js.*run dev|npm(\.cmd)? run dev|\bvite\b|uvicorn|uv(\.exe)? run|plexus-classworlds|maven'
function Get-RaizWindows([int]$id) {
    $actual = Get-CimInstance Win32_Process -Filter "ProcessId=$id" -ErrorAction SilentlyContinue
    if (-not $actual) { return $null }
    while ($true) {
        $padre = Get-CimInstance Win32_Process -Filter "ProcessId=$($actual.ParentProcessId)" -ErrorAction SilentlyContinue
        if (-not $padre) { break }
        if (-not (($envoltorios -contains $padre.Name.ToLower()) -and $padre.CommandLine -and ($padre.CommandLine -match $deLanzamiento))) { break }
        $actual = $padre
    }
    return $actual
}

foreach ($s in $servicios) {
    if ($enWindows) {
        $ids = Get-NetTCPConnection -LocalPort $s.Puerto -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
    } else {
        $ids = @(& lsof -nP "-iTCP:$($s.Puerto)" -sTCP:LISTEN -t 2>$null)
    }
    if (-not $ids) { Write-Host ("  {0,-24} :{1}  no estaba corriendo" -f $s.Nombre, $s.Puerto) -ForegroundColor DarkGray; continue }
    foreach ($id in $ids) {
        if ($enWindows) {
            $raiz = Get-RaizWindows ([int]$id)
            if (-not $raiz) { continue }
            Write-Host ("  {0,-24} :{1}  PID {2} ({3})" -f $s.Nombre, $s.Puerto, $raiz.ProcessId, $raiz.Name) -ForegroundColor Green
            if (-not $Simular) { taskkill /PID $raiz.ProcessId /T /F 2>&1 | Out-Null }
        } else {
            Write-Host ("  {0,-24} :{1}  PID {2}" -f $s.Nombre, $s.Puerto, $id) -ForegroundColor Green
            if (-not $Simular) {
                & kill $id 2>$null
                # Y el envoltorio que lo lanzó (npm, mvn, uv), si sigue vivo.
                & pkill -f $s.Lanzador 2>$null
            }
        }
    }
}

if ($SinDocker) { Write-Host '  Contenedores: se dejan arriba (-SinDocker).' -ForegroundColor DarkGray; return }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Write-Host '  Docker no está en el PATH.' -ForegroundColor Yellow; return }
docker info *> $null
if ($LASTEXITCODE -ne 0) { Write-Host '  Docker no está corriendo: no hay contenedores que bajar.' -ForegroundColor DarkGray; return }
if (-not (Test-Path $backend)) { Write-Host "  No encontré $backend." -ForegroundColor Yellow; return }
$arriba = @(docker compose --project-directory $backend ps --format '{{.Service}}' 2>$null)
if (-not $arriba.Count) { Write-Host '  Base y draw.io: no estaban corriendo.' -ForegroundColor DarkGray; return }
Write-Host ("  Contenedores: {0} (docker compose down)" -f ($arriba -join ', ')) -ForegroundColor Green
if (-not $Simular) { docker compose --project-directory $backend down 2>&1 | Out-Null }
