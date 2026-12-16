# SAD-UCB · Manual de despliegue

Sistema de Auditoría Digital para la planificación de auditorías financieras.
Universidad Católica Boliviana «San Pablo» · Ingeniería de Sistemas.
Trabajo dirigido de Andrés Mauricio Avilés Camacho. Versión de diciembre de 2026.

## 1. Para quién es y cómo leerlo

Este manual es para quien **continúe el proyecto**: alguien de Ingeniería de Sistemas que recibe los tres repositorios
y tiene que levantar SAD-UCB en su máquina, publicarlo en internet y mantenerlo funcionando. No explica cómo se usa el
sistema (eso está en el *Manual de usuario*) ni su diseño interno (eso está en el código y en el documento del trabajo
dirigido).

Qué leer según lo que necesites:

| Si necesitas… | Lee |
|---|---|
| Entender qué piezas hay | Capítulo 2 |
| Trabajar en tu computadora | Capítulos 3 y 4 |
| Publicar el sistema en una cuenta de Google Cloud nueva | Capítulo 5 |
| Mantener un despliegue que ya existe | Capítulo 6 |
| Saber qué cuentas y claves hay que recibir | Capítulo 7 |
| Resolver un error conocido | Capítulo 8 |
| Consultar una variable de configuración | Capítulo 9 |

> **Qué está probado.** Los capítulos 3, 4 y 6 se usaron en Windows y en macOS: el 16/12/2026 se publicó desde una
> Mac con los scripts (encender la base, desplegar el backend y el frontend, y apagarla). El capítulo 5 (desplegar
> desde cero en una cuenta nueva) reconstruye los pasos del despliegue del 01/12/2026 a partir de los scripts y de sus
> notas, y la configuración que resulta (base, bucket, secretos, permisos y servicios) se comparó el 16/12/2026 con la
> del proyecto en uso. **No se repitió en una cuenta limpia**: si un comando falla, el mensaje de `gcloud` suele decir
> qué falta, y la consola web de Google Cloud permite hacer lo mismo con botones.

## 2. Arquitectura

SAD-UCB son tres programas y una base de datos. Cada programa tiene su repositorio, y los tres deben estar clonados
**en la misma carpeta**, porque los scripts se buscan entre sí por esa ruta:

```
<carpeta>/
├── sad-ucb-frontend/   Vue 3 + TypeScript + Vite; aquí están este manual y los scripts
├── sad-ucb-backend/    Spring Boot 4 + Java 21: la API, las reglas y las migraciones
└── sad-ucb-ia/         Python 3.12 + FastAPI: la base de conocimientos y las sugerencias
```

| Pieza | Qué hace | En local | En la nube |
|---|---|---|---|
| Frontend | La aplicación que se abre en el navegador | `npm run dev`, puerto 5173 | Firebase Hosting |
| Backend | La API (`/api/v1`): cuentas, proyectos, fases, firmas, archivos | Maven, puerto 8080 | Cloud Run |
| IA | Indexa las normas y sugiere riesgos, procedimientos, asuntos clave y preguntas | `uvicorn`, puerto 8000 | Cloud Run |
| Base de datos | PostgreSQL 18 con la extensión `pgvector` | Docker, puerto 5432 | Cloud SQL |
| Archivos subidos | Evidencias, flujogramas, documentos del diccionario | Carpeta `data/evidencias` del backend | Cloud Storage |
| draw.io | Editor de flujogramas de la sub-fase 3.2, embebido en un iframe | Docker, puerto 8090 | Archivos estáticos junto al frontend, en `/drawio` |
| LLM | El modelo que redacta las sugerencias | Ollama (`llama3.1:8b`) o Gemini | Gemini (API de Google AI Studio) |

Cómo se comunican:

- El **navegador** habla solo con el **backend**, con un token JWT (30 minutos, renovable por 7 días).
- El **backend** es el único que habla con la **IA**, con un token compartido (`SAD_UCB_IA_TOKEN`). La IA no tiene
  acceso público útil: sin ese token responde 401 a todo, salvo `/health`.
- El backend y la IA usan **la misma base**. El backend es dueño del esquema (lo crea con Flyway); la IA solo lee y
  escribe sus tablas de fragmentos y vectores.
- Si la IA no está, el sistema sigue funcionando: los botones de sugerencias responden «IA no disponible».

## 3. Requisitos

### Herramientas

| Herramienta | Versión | Para qué |
|---|---|---|
| Git | cualquiera reciente | Clonar los repositorios |
| Node.js | 24 (trae `npm` y `npx`) | Frontend |
| JDK | 21 (Temurin) | Backend |
| Maven | 3.9 (el repositorio trae `mvnw`) | Backend |
| uv | 0.11 o superior | IA (instala Python 3.12 y las dependencias) |
| Docker Desktop | cualquiera reciente | Base de datos y draw.io en local |
| PowerShell | 7 (`pwsh`); en Windows sirve también la 5.1 | Scripts de operación |
| Google Cloud CLI (`gcloud`) | reciente | Despliegue y operación en la nube |
| Firebase CLI | `npm install -g firebase-tools` | Publicar el frontend |
| Ollama (opcional) | con `ollama pull llama3.1:8b` | IA local sin internet. Necesita una GPU de unos 6 GB |

Para levantar todo en local hacen falta unos **8 GB de RAM** libres.

### Cuentas

- **Google Cloud**, con una cuenta de facturación activa. El servidor cuesta unos 25 USD al mes con la base encendida
  todo el tiempo (detalle en 6.6).
