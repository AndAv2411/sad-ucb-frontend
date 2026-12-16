# Scripts de operación

Cinco scripts de PowerShell para manejar SAD-UCB:

- el **servidor en Google Cloud**: encender, apagar y volver a desplegar;
- el **entorno de desarrollo local**: levantarlo y bajarlo.

Funcionan en **Windows** (PowerShell 5.1 o 7) y en **macOS o Linux** (PowerShell 7, `pwsh`). No dependen de OneDrive
ni de rutas de una máquina en particular: solo de que los tres repositorios estén en la misma carpeta.

```
<carpeta>/
├── sad-ucb-frontend/     ← este repositorio (los scripts están en scripts/)
├── sad-ucb-backend/
└── sad-ucb-ia/
```

Para montar todo desde cero en otra cuenta de Google Cloud, o para entender la arquitectura, los respaldos y los
costos, ver el [manual de despliegue](../MANUAL-DESPLIEGUE.md).

Se corren desde la raíz de `sad-ucb-frontend`:

- macOS: `pwsh scripts/<script>.ps1`
- Windows: `powershell -ExecutionPolicy Bypass -File .\scripts\<script>.ps1`

| Script | Para qué |
|---|---|
| [`nube.ps1`](nube.ps1) | Encender, apagar y ver el estado del servidor en la nube |
| [`desplegar-frontend.ps1`](desplegar-frontend.ps1) | Publicar el frontend en https://sad-ucb.web.app |
| [`desplegar-servidor.ps1`](desplegar-servidor.ps1) | Volver a desplegar el backend y/o la IA en Cloud Run |
| [`levantar-local.ps1`](levantar-local.ps1) | Levantar el entorno de desarrollo en la máquina |
| [`bajar-local.ps1`](bajar-local.ps1) | Bajarlo |

---

## Cómo está desplegado

| Pieza | Dónde |
|---|---|
| Aplicación (frontend) | Firebase Hosting, proyecto `sad-ucb` (cuenta andres.aviles@ucb.edu.bo): https://sad-ucb.web.app |
| Backend | Cloud Run `sad-ucb-backend`, proyecto `sad-ucb-servidor` |
| IA | Cloud Run `sad-ucb-ia` (Gemini), mismo proyecto |
| Base de datos | Cloud SQL `sad-ucb-db` (PostgreSQL 18) |
| Archivos subidos | Cloud Storage `gs://sad-ucb-servidor-archivos` |
| Secretos | Secret Manager: contraseña de la base, JWT, token de la IA, clave de Gemini, contraseña del administrador |

Todo en `us-central1`. El proyecto `sad-ucb-servidor` es de la cuenta del padre del autor, que lo paga; el autor es
Propietario.

**Crédito:** 300 USD, que vencen el **10/02/2027**. Antes de esa fecha, y después de la última demostración, hay que
cerrar la cuenta de facturación y pedir el reembolso del prepago de 30 USD.

---

## `nube.ps1` — encender y apagar el servidor

```
pwsh scripts/nube.ps1                   # estado: base encendida o apagada, y salud del backend
pwsh scripts/nube.ps1 -Encender         # enciende la base (1 a 3 min) y espera a que el backend responda
pwsh scripts/nube.ps1 -Encender -Demo   # además deja una instancia del backend siempre lista
pwsh scripts/nube.ps1 -Apagar           # apaga la base y quita el modo demostración
```

- **Solo la base cobra por estar encendida**: unos 0,84 USD por día. El backend y la IA se apagan solos cuando nadie
  los usa, y la primera visita los despierta en unos 30 segundos.
- **Con la base apagada**, la aplicación se abre pero no deja iniciar sesión. Los datos no se pierden.
- **`-Demo`** es para una presentación: evita esos 30 segundos de la primera pantalla. Cobra mientras esté puesto, así
  que al terminar hay que correr `-Apagar`.

Lo mismo se puede hacer sin script, desde la consola web, con los botones «Detener» e «Iniciar» de Cloud SQL:
https://console.cloud.google.com/sql/instances?project=sad-ucb-servidor

## `desplegar-frontend.ps1` — publicar el frontend

```
pwsh scripts/desplegar-frontend.ps1            # construye y publica
pwsh scripts/desplegar-frontend.ps1 -Simular   # construye y prepara dist/, sin publicar
```

1. **Las variables del build** se toman de `.env.nube`, en la raíz y fuera de git. Si no existe, se copia de
   [`env.nube.ejemplo`](env.nube.ejemplo), que tiene los valores vigentes. Ninguno es secreto: todos quedan a la vista en
   el JavaScript publicado.
2. **draw.io** (el editor de flujogramas de la 3.2) se publica junto con el frontend, en `/drawio`.
   - Sus archivos salen de la imagen de Docker `jgraph/drawio:32.2.0`, la misma del `docker-compose` del backend.
   - Se guardan en `~/.sad-ucb/drawio-32.2.0`.
   - La primera vez hace falta Docker corriendo; después, no.
3. **Se publica** con la sesión de `firebase login`, que tiene que ser la de andres.aviles@ucb.edu.bo, dueña del
   proyecto `sad-ucb`.

## `desplegar-servidor.ps1` — volver a desplegar el backend o la IA

```
pwsh scripts/desplegar-servidor.ps1 -Servicio backend            # o ia, o todo
pwsh scripts/desplegar-servidor.ps1 -Servicio backend -Simular   # muestra el comando, sin desplegar
```

