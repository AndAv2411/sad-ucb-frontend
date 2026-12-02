# Vuelve a desplegar el backend y/o la IA en Cloud Run (proyecto sad-ucb-servidor) con el código de las carpetas
# hermanas ../sad-ucb-backend y ../sad-ucb-ia, y la misma configuración del despliegue del 2026-12-01.
# Windows (PowerShell 5.1 o 7) y macOS/Linux (PowerShell 7). Ver scripts/README.md.
#
#   pwsh scripts/desplegar-servidor.ps1 -Servicio backend
#   pwsh scripts/desplegar-servidor.ps1 -Servicio ia
#   pwsh scripts/desplegar-servidor.ps1 -Servicio todo
#   pwsh scripts/desplegar-servidor.ps1 -Servicio backend -Simular   # muestra el comando, no despliega
#
# - Las imágenes se construyen en la nube (Cloud Build) con el Dockerfile de cada repositorio: no hace falta Docker.
#   Cada despliegue tarda de 5 a 10 minutos. Se despliega lo que está en la carpeta, commiteado o no.
# - Los secretos no están acá: Cloud Run los lee de Secret Manager (db-password-app, jwt-secret, ia-token,
#   bootstrap-admin-password, gemini-clave, ia-database-url).
# - Si la base está apagada (scripts/nube.ps1 -Apagar), el backend se despliega igual pero no queda UP hasta encenderla.
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('backend', 'ia', 'todo')]
    [string]$Servicio,
    [switch]$Simular
)
$ErrorActionPreference = 'Stop'
$PROYECTO = 'sad-ucb-servidor'
$REGION = 'us-central1'
$CONEXION_SQL = 'sad-ucb-servidor:us-central1:sad-ucb-db'
$URL_IA = 'https://sad-ucb-ia-208646453075.us-central1.run.app'
$SALUD = 'https://sad-ucb-backend-208646453075.us-central1.run.app/actuator/health'
$repo = Split-Path $PSScriptRoot -Parent
$github = Split-Path $repo -Parent
$enWindows = $PSVersionTable.PSEdition -eq 'Desktop' -or $IsWindows

# --- gcloud (igual que en nube.ps1) --------------------------------------------------------------------------------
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
if (-not $gcloud) { throw 'No encuentro gcloud: ver scripts/README.md («Instalar en una máquina nueva»).' }
function Invoke-Gcloud([string[]]$argumentos, [switch]$Mostrar) {
    $argumentos = $argumentos + "--project=$PROYECTO"
    $anterior = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        if ($enWindows) {
            $linea = ($argumentos | ForEach-Object { if ($_ -match '[\s"()&<>|^]') { '"' + $_ + '"' } else { $_ } }) -join ' '
            if ($Mostrar) { cmd /c "`"$gcloud`" $linea 2>&1" | ForEach-Object { Write-Host "  $_" } }
            else { $salida = cmd /c "`"$gcloud`" $linea 2>&1" }
        } else {
            if ($Mostrar) { & $gcloud @argumentos 2>&1 | ForEach-Object { Write-Host "  $_" } }
            else { $salida = & $gcloud @argumentos 2>&1 }
        }
        $codigo = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $anterior
    }
    if ($codigo -ne 0) { if ($salida) { $salida | Out-Host }; throw "Falló: gcloud $($argumentos[0..2] -join ' ') …" }
    return @($salida | ForEach-Object { "$_" })
}

function Deploy-Servicio([string]$nombre, [string]$carpeta, [string[]]$extra) {
    if (-not (Test-Path (Join-Path $carpeta 'Dockerfile'))) { throw "No encuentro $carpeta (con su Dockerfile)." }
    $argumentos = @('run', 'deploy', $nombre, "--source=$carpeta", "--region=$REGION", "--add-cloudsql-instances=$CONEXION_SQL",
        '--cpu=1', '--timeout=600', '--min-instances=0', '--max-instances=2', '--allow-unauthenticated', '--quiet') + $extra
    Write-Host ''
    Write-Host "Desplegando $nombre desde $carpeta (5 a 10 minutos)…" -ForegroundColor Cyan
    if ($Simular) {
        Write-Host "  gcloud $($argumentos -join ' ') --project=$PROYECTO" -ForegroundColor Yellow
        return
    }
    Invoke-Gcloud $argumentos -Mostrar | Out-Null
}