- **Firebase**: es la misma cuenta de Google; el proyecto de Firebase puede ser el mismo de Google Cloud.
- **Google AI Studio**, para la clave de Gemini. El nivel gratuito alcanza para un curso.
- **GitHub**, con acceso a los tres repositorios. Cada uno corre su integración continua al subir cambios.

## 4. Entorno local

### 4.1 Primera vez

1. Clona los tres repositorios en la misma carpeta.
2. Instala las dependencias:
   - `npm ci` en `sad-ucb-frontend`;
   - `uv sync` en `sad-ucb-ia`;
   - el backend las descarga Maven la primera vez que arranca (unos minutos).
3. En `sad-ucb-frontend`, copia `.env.example` a `.env`. Los valores por omisión apuntan a `localhost`.

### 4.2 Levantar y bajar todo con un comando

Desde la raíz de `sad-ucb-frontend`:

```
pwsh scripts/levantar-local.ps1               # IA con Gemini (lee la clave de Secret Manager con gcloud)
pwsh scripts/levantar-local.ps1 -Ia ollama    # IA con el modelo local
pwsh scripts/levantar-local.ps1 -Ia ninguna   # sin IA: el resto funciona igual
pwsh scripts/bajar-local.ps1                  # baja todo
pwsh scripts/bajar-local.ps1 -SinDocker       # baja todo menos la base y draw.io
```

Levanta, en orden y esperando a cada uno: Docker, la base y draw.io, la IA, el backend y el frontend. Lo que ya está
corriendo no se vuelve a lanzar. Los registros quedan en la carpeta temporal del sistema, en `sad-ucb-logs/`. La primera
vez tarda unos 4 minutos; después, menos de uno.

En Windows, los scripts se corren con `powershell -ExecutionPolicy Bypass -File .\scripts\<script>.ps1`.

> `-Ia gemini` lee la clave del secreto `gemini-clave` del proyecto de Google Cloud que está escrito en el script. Si
> tu sesión de `gcloud` venció o no tienes acceso a ese proyecto, la IA no arranca: usa `gcloud auth login`, o
> `-Ia ninguna`, o levanta la IA a mano con tu clave (4.3).

### 4.3 Paso por paso (cada uno en su terminal)

```
# 1. Base y draw.io (con Docker Desktop abierto)
cd sad-ucb-backend && docker compose up -d

# 2. IA. Con Ollama corriendo, o con Gemini:
#    SAD_UCB_IA_LLM_PROVEEDOR=gemini SAD_UCB_IA_GEMINI_CLAVE=<tu clave>
cd sad-ucb-ia && uv run uvicorn app.main:app --port 8000

# 3. Backend, apuntando a la IA (sin la variable, la IA queda apagada y el resto funciona)
cd sad-ucb-backend && SAD_UCB_IA_URL=http://localhost:8000 ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev

# 4. Frontend
cd sad-ucb-frontend && npm run dev
```

Comprueba con `curl -s localhost:8080/actuator/health` (tiene que decir `UP`) y `curl -s localhost:8000/health`. Entra
a http://localhost:5173 con `admin@ucb.edu.bo` / `admin123`: ese usuario lo crea el perfil `dev` y **solo existe en
local**.

### 4.4 El perfil `dev` del backend

El perfil `dev` (`application-dev.yaml`) es cómodo a propósito, y por eso **nunca se usa en la nube**:

- crea el administrador `admin@ucb.edu.bo` / `admin123`;
- permite crear cuentas con correo y contraseña;
- no limita las consultas a la IA;
- publica la documentación de la API en http://localhost:8080/swagger-ui.html.

Fuera de `dev`, todo arranca cerrado: sin documentación de la API, sin registro con contraseña y con el administrador
que digan las variables `BOOTSTRAP_ADMIN_*`.

### 4.5 Antes de publicar un cambio: lo mismo que la integración continua

| Repositorio | Comandos |
|---|---|
| Frontend | `npx oxlint .` · `npx eslint . --max-warnings 0` · `npm run type-check` · `npx vitest run` · `TZ=UTC npx vitest run` · `npm run build-only` |
| Backend | `./mvnw -B clean test` (usa Testcontainers: necesita Docker) |
| IA | `uv run ruff check app tests` · `uv run ruff format --check app tests` · `uv run pytest -m "not integracion and not ollama"` |

La integración continua corre en **UTC**. Bolivia está en UTC−4: por eso conviene correr también `TZ=UTC npx vitest
run`, porque un test que depende de la fecha puede pasar en tu máquina y fallar en GitHub.

> `mvn test` compila sobre `target/`, y si el backend está corriendo con DevTools, **se reinicia** y aplica en ese
> momento cualquier migración nueva a tu base local.

## 5. Despliegue en Google Cloud desde cero

Este capítulo es para montar SAD-UCB en **una cuenta tuya**. El despliegue actual (capítulo 6) depende de un crédito
de prueba que vence el **10/02/2027**; después de esa fecha, lo más probable es que tengas que hacer esto.

