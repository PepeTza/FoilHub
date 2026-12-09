# Informe Técnico — FoilHub

> **Plataforma web para intercambio de cartas del Digimon Card Game con Clean Architecture, Docker Swarm y AWS**

---

## 1. Preliminares

### 1.1 Ficha del proyecto

| Campo | Detalle |
|---|---|
| **Proyecto** | FoilHub |
| **Institución** | Universidad Católica Andrés Bello (UCAB) |
| **Asignatura** | Computación en la nube |
| **Integrantes** | **Daniel Haro** (Backend y dominio) · **Ronald Gómez** (Plataforma y frontend) |
| **Docente** | Jhoberth Andrés Bravo Viloria |
| **Fecha** | 09/12/2026 |
| **Repositorio** | [https://github.com/PepeTza/FoilHub](https://github.com/PepeTza/FoilHub) |
| **URL en producción** | [https://foilhub.duckdns.org](https://foilhub.duckdns.org) · API Docs: [https://foilhub.duckdns.org/api/docs](https://foilhub.duckdns.org/api/docs) |

### 1.2 Contexto y planteamiento del problema

En los juegos de cartas coleccionables (TCG) como el **Digimon Card Game**, los jugadores suelen acumular copias repetidas de ciertas cartas mientras buscan otras específicas para completar sus mazos. Coordinar intercambios mediante chats grupales o redes sociales resulta desordenado: es difícil saber qué ofertas siguen vigentes, encontrar coincidencias exactas ("tengo lo que buscas y buscas lo que tengo") y evitar acuerdos duplicados sobre una misma carta.

**FoilHub** nace como un proyecto universitario que resuelve este problema mediante una aplicación web moderna, diseñada bajo **Clean Architecture** y desplegada en infraestructura en la nube (**AWS EC2**) orquestada con **Docker Swarm**.

En la plataforma, cada usuario registrado puede publicar ofertas con la forma *"doy N copias de la carta X y quiero M copias de la carta Y"*, descubrir automáticamente ofertas inversas compatibles (*matches*) y gestionar propuestas de intercambio. El intercambio físico ocurre fuera de la plataforma: cuando el dueño de una oferta acepta una propuesta, el sistema cierra las ofertas involucradas de forma atómica y revela los datos de contacto de ambas partes.

### 1.3 Stack tecnológico

| Capa / Área | Tecnologías principales |
|---|---|
| **Backend** | NestJS 12, TypeScript 6 (ESM), Prisma ORM 7 (`@prisma/adapter-pg`), PostgreSQL 17 |
| **Frontend** | React 19, Vite 6, TypeScript 5.8, React Router 7, Tailwind CSS 4 (`@theme`, `@fontsource`) |
| **Proxy y entrega web** | nginx (`nginx:stable-alpine`) con HTTPS/TLS 1.2–1.3 (Let's Encrypt) + HTTP/2, redirección `80 → 443`, SPA estática y reverse proxy `/api/*` |
| **Contenedores y orquestación** | Docker Engine, Docker Compose (desarrollo), Docker Swarm (clúster de 3 nodos en AWS EC2), Docker Secrets (`db_password`, `jwt_secret`, `tls_cert`, `tls_key`) |
| **Calidad y pruebas** | Vitest 4 (unitarias, integración y E2E con Supertest), `oxlint` (reglas de arquitectura), ESLint, GitHub Actions (CI + CD automático a AWS) |
| **Seguridad** | `bcryptjs` (costo 12), JWT HS256, `@nestjs/throttler`, `ValidationPipe` estricto, TLS/HTTPS (Let's Encrypt vía Docker Secrets), hardening EC2 (IMDSv2, SSH endurecido, `fail2ban`) |

### 1.4 Organización del equipo y metodología

El desarrollo se planificó en **5 fases** (aproximadamente 19 días de trabajo efectivo) repartidas entre dos roles complementarios:

- **Daniel Haro (Backend y dominio):** capa de dominio, casos de uso, persistencia con Prisma, autenticación, módulos de ofertas y propuestas, control de concurrencia, Swagger y datos de demo.
- **Ronald Gómez (Plataforma y frontend):** Docker Compose local, Dockerfiles multi-stage, nginx con HTTPS, stack de Docker Swarm, despliegue en AWS EC2, catálogo de cartas (backend + CLI), sistema visual y pantallas en React, y CI/CD en GitHub Actions.

Para permitir el trabajo en paralelo sin bloqueos, en la **Fase 0** se congeló el contrato de la API REST en `docs/ARCHITECTURE.md` y se definió un esquema de propiedad clara de archivos, revisiones cruzadas por Pull Request en rama `main` protegida y commits bajo convención *Conventional Commits*.

---

## 2. Objetivos

### 2.1 Objetivo general

Diseñar, implementar y desplegar en la nube una aplicación web completa para el intercambio de cartas del Digimon Card Game (**FoilHub**), aplicando principios de **Clean Architecture** en el backend y técnicas de orquestación de contenedores con **Docker Swarm** sobre **AWS EC2** para garantizar mantenibilidad, seguridad, tolerancia a fallos y actualizaciones sin interrupción del servicio.

### 2.2 Objetivos específicos

1. **Arquitectura de software limpia y verificable:**
   - Separar el backend en cuatro capas concéntricas (`domain`, `application`, `interface-adapters`, `infrastructure`) con inversión de dependencias estricta.
   - Automatizar el cumplimiento de la regla de dependencia mediante reglas de `no-restricted-imports` en `oxlint` que fallen el build/lint ante cualquier violación.
2. **Lógica de negocio consistente y segura ante concurrencia:**
   - Modelar entidades (`User`, `Card`, `TradeOffer`, `TradeProposal`), objetos de valor (`Username`, `CardCode`, `Quantity`, `PlainPassword`) y el servicio de dominio `TradeMatcher` en TypeScript puro.
   - Garantizar transacciones atómicas (`UnitOfWork`), bloqueos optimistas ante aceptaciones simultáneas (`409 CONCURRENCY_CONFLICT`) y unicidad de propuestas pendientes mediante un índice único parcial en PostgreSQL.
3. **Experiencia de usuario coherente y catálogo real:**
   - Importar un catálogo real de cartas desde la API de `digimoncard.io` (con respaldo local JSON para desarrollo y demos sin conexión externa).
   - Construir un frontend *mobile-first* en React + Tailwind CSS 4 con un sistema visual centralizado (*tema oscuro holográfico "foil"*), componentes reutilizables y estados de carga, vacío y error.
4. **Orquestación, alta disponibilidad y despliegue seguro en AWS:**
   - Desplegar un clúster Docker Swarm de 3 instancias EC2 (1 manager y 2 workers) con redes overlay aisladas (`edge` y `backend` interna), dominio público con **HTTPS/TLS** (Let's Encrypt), gestión de credenciales y certificados mediante **Docker Secrets**, *healthchecks* diferenciados (*liveness* vs *readiness*), escalado horizontal, autorreparación y *rolling updates* automatizados desde GitHub Actions (`order: start-first` y rollback automático).
5. **Calidad y validación integral:**
   - Alcanzar alta cobertura de pruebas en el dominio (≥ 90% de líneas), pruebas unitarias de casos de uso con *fakes* en memoria, pruebas de integración contra PostgreSQL y pruebas *end-to-end* (E2E) del flujo completo de intercambio y concurrencia, automatizadas mediante GitHub Actions.

---

## 3. Diagramas

### 3.1 Vista de despliegue en AWS y Docker Swarm

El sistema corre en un clúster de 3 instancias Ubuntu 24.04 LTS en AWS EC2 (1 manager con Elastic IP apuntado desde `foilhub.duckdns.org` + 2 workers). El tráfico entra cifrado por **HTTPS (`:443`)** con redirección automática desde HTTP (`:80`), y la red `backend` está configurada con `internal: true`, aislando completamente a PostgreSQL de internet.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#080b14', 'primaryColor': '#171e33', 'primaryTextColor': '#f1f5f9', 'primaryBorderColor': '#38bdf8', 'lineColor': '#94a3b8', 'clusterBkg': '#101524', 'clusterBorder': '#4d5f94', 'fontFamily': 'Inter, sans-serif'}}}%%
flowchart TD
    User["Navegador (foilhub.duckdns.org)"] -->|"HTTPS :443 (HTTP :80 -> 301)"| Ingress["Swarm Ingress (Routing Mesh)"]

    subgraph Swarm["AWS EC2 - Docker Swarm (1 manager + 2 workers)"]
        Ingress --> Nginx["nginx (x2) - red edge - TLS 1.2/1.3 + HTTP/2"]
        Nginx -->|"/api/*"| Api["api NestJS (x3) - edge + backend"]
        Api --> Db[("db PostgreSQL 17 (x1, db=true)")]

        SecTls{{"secrets: tls_cert, tls_key"}} -.-> Nginx
        SecDb{{"secret: db_password"}} -.-> Api
        SecDb -.-> Db
        SecJwt{{"secret: jwt_secret"}} -.-> Api
    end

    Api -.->|"CLI catálogo"| ExtApi[("digimoncard.io API")]

    classDef client fill:#0c4a6e,stroke:#38bdf8,color:#f1f5f9,stroke-width:2px
    classDef ingress fill:#2e1065,stroke:#a78bfa,color:#f1f5f9,stroke-width:2px
    classDef proxy fill:#500724,stroke:#f472b6,color:#fce7f3,stroke-width:2px
    classDef api fill:#172554,stroke:#38bdf8,color:#bae6fd,stroke-width:2px
    classDef db fill:#064e3b,stroke:#10b981,color:#a7f3d0,stroke-width:2px
    classDef secret fill:#451a03,stroke:#fbbf24,color:#fde68a,stroke-width:2px
    classDef ext fill:#1e1b4b,stroke:#a78bfa,color:#e9d5ff,stroke-width:2px

    class User client
    class Ingress ingress
    class Nginx proxy
    class Api api
    class Db db
    class SecTls,SecDb,SecJwt secret
    class ExtApi ext
    style Swarm fill:#101524,stroke:#4d5f94,color:#f1f5f9,stroke-width:2px
```

| Servicio | Réplicas | Redes | Puertos / Notas |
|---|---|---|---|
| `nginx` | 2 | `edge` | Publica `:80` (redirección 301) y `:443` (HTTPS TLS 1.2/1.3 + HTTP/2, SPA React + reverse proxy `/api/*`); lee `tls_cert` y `tls_key` |
| `api` | 3 | `edge`, `backend` | Sin puertos públicos; lee `db_password` y `jwt_secret`; límite 0.50 CPU / 384M |
| `db` | 1 | `backend` (`internal: true`) | Fijado al manager (`node.labels.db == true`), volumen persistente `db_data` |
| `visualizer` | 1 | — | `:8080` en el manager (solo monitoreo / demo) |

### 3.2 Capas de Clean Architecture (Regla de dependencia)

Las importaciones siempre apuntan hacia adentro. Los casos de uso y los repositorios Prisma son clases TypeScript sin decoradores de NestJS; el cableado ocurre exclusivamente en `infrastructure/` mediante `useFactory`.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#080b14', 'lineColor': '#cbd5e1', 'fontFamily': 'Inter, sans-serif'}}}%%
flowchart TD
    Infra["Capa 4: infrastructure"] --> Adapters["Capa 3: interface-adapters"]
    Adapters --> App["Capa 2: application"]
    App --> Domain["Capa 1: domain (TypeScript puro)"]

    classDef c4 fill:#500724,stroke:#f472b6,color:#fce7f3,stroke-width:2px
    classDef c3 fill:#2e1065,stroke:#a78bfa,color:#ede9fe,stroke-width:2px
    classDef c2 fill:#0c4a6e,stroke:#38bdf8,color:#bae6fd,stroke-width:2px
    classDef c1 fill:#451a03,stroke:#fbbf24,color:#fde68a,stroke-width:2.5px

    class Infra c4
    class Adapters c3
    class App c2
    class Domain c1
```

| Capa | Carpeta (`backend/src/`) | Contenido principal |
|---|---|---|
| **1 — Entidades** | `domain/` | Entidades, Value Objects, `TradeMatcher`, `DomainError` (sin dependencias externas) |
| **2 — Casos de uso** | `application/` | 17 casos de uso, puertos (interfaces), `UnitOfWork`, `ViewAssemblers` |
| **3 — Adaptadores** | `interface-adapters/` | Controllers HTTP, DTOs, Presenters, Repositorios Prisma, Guards, `DomainExceptionFilter` |
| **4 — Frameworks** | `infrastructure/` | `main.ts`, módulos Nest (`useFactory`), `PrismaService`, bcrypt, JWT, CLI, healthchecks |

### 3.3 Modelo de datos (Diagrama Entidad-Relación)

Los identificadores UUID son generados por el dominio (`IdGenerator`). Adicionalmente, una migración SQL crea el índice único parcial `trade_proposals_one_pending` sobre `(offer_id, proposer_id) WHERE status = 'PENDING'`.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#080b14', 'primaryColor': '#171e33', 'primaryTextColor': '#f1f5f9', 'primaryBorderColor': '#38bdf8', 'secondaryColor': '#202945', 'tertiaryColor': '#101524', 'lineColor': '#a78bfa', 'textColor': '#f1f5f9', 'attributeBackgroundColorOdd': '#101524', 'attributeBackgroundColorEven': '#171e33', 'fontFamily': 'Inter, sans-serif'}}}%%
erDiagram
    USERS {
        uuid id PK
        string username UK
        string contact_info
    }

    CARDS {
        uuid id PK
        string code UK
        string name
    }

    TRADE_OFFERS {
        uuid id PK
        uuid owner_id FK
        uuid offered_card_id FK
        uuid wanted_card_id FK
        enum status
    }

    TRADE_PROPOSALS {
        uuid id PK
        uuid offer_id FK
        uuid proposer_id FK
        uuid counter_offer_id FK
        enum status
    }

    USERS ||--o{ TRADE_OFFERS : "publica"
    USERS ||--o{ TRADE_PROPOSALS : "envía"
    CARDS ||--o{ TRADE_OFFERS : "ofrecida / buscada"
    TRADE_OFFERS ||--o{ TRADE_PROPOSALS : "recibe / contraoferta"
```

### 3.4 Máquinas de estados del dominio

#### Ciclo de vida de una oferta (`TradeOffer`)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#080b14', 'primaryColor': '#171e33', 'primaryTextColor': '#f1f5f9', 'primaryBorderColor': '#38bdf8', 'lineColor': '#cbd5e1', 'fontFamily': 'Inter, sans-serif'}}}%%
stateDiagram-v2
    [*] --> OPEN
    OPEN --> COMPLETED : Propuesta aceptada
    OPEN --> CANCELLED : Dueño cancela
    COMPLETED --> [*]
    CANCELLED --> [*]

    classDef open fill:#0c4a6e,stroke:#38bdf8,color:#bae6fd,stroke-width:2px
    classDef done fill:#064e3b,stroke:#10b981,color:#a7f3d0,stroke-width:2px
    classDef cancelled fill:#1e293b,stroke:#64748b,color:#cbd5e1,stroke-width:2px

    class OPEN open
    class COMPLETED done
    class CANCELLED cancelled
```

#### Ciclo de vida de una propuesta (`TradeProposal`)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#080b14', 'primaryColor': '#171e33', 'primaryTextColor': '#f1f5f9', 'primaryBorderColor': '#fbbf24', 'lineColor': '#cbd5e1', 'fontFamily': 'Inter, sans-serif'}}}%%
stateDiagram-v2
    [*] --> PENDING
    PENDING --> ACCEPTED : Dueño acepta
    PENDING --> REJECTED : Rechazada o oferta cerrada
    PENDING --> CANCELLED : Proponente retira
    ACCEPTED --> [*]
    REJECTED --> [*]
    CANCELLED --> [*]

    classDef pending fill:#451a03,stroke:#f59e0b,color:#fde68a,stroke-width:2px
    classDef accepted fill:#064e3b,stroke:#10b981,color:#a7f3d0,stroke-width:2px
    classDef rejected fill:#450a0a,stroke:#ef4444,color:#fecaca,stroke-width:2px
    classDef cancelled fill:#1e293b,stroke:#64748b,color:#cbd5e1,stroke-width:2px

    class PENDING pending
    class ACCEPTED accepted
    class REJECTED rejected
    class CANCELLED cancelled
```

### 3.5 Secuencia del flujo principal de intercambio

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#080b14', 'actorBkg': '#171e33', 'actorBorder': '#38bdf8', 'actorTextColor': '#f1f5f9', 'actorLineColor': '#4d5f94', 'signalColor': '#a78bfa', 'signalTextColor': '#f1f5f9', 'noteBkgColor': '#451a03', 'noteBorderColor': '#fbbf24', 'noteTextColor': '#fde68a', 'fontFamily': 'Inter, sans-serif'}}}%%
sequenceDiagram
    actor Ana
    actor Beto
    participant API as API FoilHub
    participant DB as PostgreSQL

    Ana->>API: POST /api/offers (Oferta A)
    API->>DB: Guarda Oferta A (OPEN)

    Beto->>API: POST /api/offers (Oferta B inversa)
    API->>DB: Guarda Oferta B (OPEN)

    Beto->>API: POST /api/offers/A/proposals (counterOfferId: B)
    Note over API: TradeMatcher valida match exacto
    API->>DB: Guarda Propuesta (PENDING)
    API-->>Beto: 201 ProposalDto (contacts: null)

    Ana->>API: POST /api/proposals/{id}/accept
    API->>DB: Transacción UnitOfWork (Oferta A y B -> COMPLETED)
    API->>DB: Propuesta -> ACCEPTED (auto-rechaza demás PENDING)
    DB-->>API: Commit
    API-->>Ana: 200 ProposalDto (revela contacts)
```

### 3.6 Flujo de Integración y Entrega Continua (CI/CD)

Cada Pull Request hacia `main` dispara validaciones automáticas en GitHub Actions (`ci.yml`), mientras que el etiquetado semántico (`v*`) dispara `release.yml` con dos jobs encadenados: `docker` (construye y publica las imágenes multi-stage en Docker Hub) y `deploy` (se conecta por SSH al manager de AWS y ejecuta `deploy.sh` automáticamente para realizar el *rolling update* sin caída).

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#080b14', 'lineColor': '#cbd5e1', 'fontFamily': 'Inter, sans-serif'}}}%%
flowchart TD
    subgraph CI["Integración continua (PR a main)"]
        PR["Pull Request"] --> WF1["ci.yml (GitHub Actions)"]
        WF1 --> BE["Backend: oxlint + build + Vitest/E2E"]
        WF1 --> FE["Frontend: eslint + check:styles + build"]
    end

    subgraph CD["Entrega continua (Tag v*)"]
        Tag["Git Tag v1.1.0"] --> WF2["release.yml: job docker"]
        WF2 --> Hub["Docker Hub (api + nginx)"]
        Hub --> Deploy["release.yml: job deploy (SSH -> AWS Swarm)"]
    end

    classDef trigger fill:#2e1065,stroke:#a78bfa,color:#ede9fe,stroke-width:2px
    classDef action fill:#0c4a6e,stroke:#38bdf8,color:#bae6fd,stroke-width:2px
    classDef check fill:#064e3b,stroke:#10b981,color:#a7f3d0,stroke-width:2px
    classDef registry fill:#500724,stroke:#f472b6,color:#fce7f3,stroke-width:2px
    classDef deploy fill:#451a03,stroke:#fbbf24,color:#fde68a,stroke-width:2px

    class PR,Tag trigger
    class WF1,WF2 action
    class BE,FE check
    class Hub registry
    class Deploy deploy
    style CI fill:#101524,stroke:#38bdf8,color:#bae6fd,stroke-width:2px
    style CD fill:#101524,stroke:#fbbf24,color:#fde68a,stroke-width:2px
```

---

## 4. Impresiones

Durante el diseño, construcción y despliegue de FoilHub surgieron hallazgos técnicos y lecciones prácticas relevantes que enriquecieron el aprendizaje del equipo:

1. **Clean Architecture en NestJS requiere disciplina explícita:**
   NestJS promueve el uso intensivo de decoradores (`@Injectable()`, `@Inject()`) que acoplan las clases de negocio al framework. Mantener `domain/` y `application/` en TypeScript puro —cableando las dependencias en `infrastructure/modules/` con `useFactory`— resultó inicialmente más verboso, pero demostró su valor de inmediato: las **217 pruebas unitarias** (16 archivos de test) se ejecutan en menos de **2 segundos** sin levantar NestJS ni PostgreSQL. Además, configurar `no-restricted-imports` en `oxlint` evitó regresiones accidentales entre capas.

2. **Separar *liveness* de *readiness* en contenedores es crítico:**
   En una primera aproximación es tentador apuntar el `healthcheck` de Docker al endpoint `/api/health` que verifica PostgreSQL. Sin embargo, si la base de datos se reinicia brevemente, Swarm marcaría las 3 réplicas de la API como no sanas y las destruiría simultáneamente. Separar `/api/health/live` (para el *healthcheck* de Docker) de `/api/health` (para monitoreo y verificación de estado de BD) hizo el sistema mucho más resiliente.

3. **Detalles reales de despliegue en Docker Swarm:**
   - **Arranque inicial y `restart_policy`:** en el primer despliegue sobre un volumen vacío, PostgreSQL tarda unos segundos en inicializar mientras las réplicas de la API intentan ejecutar `prisma migrate deploy`. Quitar `max_attempts` de `restart_policy` en `docker-stack.yml` evitó que el servicio `api` quedara bloqueado en `0/3` durante el arranque en frío.
   - **Comandos administrativos con `docker exec` y secrets:** `entrypoint.sh` armaba `DATABASE_URL` leyendo `/run/secrets/db_password`, pero al ejecutar scripts CLI vía `docker exec` (como `import-cards` o `seed:demo:prod`) ese entorno no existía en la nueva shell. Unificar la construcción de `DATABASE_URL` dentro de la propia aplicación (`resolveDatabaseUrl`) resolvió el problema de raíz.
   - **Resolución DNS dinámica en nginx:** declarar `resolver 127.0.0.11 valid=10s` y usar una variable en `proxy_pass` impidió que nginx fallara al arrancar antes de que el servicio `api` estuviera registrado en el DNS interno de Swarm.

4. **Concurrencia real en operaciones de negocio:**
   Evitar que dos usuarios acepten o cierren la misma oferta en paralelo no basta con un `if (offer.status === 'OPEN')` en memoria. Combinar un `UPDATE ... WHERE status = 'OPEN'` condicional en PostgreSQL (que lanza `ConcurrencyConflictError` → `409` si afecta 0 filas) dentro de un `PrismaUnitOfWork` transaccional, junto con el índice único parcial para propuestas pendientes, permitió validar con pruebas E2E concurrentes que exactamente una petición gana y la otra recibe `409`.

5. **Trabajo en paralelo respaldado por contrato y sistema visual:**
   Congelar el contrato REST en `docs/ARCHITECTURE.md` y crear el sistema visual (`theme.css`, catálogo `/_ui` y el script `npm run check:styles` que prohíbe colores hardcodeados) permitió que el desarrollo del frontend avanzara en paralelo al backend sin discrepancias visuales ni de tipado.

6. **Seguridad desde la infraestructura y cifrado en tránsito:**
   Endurecer las instancias EC2 desde el *User Data* (IMDSv2 obligatorio, SSH sin root ni contraseña, `fail2ban`, cifrado EBS y rotación de logs de Docker), proteger credenciales y certificados TLS de Let's Encrypt mediante **Docker Secrets** (`db_password`, `jwt_secret`, `tls_cert`, `tls_key`) y habilitar HTTPS con redirección `80 → 443` bajo `https://foilhub.duckdns.org` demostró buenas prácticas aplicables directamente a entornos profesionales.

---

## 5. Conclusiones

1. **Cumplimiento de objetivos:** FoilHub logra integrar en un único sistema coherente la arquitectura limpia de software, un modelo de dominio bien encapsulado, una interfaz web responsiva y una infraestructura segura en la nube orquestada con Docker Swarm sobre AWS EC2, accesible vía HTTPS en `https://foilhub.duckdns.org`.
2. **Calidad verificable:** La separación en capas y el uso de *fakes* en memoria permitieron construir una suite rápida y confiable (217 pruebas unitarias en verde en ~1.9 s, más pruebas de integración con PostgreSQL y pruebas E2E de flujo completo y concurrencia), validada automáticamente en cada Pull Request mediante GitHub Actions.
3. **Resiliencia operativa comprobada:** El despliegue en Swarm con 3 nodos demostró en la práctica balanceo de carga entre réplicas, escalado horizontal bajo demanda, autorreparación ante caída de contenedores, drenado de nodos sin pérdida de servicio y *rolling updates* automatizados desde GitHub Actions con `start-first` y rollback automático.
4. **Limitaciones reconocidas y trabajo futuro para producción real:**
   Dado el alcance académico del proyecto, se documentan las siguientes mejoras necesarias antes de operar en producción a mayor escala:
   - **Renovación automática de TLS y dominio propio:** automatizar la renovación periódica de los certificados Let's Encrypt (cada 90 días, p. ej. con Traefik/Caddy o rotación automatizada de Docker Secrets) y migrar del subdominio gratuito (`foilhub.duckdns.org`) a un dominio propio con restricción de SSH mediante AWS SSM en lugar de acceso directo en el Security Group.
   - **Alta disponibilidad del plano de control y datos:** pasar de 1 manager a **3 managers** en Swarm (tolerancia a caída de 1 manager vía quórum Raft) y migrar PostgreSQL de un contenedor fijado por etiqueta a un servicio administrado (**Amazon RDS** con Multi-AZ y backups automatizados).
   - **Seguridad del cliente:** migrar el almacenamiento del JWT de `localStorage` a cookies `HttpOnly` + `Secure` + `SameSite` para mitigar riesgos de XSS, y utilizar un almacén compartido (como Redis) para el *rate limiting* distribuido.
   - **Funcionalidades de negocio:** soportar coincidencias parciales de cantidades en `TradeMatcher`, notificaciones en tiempo real y observabilidad centralizada (Prometheus/Grafana o CloudWatch).
