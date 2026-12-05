# Guía APB de Verificación y Monitoreo en Google Cloud Platform (`antropopopo-app`)

Este documento explica paso a paso —con enlaces directos— **dónde entrar y qué mirar** en la consola de **Google Cloud (GCP)** y en la **Consola de Firebase** para comprobar que todos los servicios de **AntropoPopo** estén activos, seguros y operando dentro del **Free Tier ($0.00 USD/mes)**.

> 💡 **Dato clave**: El ID del proyecto es **`antropopopo-app`**. Todos los enlaces de abajo ya incluyen ese ID para abrirlos con un solo clic.

---

## Mapa Rápido de Accesos Directos

| Qué querés revisar | Enlace directo |
| :--- | :--- |
| **1. Ver colecciones `users` y `patientReports` en la nube** | [Abrir Firestore Data (Firebase Console)](https://console.firebase.google.com/project/antropopopo-app/firestore/databases/-default-/data) |
| **2. Ver las Reglas de Seguridad (`firestore.rules`) activas** | [Abrir Firestore Rules (Firebase Console)](https://console.firebase.google.com/project/antropopopo-app/firestore/databases/-default-/rules) |
| **3. Ver usuarios registrados (profesionales y pacientes)** | [Abrir Authentication Users (Firebase Console)](https://console.firebase.google.com/project/antropopopo-app/authentication/users) |
| **4. Habilitar Google Login y ver Dominios Autorizados** | [Abrir Sign-in Method / Settings (Firebase Console)](https://console.firebase.google.com/project/antropopopo-app/authentication/providers) |
| **5. Obtener las 4 variables `VITE_FIREBASE_*` para GitHub** | [Abrir Configuración del Proyecto (Firebase Console)](https://console.firebase.google.com/project/antropopopo-app/settings/general) |
| **6. Ver cuotas de uso diario (Free Tier $0/mes)** | [Abrir Firestore Usage & Quotas (Firebase Console)](https://console.firebase.google.com/project/antropopopo-app/firestore/databases/-default-/usage) |
| **7. Ver las APIs habilitadas por Terraform en GCP** | [Abrir APIs & Services Dashboard (GCP Console)](https://console.cloud.google.com/apis/dashboard?project=antropopopo-app) |
| **8. Ver el estado remoto de Terraform (`tfstate`) en GCS** | [Abrir Bucket `antropopopo-app-tfstate` (GCP Console)](https://console.cloud.google.com/storage/browser/antropopopo-app-tfstate?project=antropopopo-app) |
| **9. Ver el Pool OIDC y Service Account de GitHub Actions** | [Abrir Workload Identity Pools (GCP Console)](https://console.cloud.google.com/iam-admin/workload-identity-pools?project=antropopopo-app) |

---

## Paso a Paso Detallado: ¿Qué debería verse en cada pantalla?

### 1. Base de Datos Cloud Firestore
- **Dirección**: https://console.firebase.google.com/project/antropopopo-app/firestore/databases/-default-/data
- **Qué tenés que ver**:
  1. Una base de datos llamada **`(default)`** en modo **Native** ubicada en la región **`nam5` (us-central)**.
  2. Cuando se integre el frontend (Issues `#38`–`#40`):
     - **`users/{uid}/...`**: perfil profesional, pacientes y mediciones privadas de cada profesional autenticado.
     - **`patientReports/{nutritionistUid}_{patientId}`**: proyecciones sanitizadas de solo lectura (sin tomas crudas `takes` ni `pin`) vinculadas al `patientEmail` normalizado para que el paciente las consulte al loguearse con Google.

---

### 2. Reglas de Seguridad de Firestore (`firestore.rules`)
- **Dirección**: https://console.firebase.google.com/project/antropopopo-app/firestore/databases/-default-/rules
- **Qué tenés que ver**:
  - Las reglas publicadas automáticamente por Terraform:
    - `/users/{userId}/{document=**}` restringido exclusivamente a `request.auth.uid == userId`.
    - `/patientReports/{reportId}` con lectura para el profesional dueño o para el paciente con `email_verified == true` y `email.lower() == resource.data.patientEmail`; escritura/borrado exclusivos del profesional dueño.
    - `allow read, write: if false;` en el resto de rutas.

---

### 3. Autenticación con Google y Dominios Autorizados
- **Proveedores**: https://console.firebase.google.com/project/antropopopo-app/authentication/providers
- **Dominios Autorizados**: https://console.firebase.google.com/project/antropopopo-app/authentication/settings

#### Cómo habilitar el proveedor de Google
1. Entrá a **Authentication → Sign-in method**.
2. Si **Google** no figura como `Habilitado`:
   - Hacé clic en **Agregar proveedor nuevo** → elegí **Google**.
   - Activá el interruptor **Habilitar (Enable)**.
   - Seleccioná tu correo en **Correo electrónico de asistencia del proyecto** y hacé clic en **Guardar**.

#### Verificación de Dominios Autorizados
En **Settings → Dominios autorizados** deberían figurar los dominios gestionados por Terraform:
- `localhost`
- `127.0.0.1`
- `augustohassel.github.io`
- `antropo.hasselpunk.com`
- `hasselpunk.com`
- `antropopopo-app.firebaseapp.com`
- `antropopopo-app.web.app`

---

### 4. Obtener las 4 Variables `VITE_FIREBASE_*` y Configurar GitHub Actions
1. Entrá a [Configuración del Proyecto en Firebase](https://console.firebase.google.com/project/antropopopo-app/settings/general) → sección **Tus apps (Your apps)**.
2. Si no existe aún una app web, hacé clic en **`</>` (Web)**, ponele de apodo `AntropoPopo PWA` (sin tildar Firebase Hosting) y hacé clic en **Registrar app**.
3. Copiá los 4 valores públicos de `firebaseConfig`:
   - `apiKey` → **`VITE_FIREBASE_API_KEY`**
   - `authDomain` → **`VITE_FIREBASE_AUTH_DOMAIN`** (`antropopopo-app.firebaseapp.com`)
   - `projectId` → **`VITE_FIREBASE_PROJECT_ID`** (`antropopopo-app`)
   - `appId` → **`VITE_FIREBASE_APP_ID`**
4. Configurá las variables públicas del repositorio en GitHub (`https://github.com/augustohassel/AntropoPopo/settings/variables/actions`):
   - `GCP_PROJECT_ID`: `antropopopo-app`
   - `GCP_WORKLOAD_IDENTITY_PROVIDER`: salida de `terraform output -raw workload_identity_provider`
   - `GCP_SERVICE_ACCOUNT`: `github-actions-tf@antropopopo-app.iam.gserviceaccount.com`
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