> **Antes de empezar.** En los comandos, reemplaza `<PROYECTO>` por el identificador de tu proyecto de Google Cloud.
> Todo va en **`us-central1`**, una de las regiones más baratas. Si usas otra, cámbiala en todos los comandos y en los
> scripts (5.6). Los comandos están escritos para macOS o Linux, con `\` para seguir en la línea siguiente. En
> Windows, usa PowerShell y escribe cada comando en una sola línea.

### 5.1 Proyecto y servicios

```
gcloud auth login
gcloud projects create <PROYECTO>
gcloud billing projects link <PROYECTO> --billing-account=<ID-DE-TU-CUENTA-DE-FACTURACIÓN>
gcloud config set project <PROYECTO>
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  sqladmin.googleapis.com secretmanager.googleapis.com storage.googleapis.com iamcredentials.googleapis.com
```

El identificador de la cuenta de facturación aparece en https://console.cloud.google.com/billing.

### 5.2 Base de datos (Cloud SQL)

```
gcloud sql instances create sad-ucb-db --database-version=POSTGRES_18 --edition=ENTERPRISE \
  --tier=db-g1-small --region=us-central1 --storage-type=SSD --storage-size=10GB \
  --backup-start-time=07:00 --root-password=<CONTRASEÑA-POSTGRES>
gcloud sql databases create sad_ucb --instance=sad-ucb-db
gcloud sql users create app --instance=sad-ucb-db --password=<CONTRASEÑA-APP>
```

- Tarda de 5 a 10 minutos.
- `db-g1-small` alcanza para un curso de unas 30 personas.
- El respaldo diario queda a las 07:00 UTC, que son las 03:00 en Bolivia.
- **No hace falta crear tablas ni la extensión `vector`**: las crea el backend al arrancar, con sus migraciones.
- Guarda las dos contraseñas en un gestor de contraseñas. La de `app` va también a Secret Manager (5.4).

### 5.3 Archivos (Cloud Storage)

```
gcloud storage buckets create gs://<PROYECTO>-archivos --location=us-central1 \
  --uniform-bucket-level-access --public-access-prevention
```

Las descargas son una redirección a una **URL firmada** de 15 minutos, y el navegador la sigue con origen `null`. Por
eso el bucket necesita una regla de CORS que permita `GET` desde cualquier origen. Crea `cors.json`:

```
[{ "origin": ["*"], "method": ["GET"], "maxAgeSeconds": 3600,
   "responseHeader": ["Content-Type", "Content-Disposition", "Content-Length"] }]
```

y aplícala con `gcloud storage buckets update gs://<PROYECTO>-archivos --cors-file=cors.json`. El bucket sigue sin
acceso público: solo se puede leer con una URL firmada por el backend.

### 5.4 Secretos (Secret Manager)

Son seis. Cada uno se crea con:

```
printf '%s' '<VALOR>' | gcloud secrets create <NOMBRE> --data-file=-
```

| Secreto | Qué es | Cómo generarlo |
|---|---|---|
| `db-password-app` | Contraseña del usuario `app` de la base | La de 5.2 |
| `jwt-secret` | Firma de los tokens de sesión | `openssl rand -base64 48` (tiene que tener al menos 32 bytes) |
| `ia-token` | Token compartido entre el backend y la IA | `openssl rand -hex 32` |
| `bootstrap-admin-password` | Contraseña del primer administrador | Una contraseña fuerte |
| `gemini-clave` | Clave de la API de Gemini | Google AI Studio (5.9) |
| `ia-database-url` | Conexión de la IA a la base | Ver abajo |

`ia-database-url` es una URL de PostgreSQL que llega a Cloud SQL por el socket que monta Cloud Run:

```
postgresql://app:<CONTRASEÑA-APP>@/sad_ucb?host=/cloudsql/<PROYECTO>:us-central1:sad-ucb-db
```

Si la contraseña tiene caracteres como `@`, `/`, `:` o `?`, escríbelos codificados (`%40`, `%2F`, `%3A`, `%3F`), o
genera una contraseña que solo tenga letras y números.

> Para cambiar un secreto más adelante: `printf '%s' '<NUEVO>' | gcloud secrets versions add <NOMBRE> --data-file=-`,
> y vuelve a desplegar el servicio que lo usa. Cloud Run lee la versión `latest` al arrancar cada instancia.

### 5.5 Cuentas de servicio y permisos

Cada servicio de Cloud Run corre con su propia cuenta, con los permisos justos:

```
gcloud iam service-accounts create sad-ucb-backend
gcloud iam service-accounts create sad-ucb-ia

# Las dos llegan a la base
for SA in sad-ucb-backend sad-ucb-ia; do
  gcloud projects add-iam-policy-binding <PROYECTO> \
    --member=serviceAccount:$SA@<PROYECTO>.iam.gserviceaccount.com --role=roles/cloudsql.client
done

# Cada una lee solo sus secretos
leer() {
  gcloud secrets add-iam-policy-binding $1 \
    --member=serviceAccount:$2@<PROYECTO>.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor
}
for S in db-password-app jwt-secret bootstrap-admin-password ia-token; do leer $S sad-ucb-backend; done
for S in ia-database-url gemini-clave ia-token; do leer $S sad-ucb-ia; done

# El backend lee y escribe los archivos del bucket
gcloud storage buckets add-iam-policy-binding gs://<PROYECTO>-archivos \
  --member=serviceAccount:sad-ucb-backend@<PROYECTO>.iam.gserviceaccount.com --role=roles/storage.objectAdmin

# El backend firma las URL de descarga. En Cloud Run no hay archivo de clave: firma con la API de IAM,
# y para eso necesita permiso sobre su propia cuenta.
gcloud iam service-accounts add-iam-policy-binding sad-ucb-backend@<PROYECTO>.iam.gserviceaccount.com \
  --member=serviceAccount:sad-ucb-backend@<PROYECTO>.iam.gserviceaccount.com \
  --role=roles/iam.serviceAccountTokenCreator
```

> Estos permisos son los del proyecto en uso, comprobados el 16/12/2026. Si un despliegue falla por permisos, el
> registro de Cloud Run dice cuál falta.

