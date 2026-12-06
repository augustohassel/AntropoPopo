# 0003: Infraestructura Serverless en GCP con Terraform In-Repo y Workload Identity OIDC

- **Fecha**: 2026-12-05
- **Estado**: Aceptada
- **Issue Asociado**: [#37](https://github.com/augustohassel/AntropoPopo/issues/37) (Padre: [#36](https://github.com/augustohassel/AntropoPopo/issues/36))

## Contexto y Problema
A partir de la épica #36, **AntropoPopo** evoluciona desde un almacenamiento estrictamente local (`Dexie.js` / `IndexedDB`) hacia una arquitectura **Local-First con sincronización cloud opcional** y **autenticación con Google tanto para el profesional como para el paciente** a costo **$0.00 USD/mes**, replicando el estándar probado en `augustohassel/Split` (`ADR-0006`).

Configurar manualmente Cloud Firestore, Identity Platform / Firebase Auth, los dominios OAuth autorizados (`antropo.hasselpunk.com`, `localhost`) y las reglas de seguridad multi-usuario desde la consola web introduce deriva de configuración (*configuration drift*), falta de trazabilidad en Pull Requests y riesgo de errores de permisos al habilitar APIs. Asimismo, automatizar despliegues desde GitHub Actions usando claves JSON estáticas de cuentas de servicio expondría credenciales de larga duración innecesarias.

## Alternativas Evaluadas

1. **Configuración manual en Firebase / Google Cloud Console (`ClickOps`)**:
   - *Ventajas*: Arranque inicial rápido sin escribir manifiestos.
   - *Desventajas*: Sin control de versiones ni auditoría de cambios en `firestore.rules` ni en `authorized_domains`; no es reproducible ni trazable.

2. **Repositorio separado de infraestructura (`AntropoPopo-infra`)**:
   - *Ventajas*: Desacoplamiento físico del código frontend.
   - *Desventajas*: Desincroniza las colecciones consumidas por los repositorios TypeScript en `src/` (`/users/{uid}/...` y `/patientReports/{reportId}`) respecto de las reglas de seguridad declaradas en `firestore.rules`.

3. **Terraform *In-Repo* (`infra/`) + Backend Remoto en GCS + Workload Identity Federation (OIDC) en GitHub Actions**:
   - *Ventajas*: Declaración integral, auditable e idempotente de las APIs de GCP (`google_project_service` con `depends_on` explícitos), inicialización de `google_firebase_project`, base Cloud Firestore en modo `FIRESTORE_NATIVE` en `nam5` (Free Tier perpetuo), `google_identity_platform_config` con dominios autorizados (`antropo.hasselpunk.com`, `hasselpunk.com`, `augustohassel.github.io`, `localhost`, `127.0.0.1` y `.firebaseapp.com`/`.web.app`) y despliegue declarativo de `infra/firestore.rules`. La federación OIDC elimina por completo las claves JSON estáticas en GitHub Secrets.
   - *Desventajas*: Requiere un único bootstrap inicial desde el Dev Container (`gcloud` + `terraform apply`) para crear el proyecto `antropopopo-app`, el bucket de estado `gs://antropopopo-app-tfstate` y el Workload Identity Pool antes de delegar los despliegues posteriores a GitHub Actions.

## Decisión Adoptada
Se adopta la **Alternativa 3 (Terraform *In-Repo* en `infra/` con Backend en GCS y Workload Identity Federation OIDC)**:

- **Entorno Dev Container (`.devcontainer/`)**: Se preinstalan `google-cloud-cli` (`gcloud`) y `terraform 1.17.2` en `Dockerfile`; se agregan las extensiones `hashicorp.terraform` y `hashicorp.hcl` y el reenvío de `GITHUB_PERSONAL_ACCESS_TOKEN` mediante `remoteEnv` en `devcontainer.json`.
- **Estructura en `infra/`**: Manifiestos modulares (`versions.tf`, `providers.tf`, `variables.tf`, `main.tf`, `outputs.tf`, `firestore.rules`, `terraform.tfvars.example` y `README.md`) con providers `hashicorp/google` y `hashicorp/google-beta` (`~> 8.10`), activando `user_project_override = true` y `billing_project = var.project_id` para operar con Application Default Credentials (ADC).
- **Estado Remoto en GCS**: El estado de Terraform se almacena en el bucket `gs://antropopopo-app-tfstate` (`us-central1`, dentro del Free Tier de 5 GB de Cloud Storage) con versionado habilitado.
- **Prevención de condiciones de carrera (`403 API disabled`)**: Todos los recursos dependientes declaran `depends_on` explícitos hacia `google_project_service.apis[...]` con `disable_on_destroy = false`.
- **Reglas de seguridad (`infra/firestore.rules`)**:
  - Denegación global por defecto (`allow read, write: if false;`).
  - `/users/{userId}/{document=**}`: acceso exclusivo del profesional propietario (`request.auth != null && request.auth.uid == userId`).
  - `/patientReports/{reportId}`: ID determinístico `{nutritionistUid}_{patientId}`. Lectura permitida al profesional dueño o al paciente autenticado cuyo `request.auth.token.email_verified == true` y `request.auth.token.email.lower() == resource.data.patientEmail`. Escritura y borrado (incluyendo limpieza idempotente cuando `resource == null`) exclusivos del profesional dueño, exigiendo email normalizado en minúsculas.
- **CI/CD seguro (`.github/workflows/terraform-validate.yml`)**:
  - Job `validate` sin credenciales (`terraform fmt -check`, `terraform init -backend=false`, `terraform validate`) siempre activo en PRs y ramas.
  - Jobs `plan` y `apply` (en `master`) activados automáticamente al configurar la variable de repositorio `GCP_WORKLOAD_IDENTITY_PROVIDER`, autenticados vía `google-github-actions/auth@v2` con OIDC restringido por `assertion.repository == 'augustohassel/AntropoPopo'`.

## Consecuencias y Trade-offs
- El costo operativo mensual en GCP se mantiene en **$0.00 USD/mes** aprovechando las cuotas perpetuas de Cloud Firestore (`nam5`/`us-central1`, 1 GiB y 50.000 lecturas/día), Identity Platform (hasta 50.000 MAU) y Cloud Storage, conservando GitHub Pages para el hosting estático en `https://antropo.hasselpunk.com/`.
- [`.gitignore`](../../.gitignore) bloquea de forma estricta `.tfstate*`, `.terraform/`, `*.tfvars` (salvo `infra/terraform.tfvars.example`), `.env`, `.env.local` y credenciales JSON.
- Se incluye [`docs/guia-verificacion-gcp.md`](../guia-verificacion-gcp.md) como guía operativa paso a paso con enlaces directos al proyecto `antropopopo-app`.
