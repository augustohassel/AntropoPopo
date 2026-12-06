# 0004: Autenticación Dual con Google (Profesional/Paciente), Sincronización Local-First y Proyecciones `patientReports`

- **Fecha**: 2026-12-06
- **Estado**: Aceptada
- **Issues Asociados**: [#37](https://github.com/augustohassel/AntropoPopo/issues/37) (Padre: [#36](https://github.com/augustohassel/AntropoPopo/issues/36))

## Contexto y Problema
Con la infraestructura serverless de GCP declarada en `infra/` ([ADR-0003](./0003-infraestructura-terraform-gcp.md)), **AntropoPopo** necesita incorporar:
1. Sincronización cloud entre dispositivos para el nutricionista sin degradar la operación 100% offline en consultorio ni romper entornos sin credenciales de Firebase (replicando el patrón de `augustohassel/Split` — `ADR-0007`).
2. Acceso autenticado de solo lectura para que cada paciente consulte su historial y evolución siempre actualizados usando su cuenta de Google, sin exponer tomas crudas ISAK (`takes`), PINs ni datos de otros pacientes, y sin depender del reenvío manual de enlaces en cada consulta.

## Alternativas Evaluadas
1. **Alternativa A: Colección pública `/shares/{shareId}` cifrada con AES-GCM + PIN y login exclusivo para el profesional**:
   - *Ventajas*: Mantiene el flujo de desbloqueo por PIN sin requerir cuenta de Google del paciente.
   - *Desventajas*: El paciente debe conservar el enlace y PIN enviados por WhatsApp, requiere reenviar o mantener vínculos manuales y no ofrece un portal unificado cuando el paciente es evaluado por uno o más profesionales.
2. **Alternativa B: Detección automática implícita de rol al iniciar sesión con Google**:
   - *Ventajas*: Un único botón de ingreso sin selector de rol.
   - *Desventajas*: Genera ambigüedad cuando una cuenta nueva inicia sesión por primera vez sin datos en Firestore o cuando un mismo correo de Google actúa a la vez como profesional y como paciente de otro colega.
3. **Alternativa C: Selector explícito de rol (`Profesional` / `Paciente`) + Repositorios Local-First (`/users/{uid}/...`) + Proyecciones sanitizadas `/patientReports/{nutritionistUid}_{patientId}` + Fallback legado `#import=`**:
   - *Ventajas*:
     - Degrada silenciosamente a modo Profesional Local-First (Dexie) si faltan variables `VITE_FIREBASE_*` o no hay conexión.
     - Almacena el espacio privado del profesional en `/users/{uid}/{profile,patients,measurements}` con migración aditiva e idempotente (`cloud-migration.service.ts`) y lotes seguros (`<= 450` ops).
     - El profesional carga o edita opcionalmente el `email` en la ficha del paciente; cada alta/edición/eliminación de paciente o mediciones sincroniza automáticamente (o revoca) la proyección sanitizada `/patientReports/{nutritionistUid}_{patientId}` (sin `takes` ni `pin`).
     - El paciente elige **Soy Paciente** con Google y consulta `where('patientEmail', '==', email.lower())` sin escribir ni mezclar datos con `IndexedDB`.
     - Conserva 100% operativos los enlaces legados `#import=<base64>` + PIN como respaldo offline o para pacientes sin email.
   - *Desventajas*: Requiere mantener la proyección `/patientReports` sincronizada ante mutaciones del profesional (resuelto centralizando toda escritura en `src/db/index.ts`).

## Decisión Adoptada
Se adopta la **Alternativa C**:
- **Cliente Firebase perezoso (`src/infrastructure/firebase/firebase-client.ts`)**: importa dinámicamente `firebase/app`, `firebase/auth` y `firebase/firestore`, habilita `persistentLocalCache` (con fallback a `memoryLocalCache`) y opera en `local-only` sin errores cuando las 4 `VITE_FIREBASE_*` no están presentes.
- **Contexto Dual (`src/context/AuthContext.tsx`)**: gestiona `user`, `role: 'professional' | 'patient'` (persistido en `localStorage`), `syncStatus`, `signInWithGoogle(targetRole)`, `switchRole` y `signOutUser`. En rol `patient` nunca escribe en `IndexedDB` ni activa los repositorios privados del profesional.
- **Sincronización y Borrado en Cascada (`src/db/index.ts` y `src/db/repositories/*`)**: toda operación CRUD de pacientes, mediciones y perfil pasa por la fachada local-first, sincronizando `/users/{uid}/...` y `/patientReports/{nutritionistUid}_{patientId}`. Eliminar un paciente o quitar su `email` borra la proyección inmediatamente revocando el acceso.
- **Portal del Paciente (`src/features/patient/PatientPortalView.tsx`)**: reutiliza `PatientDashboard` en solo lectura con soporte multi-profesional y estado vacío guiado cuando el correo todavía no fue vinculado.

## Consecuencias y Trade-offs
- **Privacidad y aislamiento por rol**: Un mismo correo puede alternar entre `Profesional` y `Paciente` desde el `Header` sin contaminar `IndexedDB` ni exponer tomas crudas (`takes`) ni `pin` en `/patientReports`.
- **Retrocompatibilidad garantizada**: Los enlaces `#import=` + PIN continúan funcionando intactos y el modo sin sesión mantiene la experiencia clínica 100% offline.
- **Costo $0.00 USD/mes**: Las proyecciones desnormalizadas por paciente reducen las lecturas de Firestore a un único documento por ficha al abrir el portal, optimizando holgadamente las cuotas del Free Tier.