### 5.6 Valores que hay que cambiar en los repositorios

Los scripts tienen escritos los nombres del despliegue actual. Para una cuenta nueva, cámbialos **antes** de desplegar:

| Archivo (en `sad-ucb-frontend`) | Qué cambiar |
|---|---|
| `scripts/desplegar-servidor.ps1` | `$PROYECTO`, `$REGION`, `$CONEXION_SQL` (`<PROYECTO>:us-central1:sad-ucb-db`). `$URL_IA` y `$SALUD`, después de desplegar cada servicio (5.7 y 5.8). En el bloque de variables del backend: `GCS_BUCKET`, `SAD_UCB_CORS_ALLOWED_ORIGINS` (la dirección del frontend, 5.10), `BOOTSTRAP_ADMIN_EMAIL` y, si corresponde, `SAD_UCB_GOOGLE_DOMINIOS_PERMITIDOS` |
| `scripts/nube.ps1` | `$PROYECTO`, `$REGION`, `$BASE` y `$SALUD` |
| `scripts/levantar-local.ps1` | El proyecto del que lee `gemini-clave` (aparece dos veces) |
| `scripts/env.nube.ejemplo` | `VITE_API_BASE_URL`, `VITE_DRAWIO_URL` y `VITE_GOOGLE_CLIENT_ID` (5.10 y 5.11). Si ya existe `.env.nube` en la raíz, cámbialo también ahí: el script lo prefiere |
| `scripts/desplegar-frontend.ps1` | Solo los mensajes con la dirección del sitio |
| `.firebaserc` | El proyecto de Firebase (5.10) |

Si creas un cliente de Google nuevo (5.11), cambia también el Client ID que usa el entorno local: en `.env.example`
del frontend y en `application-dev.yaml` del backend.

### 5.7 Desplegar la IA

```
pwsh scripts/desplegar-servidor.ps1 -Servicio ia
```

El script construye la imagen en la nube con el `Dockerfile` del repositorio: no necesitas Docker en tu máquina.
Tarda de 5 a 10 minutos. Despliega con:

- 1 vCPU y **4 GiB** de memoria: con 2 GiB, la indexación de una norma larga se quedó sin memoria;
- de 0 a 2 instancias: sin visitas, se apaga sola y no cobra;
- Gemini como LLM, y sus tres secretos (`ia-database-url`, `gemini-clave` e `ia-token`).

Al terminar, anota su dirección y ponla en `$URL_IA` de `desplegar-servidor.ps1`:

```
gcloud run services describe sad-ucb-ia --region=us-central1 --format='value(status.url)'
```

> La IA responde 500 «vector type not found» hasta que el backend arranque por primera vez, porque la extensión
> `vector` la crea la migración V1 del backend. Es normal en este paso.

> La primera vez, `gcloud` crea un repositorio de Artifact Registry para las imágenes (el script acepta solo, con
> `--quiet`). Si la construcción falla por permisos, da a la cuenta de servicio de
> Compute predeterminada (`<NÚMERO-DEL-PROYECTO>-compute@developer.gserviceaccount.com`) el rol `roles/run.builder`.

### 5.8 Desplegar el backend

```
pwsh scripts/desplegar-servidor.ps1 -Servicio backend
```

Con la base encendida, el backend:

1. corre sus migraciones (75 al 16/12/2026), que crean el esquema completo y la extensión `vector`;
2. como todavía no hay ningún administrador, crea el primero con `BOOTSTRAP_ADMIN_EMAIL` y el secreto
   `bootstrap-admin-password`;
3. responde `UP` en `/actuator/health`. Los primeros 20 segundos responde `OUT_OF_SERVICE`: el script espera.

Pon su dirección en `$SALUD` de los dos scripts (agregándole `/actuator/health`) y en `VITE_API_BASE_URL` (agregándole
`/api/v1`).

**Orden:** la IA va antes que el backend, porque el backend necesita la dirección de la IA. Con `-Servicio todo` el
script ya despliega en ese orden.

### 5.9 Clave de Gemini

1. Entra a https://aistudio.google.com con la cuenta de Google que quieras usar y crea una clave de API («Get API
   key»).
2. Guárdala en el secreto `gemini-clave` (5.4) y vuelve a desplegar la IA si ya estaba desplegada.

El modelo es `gemini-3.5-flash-lite` (`SAD_UCB_IA_GEMINI_MODELO`). **El nivel gratuito permite unas 500 consultas
por día**, y el sistema limita a 10 consultas por proyecto (6.7). Ojo: si se vincula el proyecto de AI Studio a una
cuenta de facturación, Gemini puede responder 402 «prepayment credits are depleted», porque el nivel de pago de AI
Studio pide su propio prepago, aparte del crédito de Google Cloud. Si pasa, desvincúlalo y vuelve al nivel gratuito.

### 5.10 Publicar el frontend (Firebase Hosting)

Lo más simple es usar **el mismo proyecto** de Google Cloud:

```
npm install -g firebase-tools
firebase login
firebase projects:addfirebase <PROYECTO>
```

Pon `<PROYECTO>` en `.firebaserc`. El sitio queda en `https://<PROYECTO>.web.app` (y en `.firebaseapp.com`). Esa
dirección va en:

- `VITE_DRAWIO_URL` = `https://<PROYECTO>.web.app/drawio`;
- `SAD_UCB_CORS_ALLOWED_ORIGINS` del backend = `https://<PROYECTO>.web.app,https://<PROYECTO>.firebaseapp.com`
  (después, vuelve a desplegar el backend);