# --- IA --------------------------------------------------------------------------------------------------------------
if ($Servicio -in 'ia', 'todo') {
    # 4 GiB: con 2 GiB la indexación de documentos largos se quedó sin memoria (2026-12-01).
    Deploy-Servicio 'sad-ucb-ia' (Join-Path $github 'sad-ucb-ia') @(
        "--service-account=sad-ucb-ia@$PROYECTO.iam.gserviceaccount.com",
        '--memory=4Gi',
        '--set-secrets=SAD_UCB_IA_DATABASE_URL=ia-database-url:latest,SAD_UCB_IA_GEMINI_CLAVE=gemini-clave:latest,SAD_UCB_IA_TOKEN=ia-token:latest',
        '--set-env-vars=SAD_UCB_IA_LLM_PROVEEDOR=gemini,SAD_UCB_IA_LLM_PRECARGAR=false'
    )
}

# --- Backend ---------------------------------------------------------------------------------------------------------
if ($Servicio -in 'backend', 'todo') {
    # Las variables van en un archivo: la URL de la base lleva «&», que la línea de comandos de Windows cortaría.
    $envNube = Join-Path $repo '.env.nube'
    if (-not (Test-Path $envNube)) { $envNube = Join-Path $PSScriptRoot 'env.nube.ejemplo' }
    $clientId = ((Get-Content $envNube | Where-Object { $_ -match '^VITE_GOOGLE_CLIENT_ID=' }) -replace '^VITE_GOOGLE_CLIENT_ID=', '').Trim()
    if (-not $clientId -or $clientId -eq 'REEMPLAZAR') { throw "Falta VITE_GOOGLE_CLIENT_ID en $envNube" }
    $variables = [ordered]@{
        SPRING_DATASOURCE_URL              = "jdbc:postgresql:///sad_ucb?cloudSqlInstance=$CONEXION_SQL&socketFactory=com.google.cloud.sql.postgres.SocketFactory"
        SPRING_DATASOURCE_USERNAME         = 'app'
        SAD_UCB_CORS_ALLOWED_ORIGINS       = 'https://sad-ucb.web.app,https://sad-ucb.firebaseapp.com'
        SAD_UCB_GOOGLE_CLIENT_ID           = $clientId
        SAD_UCB_GOOGLE_DOMINIOS_PERMITIDOS = 'ucb.edu.bo'
        SAD_UCB_STORAGE_TIPO               = 'gcs'
        GCS_BUCKET                         = 'sad-ucb-servidor-archivos'
        SAD_UCB_IA_URL                     = $URL_IA
        SAD_UCB_IA_CONSULTAS_SIMULTANEAS   = '4'
        BOOTSTRAP_ADMIN_NOMBRE             = 'Administrador SAD-UCB'
        BOOTSTRAP_ADMIN_EMAIL              = 'admin@ucb.edu.bo'
        JAVA_TOOL_OPTIONS                  = '-XX:MaxRAMPercentage=75 -Duser.timezone=UTC'
    }
    $yaml = Join-Path ([IO.Path]::GetTempPath()) 'sad-ucb-backend-env.yaml'
    $texto = ($variables.GetEnumerator() | ForEach-Object { "$($_.Key): `"$($_.Value)`"" }) -join "`n"
    # Sin BOM: Set-Content -Encoding utf8 de PowerShell 5.1 lo pondría, y el YAML empezaría con un carácter extraño.
    [IO.File]::WriteAllText($yaml, $texto + "`n", (New-Object Text.UTF8Encoding $false))
    Deploy-Servicio 'sad-ucb-backend' (Join-Path $github 'sad-ucb-backend') @(
        "--service-account=sad-ucb-backend@$PROYECTO.iam.gserviceaccount.com",
        '--memory=1Gi', '--cpu-boost',
        "--env-vars-file=$yaml",
        '--set-secrets=SPRING_DATASOURCE_PASSWORD=db-password-app:latest,JWT_SECRET=jwt-secret:latest,SAD_UCB_IA_TOKEN=ia-token:latest,BOOTSTRAP_ADMIN_PASSWORD=bootstrap-admin-password:latest'
    )
    if (-not $Simular) {
        # Recién desplegado responde OUT_OF_SERVICE unos 20 s, mientras corre el arranque.
        Write-Host 'Esperando a que el backend responda UP…'
        $hasta = (Get-Date).AddMinutes(3)
        do {
            try { $s = (Invoke-RestMethod -Uri $SALUD -TimeoutSec 60).status } catch { $s = 'sin respuesta' }
            if ($s -eq 'UP') { break }
            Start-Sleep -Seconds 10
        } while ((Get-Date) -lt $hasta)
        if ($s -eq 'UP') { Write-Host '  UP' -ForegroundColor Green }
        else { Write-Warning "El backend respondió «$s». ¿Está encendida la base? (scripts/nube.ps1)" }
    }
}
Write-Host ''
Write-Host 'Listo.' -ForegroundColor Green