- **Despliega lo que hay en la carpeta** (`../sad-ucb-backend` o `../sad-ucb-ia`), commiteado o no.
  - Un commit **no** se despliega solo: después de cambiar el backend o la IA, hay que correr esto.
  - Después de cambiar el frontend: `desplegar-frontend.ps1`.
- **La imagen se construye en la nube** (Cloud Build), con el `Dockerfile` de cada repositorio. No hace falta Docker,
  y tarda de 5 a 10 minutos por servicio.
- **La configuración es la del despliegue del 01/12/2026:**
  - recursos: el backend con 1 vCPU y 1 GiB; la IA con 1 vCPU y 4 GiB;
  - cuentas nuevas solo con Google y solo `@ucb.edu.bo`;
  - CORS solo para sad-ucb.web.app;
  - los secretos, desde Secret Manager.
- **Para el backend, la base tiene que estar encendida.** Si no, se despliega igual pero no queda `UP`.

## `levantar-local.ps1` y `bajar-local.ps1` — el entorno de desarrollo

```
pwsh scripts/levantar-local.ps1                 # todo, con la IA usando Gemini
pwsh scripts/levantar-local.ps1 -Ia ollama      # la IA con el modelo local (llama3.1:8b)
pwsh scripts/levantar-local.ps1 -Ia ninguna     # sin IA (sus botones responden 503)
pwsh scripts/levantar-local.ps1 -Abrir          # y abre el navegador al final
pwsh scripts/bajar-local.ps1                    # baja todo
pwsh scripts/bajar-local.ps1 -SinDocker         # baja todo menos la base y draw.io
```

**Qué levanta, en orden y esperando a cada uno:**
1. Docker; si no está abierto, lo abre.
2. La base PostgreSQL + pgvector (:5432) y draw.io (:8090), con `docker compose`.
3. La IA (:8000).
4. El backend (:8080, perfil `dev`).
5. El frontend (:5173).

Lo que ya está corriendo no se vuelve a lanzar. Los registros van a la carpeta temporal, en `sad-ucb-logs/`. El
usuario de desarrollo es `admin@ucb.edu.bo` / `admin123`, y solo existe en la base local.

Con `-Ia gemini`, **la clave de Gemini se lee de Secret Manager** con `gcloud`: no hace falta ningún archivo con la
clave. Queda solo en el proceso de la IA.

**La base local es la de desarrollo, no la de la nube.** Lo que se haga en `localhost` no aparece en sad-ucb.web.app.

---

## Instalar en una máquina nueva (macOS)

1. **Repositorios:** clonar los tres en la misma carpeta.
2. **Herramientas:**
   - **PowerShell 7**: el paquete de Microsoft, o `brew install --cask powershell`.
   - **Google Cloud CLI**: `brew install --cask google-cloud-sdk`.
   - **Node 24** y la CLI de Firebase: `npm install -g firebase-tools`.
   - **Para el entorno local:**
     - Docker Desktop;
     - JDK 21 y Maven 3.9;
     - `uv` (`brew install uv`);
     - y, si se quiere, Ollama con `ollama pull llama3.1:8b`.
3. **Sesiones:** se inicia sesión una vez, siempre con andres.aviles@ucb.edu.bo.
   - `gcloud auth login`
   - `gcloud config set project sad-ucb-servidor`
   - `firebase login`
4. **Dependencias:** `npm ci` en `sad-ucb-frontend` y `uv sync` en `sad-ucb-ia`. El backend las baja Maven solo.
5. **Prueba:** `pwsh scripts/nube.ps1` tiene que mostrar el estado del servidor.

**Probado** (02/12/2026): los cinco scripts en Windows. En macOS: `nube.ps1` (solo el estado), `levantar-local.ps1`,
`bajar-local.ps1` y las simulaciones de los dos despliegues. **Sin probar en macOS:** publicar de verdad, y
`nube.ps1 -Encender` o `-Apagar`. Si algo falla en la Mac, lo primero es revisar que `gcloud`, `npx`, `firebase`,
`docker`, `mvn` y `uv` estén en el PATH de `pwsh`.

## Lo que NO está en git (y cómo recuperarlo)

| Qué | Cómo |
|---|---|
| Contraseña del administrador de la nube (`admin@ucb.edu.bo`) | `gcloud secrets versions access latest --secret=bootstrap-admin-password --project=sad-ucb-servidor` |
| Clave de Gemini, token de la IA, contraseña de la base (`app`) | Igual, con `gemini-clave`, `ia-token` o `db-password-app`. Los scripts no las necesitan: las lee Cloud Run |
| `.env.nube` | Se crea solo desde `env.nube.ejemplo` |
| draw.io | Se saca solo de la imagen de Docker |
| Respaldos de las bases (piloto y desarrollo, con datos de estudiantes) | **Nunca en git.** Llevarlos aparte (disco o nube personal). Se restauran con `pg_restore` |
| `CLAUDE.md`, `NEXT_STEPS.md`, `GUIA_FRONTEND.md`, `docs/` | Fuera de git por decisión del autor (2026-10-04). Llevarlos aparte |

Las cuentas de demostración (`*.demo@ucb.edu.bo`) y sus contraseñas tampoco van acá: el repositorio lo ven otras
personas, y esas cuentas existen en el sistema publicado.