- los orígenes autorizados del cliente de Google (5.11).

Después:

```
pwsh scripts/desplegar-frontend.ps1 -Simular   # construye y prepara dist/, sin publicar
pwsh scripts/desplegar-frontend.ps1            # construye y publica
```

El script construye con `vite build --mode nube` (lee `.env.nube`) y copia **draw.io** a `dist/drawio`. Los archivos
de draw.io salen de la imagen de Docker `jgraph/drawio:32.2.0`, la misma del `docker-compose` del backend: la primera
vez necesita Docker corriendo, y después los guarda en `~/.sad-ucb/drawio-32.2.0`.

> Ninguna variable `VITE_*` es secreta: todas quedan a la vista en el JavaScript publicado.

### 5.11 «Continuar con Google»

El inicio de sesión con Google usa un **Client ID** (público) que va en el frontend y en el backend. El secreto del
cliente **no se usa** y no debe guardarse en ningún repositorio.

1. En la consola de Google Cloud, **Google Auth Platform**: configura la pantalla de consentimiento (nombre de la
   aplicación y correo de soporte) y el público. Con «Externo», cualquiera con cuenta de Google puede intentar
   entrar; el backend igual rechaza los dominios que no estén en `SAD_UCB_GOOGLE_DOMINIOS_PERMITIDOS`.
2. **Clientes → Crear cliente**, tipo «Aplicación web». En «Orígenes de JavaScript autorizados», agrega:
   - `https://<PROYECTO>.web.app`
   - `https://<PROYECTO>.firebaseapp.com`
   - `http://localhost:5173`, si también lo vas a usar en local.
3. Copia el Client ID a `VITE_GOOGLE_CLIENT_ID` de `.env.nube`. `desplegar-servidor.ps1` lo toma de ahí para el
   backend, así que los dos quedan iguales.
4. Vuelve a desplegar el backend y el frontend.

Si el Client ID del frontend y el del backend no coinciden, el botón aparece pero el backend rechaza el inicio de
sesión.

### 5.12 Primer ingreso y contenido inicial

1. Entra al sitio con el administrador inicial: el correo de `BOOTSTRAP_ADMIN_EMAIL` y la contraseña de
   `bootstrap-admin-password` (`gcloud secrets versions access latest --secret=bootstrap-admin-password`). En
   **Usuarios**, da el rol de administrador a una segunda persona de confianza: si un administrador pierde su
   contraseña, otro se la restablece.

   > El secreto **solo se usa cuando no hay ningún administrador activo**: para crear el primero o para rescatar el
   > sistema (8). Si después cambias la contraseña en la aplicación, el secreto ya no la refleja, y cambiar el secreto
   > no cambia la contraseña de un administrador que ya existe.
2. **Base de conocimientos de la IA.** En **Diccionario**, sube las normas y guías (PDF de hasta 25 MB). En cada una,
   **Usar en la IA**, y elige en qué sugerencias se usa. La configuración del curso de 2026 fue:

   | Documentos | Usos |
   |---|---|
   | NIA 315, 320, 330, 500, 540 (Revisada) y NIA-ES 570 (Revisada 2024) | Todas |
   | NIA-ES 240 y la guía del IFAC para pymes (volumen 2) | Riesgos y procedimientos |
   | NIA 701 y la guía de asuntos clave de auditoría | Asuntos clave |

   Indexar una norma larga tarda algunos minutos. Las normas tienen derechos de autor: **no las subas a los
   repositorios**.
3. **Banco de preguntas** de control interno (la sub-fase 3.1): se cargan en **Banco de preguntas**, a mano o desde un
   `.csv`.
4. **Cuentas.** Fuera de `dev`, las cuentas se crean con «Continuar con Google» (solo los dominios permitidos), o las
   crea el administrador en **Usuarios** con una contraseña temporal.

### 5.13 Comprobar que todo funciona

- `curl -s https://<backend>/actuator/health` responde `{"status":"UP"}`.
- `curl -s https://<ia>/health` responde, y cualquier otra ruta de la IA sin token responde 401.
- `https://<backend>/v3/api-docs` responde 401 o 404: la documentación de la API está cerrada fuera de `dev`.
- En el sitio: crea un proyecto, sube una evidencia y descárgala (prueba el bucket y la URL firmada), abre un
  flujograma en la 3.2 (prueba draw.io) y pide una sugerencia en la 4.3 (prueba la IA y Gemini).
- Entra como administrador a **Estado del sistema**: el backend, la base y la IA tienen que aparecer en verde.

## 6. Operación de un despliegue existente

Al 16/12/2026, el despliegue en uso es este (todo en `us-central1`):

| Pieza | Dónde |
|---|---|
| Aplicación | https://sad-ucb.web.app (Firebase Hosting, proyecto `sad-ucb`) |
| Backend | Cloud Run `sad-ucb-backend`, proyecto `sad-ucb-servidor` |
| IA | Cloud Run `sad-ucb-ia`, mismo proyecto |
| Base | Cloud SQL `sad-ucb-db` (PostgreSQL 18, `db-g1-small`, 10 GB) |
| Archivos | Cloud Storage `gs://sad-ucb-servidor-archivos` |
| Secretos | Secret Manager: los seis de 5.4 |

> **¿La nube tiene la última versión?** En **Estado del sistema**, el dato «Última migración» de la base dice hasta
> qué migración se aplicó. Si es menor que la última de `sad-ucb-backend/src/main/resources/db/migration/`, falta
> publicar el backend (y, en general, también el frontend): 6.2.

### 6.1 Encender y apagar

```
pwsh scripts/nube.ps1                   # estado: base encendida o apagada, y salud del backend
pwsh scripts/nube.ps1 -Encender         # enciende la base (1 a 3 min) y espera a que el backend responda
pwsh scripts/nube.ps1 -Encender -Demo   # además, una instancia del backend siempre lista
pwsh scripts/nube.ps1 -Apagar           # apaga la base y quita el modo demostración
```

- **Solo la base cobra por estar encendida** (unos 0,84 USD por día). El backend y la IA se apagan solos sin visitas;
  la primera visita los despierta en unos 30 segundos.
- **Con la base apagada**, el sitio abre pero no deja iniciar sesión. Los datos no se pierden.
- **`-Demo`** evita esos 30 segundos el día de una presentación, pero cobra mientras esté puesto: al terminar, `-Apagar`.
- **Durante un semestre de uso**, deja la base encendida: los estudiantes trabajan a cualquier hora.

### 6.2 Publicar una versión nueva

| Si cambió… | Corre |
|---|---|
| El frontend | `pwsh scripts/desplegar-frontend.ps1` |
| El backend | `pwsh scripts/desplegar-servidor.ps1 -Servicio backend` (con la base encendida) |
| La IA | `pwsh scripts/desplegar-servidor.ps1 -Servicio ia` |
| Varios | Primero el servidor (`-Servicio todo`), después el frontend |

- **Un commit no se publica solo.** Los scripts despliegan lo que está en la carpeta, commiteado o no: antes de
  desplegar, deja la carpeta en el commit que quieres publicar y con las pruebas en verde (4.5).
- `-Simular` muestra lo que haría, sin publicar.
- Cuando un cambio toca el backend y el frontend a la vez (un campo nuevo en la API, por ejemplo), publica primero el
  backend: el frontend nuevo con el backend viejo puede fallar; al revés, en general no.

### 6.3 Migraciones de la base

- El esquema lo maneja **Flyway**: cada cambio es un archivo nuevo `V<n>__<descripción>.sql` en
  `sad-ucb-backend/src/main/resources/db/migration/`.
- Se aplican **solas al arrancar el backend**, en orden. Hibernate solo valida (`ddl-auto: validate`): si una entidad no
  coincide con la tabla, el backend no arranca.
- **Nunca edites una migración que ya se aplicó** en algún lado: Flyway compara su suma de verificación y el backend no
  arranca. Si te equivocaste, crea otra migración que lo corrija.
- Antes de publicar una migración que borra o transforma datos, haz un respaldo (6.4).
- Un test fija la última versión esperada (`SistemaControllerTest`): al agregar una migración, actualízalo.

### 6.4 Respaldos y restauración

**Automáticos.** Cloud SQL guarda un respaldo diario (a las 03:00 de Bolivia) y conserva los últimos 7.

```
gcloud sql backups list --instance=sad-ucb-db
gcloud sql backups restore <ID-DEL-RESPALDO> --restore-instance=sad-ucb-db   # reemplaza la base completa
```

**Manuales**, por ejemplo antes de una migración riesgosa o al cerrar un semestre:

```
gcloud sql export sql sad-ucb-db gs://<PROYECTO>-archivos/respaldos/sad_ucb_$(date +%F).sql --database=sad_ucb
gcloud storage cp -r gs://<PROYECTO>-archivos ./respaldo-archivos          # los archivos subidos
```

La primera exportación puede fallar por permisos: el mensaje de error nombra la cuenta de servicio de la instancia, a la
que hay que darle `roles/storage.objectAdmin` sobre el bucket.

La base y los archivos van juntos: la base guarda la ruta de cada archivo, y uno sin el otro queda incompleto.

> **Los respaldos tienen datos personales de estudiantes.** Nunca van a un repositorio ni a una carpeta compartida.

### 6.5 Errores y registros

- **Estado del sistema** (solo el administrador, en la aplicación): salud del backend, la base y la IA, y los errores
  de los últimos 30 días.
- Cada error que ve un usuario trae un **código de referencia** de 8 caracteres (por ejemplo, `A7F3K2QD`). Ese
  código aparece en **Estado del sistema** y en cada línea del registro del backend, así:
  `ERROR [A7F3K2QD]`.
- Los registros completos están en Cloud Logging. Se leen desde la terminal:

  ```
  gcloud run services logs read sad-ucb-backend --region=us-central1 --limit=200
  gcloud run services logs read sad-ucb-ia --region=us-central1 --limit=200
  ```

  o desde la consola web: Cloud Run → el servicio → Registros. Ahí se puede buscar el código de referencia.

### 6.6 Costos

| Concepto | Costo aproximado |
|---|---|
| Cloud SQL encendida (`db-g1-small`) | 0,035 USD por hora, unos 25 USD al mes |
| Cloud SQL apagada (solo el disco) | menos de 2 USD al mes |
| Cloud Run (backend e IA) | casi nada con 0 instancias mínimas; cobra solo mientras atiende |
| Cloud Storage | centavos al mes |
| Firebase Hosting | gratis dentro de su cuota gratuita |
| Gemini | gratis en el nivel gratuito |

Para un curso de 30 estudiantes se estimó un total de unos **35 USD al mes**. Pon una **alerta de presupuesto** en
https://console.cloud.google.com/billing → Presupuestos y alertas, para enterarte antes de una sorpresa.

### 6.7 Límites de la IA

| Variable del backend | Por omisión | Para qué |
|---|---|---|
| `SAD_UCB_IA_CONSULTAS_POR_PROYECTO` | 10 (0 en `dev`: sin límite) | Consultas de sugerencias por proyecto. Una consulta que falla no cuenta |
| `SAD_UCB_IA_CONSULTAS_SIMULTANEAS` | 1 (4 en la nube) | Consultas que la IA atiende a la vez. 1 con Ollama, que atiende de a una |

Para cambiarlas en la nube, agrégalas al bloque de variables de `desplegar-servidor.ps1` y vuelve a desplegar el backend.

## 7. Entrega de cuentas y secretos

Lo que **está** en los repositorios: el código, los scripts de operación, este manual, las direcciones públicas y el
Client ID de Google (que es público).

Lo que **no está**, y cómo se recibe:

| Qué | Cómo se recibe o se rehace |
|---|---|
| Acceso al proyecto de Google Cloud | Que la persona dueña te agregue como Propietario en IAM, o crea tu propio proyecto (capítulo 5) |
| Acceso al proyecto de Firebase | Igual, desde la consola de Firebase → Configuración → Usuarios y permisos |
| Los seis secretos | Ya están en Secret Manager: con acceso al proyecto, `gcloud secrets versions access latest --secret=<NOMBRE>`. No hace falta copiarlos a ningún archivo |
| Contraseñas de la base (`app` y `postgres`) | `app` está en `db-password-app`. La de `postgres` se puede cambiar desde la consola de Cloud SQL → Usuarios |
| Clave de Gemini | Es de la cuenta de quien la creó: lo mejor es crear una propia (5.9) |
| El JSON del cliente de Google (con el secreto) | No hace falta: el sistema no usa el secreto. Si lo descargas, guárdalo fuera de los repositorios (los `.gitignore` ya excluyen `OAuth.json` y `client_secret*.json`) |
| Respaldos de la base | Se entregan aparte, en un medio privado: tienen datos de estudiantes |
| Las normas de la base de conocimientos | Se entregan aparte: tienen derechos de autor |
| Cuentas de demostración | Viven en la base. Sus contraseñas no se escriben en ningún repositorio |

**Al traspasar un despliegue:**

- La persona que recibe entra como administrador (le da el rol quien ya lo tenga, en **Usuarios**). Después se quita
  el rol, o se desactiva, a quien deja el proyecto.
- Cambia `jwt-secret` (5.4) y vuelve a desplegar el backend: se cierran todas las sesiones abiertas, y nadie conserva
  acceso con un token viejo.
- Cambia también `bootstrap-admin-password`, para que el rescate (8) use una contraseña que solo conozca quien recibe.

## 8. Problemas conocidos

| Síntoma | Causa y solución |
|---|---|
| El backend recién desplegado responde `OUT_OF_SERVICE` | Está terminando de arrancar. Espera unos 20 segundos |
| Nadie puede entrar como administrador (contraseña perdida, cuenta desactivada) | Si queda otro administrador, que la restablezca en **Usuarios**. Si no queda ninguno activo, el backend aplica el rescate al arrancar: crea o reactiva la cuenta de `BOOTSTRAP_ADMIN_EMAIL` con la contraseña del secreto `bootstrap-admin-password`. Si la cuenta existe y está activa, el rescate no actúa: hay que desactivarla en la base y reiniciar el backend |
| El backend no queda `UP` después de desplegar | La base está apagada: `pwsh scripts/nube.ps1 -Encender` |
| La IA responde 500 «vector type not found» | El backend todavía no corrió sus migraciones (la extensión `vector` la crea V1). Despliega o arranca el backend |
| Indexar una norma deja la IA «no disponible» | La IA se quedó sin memoria y Cloud Run la reinició. Tiene que tener 4 GiB. Vuelve a indexar el documento |
| Gemini responde 402 «prepayment credits are depleted» | El proyecto de AI Studio está vinculado a facturación. Desvincúlalo (5.9) |
| El botón de Google aparece, pero el inicio de sesión falla | El Client ID del frontend y el del backend no coinciden, o falta el origen en el cliente (5.11) |
| Una descarga falla con error de CORS | Falta la regla de CORS del bucket (5.3) |
| La primera pantalla tarda unos 30 segundos | El backend estaba en 0 instancias y está arrancando. Para una presentación, `nube.ps1 -Encender -Demo` |
| El backend local no arranca con `ClassFormatError` o «Invalid method Code length 0» | Un `.class` de `target/` quedó a medio escribir (una compilación cortada, o una carpeta sincronizada con iCloud u OneDrive). `./mvnw clean compile` y vuelve a levantarlo |
| Un test del frontend pasa en tu máquina y falla en GitHub | Depende de la zona horaria: corre `TZ=UTC npx vitest run` |
| Una fecha aparece un día antes | Una fecha `LocalDate` del backend se convirtió con `new Date(texto)`. Usa las funciones de `src/lib/fecha.ts` |
| En Windows, `gcloud` desde Git Bash parte argumentos o crea archivos raros | `gcloud.cmd` interpreta los espacios y `( & >`. Usa PowerShell |
| En Windows, `npm` falla con «no es una aplicación Win32 válida» | Usa `npm.cmd` |
| En macOS Intel, `uv sync` de la IA falla con `onnxruntime` o `cryptography` | No publican paquetes para esa plataforma. El `pyproject.toml` ya fija `onnxruntime` 1.23.2 ahí; `cryptography` se compila y necesita OpenSSL (por ejemplo, de MacPorts, con `OPENSSL_DIR`) |

## 9. Referencia de configuración

### 9.1 Backend (`application.yaml`)

| Variable | Por omisión | Qué es |
|---|---|---|
| `SPRING_DATASOURCE_URL` | — (en `dev`, `localhost:5432/sad_ucb`) | Conexión JDBC. En Cloud Run: `jdbc:postgresql:///sad_ucb?cloudSqlInstance=<conexión>&socketFactory=com.google.cloud.sql.postgres.SocketFactory` |
| `SPRING_DATASOURCE_USERNAME` y `_PASSWORD` | — | Usuario de la base (`app` en la nube) |
| `JWT_SECRET` | uno inseguro, solo para desarrollo | Firma de los tokens. **Siempre propio fuera de `dev`**: el valor por omisión está en el repositorio |
| `BOOTSTRAP_ADMIN_EMAIL`, `_PASSWORD` y `_NOMBRE` | vacíos (en `dev`, `admin@ucb.edu.bo` / `admin123`) | Primer administrador. Sin ellos y sin ningún administrador, el backend no arranca |
| `SAD_UCB_CORS_ALLOWED_ORIGINS` | los `localhost` de desarrollo | Direcciones del frontend |
| `SAD_UCB_GOOGLE_CLIENT_ID` | vacío: sin «Continuar con Google» | Client ID de Google |
| `SAD_UCB_GOOGLE_DOMINIOS_PERMITIDOS` | vacío: cualquier cuenta | Dominios admitidos al entrar con Google |
| `SAD_UCB_REGISTRO_CON_PASSWORD` | `false` (`true` en `dev`) | Crear cuentas con correo y contraseña. Apagado porque no comprueba que la persona sea dueña del correo |
| `SAD_UCB_REGISTRO_DOMINIOS_PERMITIDOS` | `ucb.edu.bo` | Dominios admitidos al crear una cuenta con contraseña |
| `SAD_UCB_STORAGE_TIPO` | `local` | `local` (carpeta) o `gcs` (Cloud Storage) |
| `SAD_UCB_STORAGE_DIR` | `./data/evidencias` | Carpeta, con `local` |
| `GCS_BUCKET` | — | Bucket, con `gcs` |
| `SAD_UCB_IA_URL` | vacío: IA apagada | Dirección del servicio de IA |
| `SAD_UCB_IA_TOKEN` | vacío | Token compartido con la IA |
| `SAD_UCB_IA_TIMEOUT_RESPUESTA` | `5m` | Espera máxima a la IA. El tiempo de espera de Cloud Run (600 s) tiene que ser mayor |
| `SAD_UCB_IA_CONSULTAS_SIMULTANEAS` y `_POR_PROYECTO` | 1 y 10 | Ver 6.7 |
| `SAD_UCB_SISTEMA_RETENCION_DIAS` | 30 | Días que se guardan los errores de **Estado del sistema** |
| `SAD_UCB_SISTEMA_ENLACE_REGISTROS` | vacío | Enlace a Cloud Logging que muestra **Estado del sistema** |
| `SPRINGDOC_API_DOCS_ENABLED` y `SPRINGDOC_SWAGGER_UI_ENABLED` | `false` (`true` en `dev`) | Documentación de la API |
| `JAVA_TOOL_OPTIONS` | — | En la nube: `-XX:MaxRAMPercentage=75 -Duser.timezone=UTC` |

### 9.2 IA (`app/config.py`, prefijo `SAD_UCB_IA_`)

| Variable | Por omisión | Qué es |
|---|---|---|
| `SAD_UCB_IA_DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/sad_ucb` | Conexión a la base |
| `SAD_UCB_IA_TOKEN` | vacío: sin control (solo en local) | El mismo token del backend |
| `SAD_UCB_IA_LLM_PROVEEDOR` | `ollama` | `ollama` o `gemini` |
| `SAD_UCB_IA_OLLAMA_URL` y `_OLLAMA_MODELO` | `http://localhost:11434` y `llama3.1:8b` | Con Ollama |
| `SAD_UCB_IA_GEMINI_CLAVE` y `_GEMINI_MODELO` | — y `gemini-3.5-flash-lite` | Con Gemini |
| `SAD_UCB_IA_LLM_PRECARGAR` | `true` | Carga el modelo de Ollama al arrancar. En la nube, `false` |
| `SAD_UCB_IA_DOCUMENTACION` | `false` | Documentación de la API de la IA (`/docs`) |

El modelo de *embeddings* (`paraphrase-multilingual-MiniLM-L12-v2`, 384 dimensiones) viene dentro de la imagen de
Docker: no se descarga al arrancar.

### 9.3 Frontend (`.env`, `.env.nube`)

| Variable | Qué es |
|---|---|
| `VITE_API_BASE_URL` | Dirección del backend, con `/api/v1` |
| `VITE_DRAWIO_URL` | Dirección de draw.io (en local, `http://localhost:8090`) |
| `VITE_GOOGLE_CLIENT_ID` | Client ID de Google. Vacío: sin el botón |
| `VITE_IA_HABILITADA` | `false` oculta los botones de sugerencias |
| `VITE_REGISTRO_CON_PASSWORD` | `true` muestra el registro con contraseña (tiene que coincidir con el backend) |
| `VITE_DOMINIOS_REGISTRO` | Dominios que acepta el formulario de registro (por omisión, `ucb.edu.bo`) |

### 9.4 Dónde seguir leyendo

- `scripts/README.md`: cada script en detalle.
- `README.md` de cada repositorio: estructura, pruebas y decisiones de cada parte.
- Documentación de la API: http://localhost:8080/swagger-ui.html, con el backend en `dev`.
