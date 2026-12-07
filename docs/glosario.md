# Glosario de Dominio - AntropoPopo

Este documento registra la jerga funcional, entidades de negocio y conceptos antropométricos utilizados en **AntropoPopo**. Debe actualizarse en tiempo real cada vez que se introduzca, aclare o redefina un término del dominio.

---

### Protocolo ISAK Nivel 1 (Perfil Restringido)
- **Definición**: Conjunto estandarizado de 17 variables antropométricas definido por la *International Society for the Advancement of Kinanthropometry* (ISAK), compuesto por 2 medidas básicas (peso y talla), 2 diámetros óseos (humeral y femoral), 5 perímetros (brazo relajado, brazo flexionado en tensión, cintura mínima, cadera máxima y pantorrilla máxima) y 8 pliegues cutáneos (tríceps, subescapular, bíceps, cresta ilíaca, supraespinal, abdominal, muslo medial y pantorrilla).
- **Alcance / Propósito**: Constituye el catálogo completo de variables que el nutricionista releva en una consulta dentro de la aplicación y a partir del cual se calculan todos los indicadores de composición corporal y somatotipo.
- **Lo que NO es**: No incluye las variables adicionales del Perfil Completo (ISAK Nivel 2).

### Toma (Take), Pasada (Serie ISAK) y Valor Final (Final)
- **Definición**: Una **Toma** es cada medición individual registrada por el profesional para un sitio anatómico durante la sesión. Una **Pasada (o Serie ISAK)** es el recorrido secuencial completo por el listado de variables antropométricas registrando una única toma por sitio antes de volver a comenzar. El **Valor Final** es el valor consolidado de cada variable que se utiliza en las fórmulas antropométricas.
- **Alcance / Propósito**: Siguiendo la metodología real de trabajo ISAK en consultorio (para evitar sesgos de memoria del evaluador y compresión inmediata del tejido adiposo), la carga se organiza en hasta 3 pasadas secuenciales:
  1. **1ra Pasada (Toma 1)**: Recorrido de todas las variables registrando la primera medición (con opción de finalizar con 1 sola pasada en consultas rápidas).
  2. **2da Pasada (Toma 2)**: Segundo recorrido sobre las variables para registrar la segunda medición y evaluar el error técnico relativo ($\Delta$).
  3. **3ra Pasada (Toma 3 de desempate)**: Recorrido filtrado exclusivamente sobre aquellas variables cuya diferencia entre Toma 1 y Toma 2 superó la tolerancia ISAK ($> 5\%$ en pliegues cutáneos o $> 1\%$ en datos básicos, diámetros y perímetros).
  El Valor Final se resuelve como el **valor único** si hay 1 toma, el **promedio** cuando hay 2 tomas o la **mediana** cuando hay 3 tomas.
- **Lo que NO es**: Las tomas crudas pertenecen exclusivamente al registro de auditoría del nutricionista y no se transmiten en el enlace compartido al paciente (quien sólo recibe los valores finales).

### Somatotipo de Heath-Carter y Somatocarta
- **Definición**: Sistema de cuantificación de la forma y composición corporal actual del individuo expresado en tres componentes numéricos: **Endomorfia** (adiposidad relativa), **Mesomorfia** (desarrollo músculo-esquelético relativo) y **Ectomorfia** (linealidad relativa basada en el cociente talla/peso o HWR). La **Somatocarta** es su representación gráfica bidimensional sobre un triángulo de Reuleaux con coordenadas $(X, Y)$.
- **Alcance / Propósito**: Permite clasificar el biotipo del paciente y visualizar su trayectoria evolutiva entre consultas dentro de la gráfica interactiva.
- **Lo que NO es**: No es una estimación directa de masa grasa o muscular en kilogramos, sino una calificación morfológica relativa a la estatura.

### Métodos de Estimación de Grasa Corporal (Durnin & Womersley vs. Withers)
- **Definición**: Modelos de regresión que estiman la densidad corporal ($D$) a partir de sumatorias de pliegues cutáneos, la cual luego se convierte en porcentaje de grasa corporal mediante la ecuación de **Siri (1961)**.
  - **Durnin & Womersley (1974)**: Utiliza el logaritmo de la suma de 4 pliegues (tríceps, bíceps, subescapular y cresta ilíaca) con coeficientes según sexo y rango etario.
  - **Withers et al. (1987)**: Específico para población atlética; utiliza 7 pliegues en hombres y 6 pliegues en mujeres.
- **Alcance / Propósito**: El nutricionista puede comparar ambos métodos en el detalle de la medición y definir cuál es el método principal (`primaryFatMethod`) que visualizará el paciente en su panel.
- **Lo que NO es**: No son métodos de fraccionamiento anatómico de 5 componentes (Drinkwater-Ross / Kerr), sino modelos bicompartimentales (masa grasa y masa libre de grasa).

### Área Muscular de Brazo (AMB)
- **Definición**: Estimación transversal del área muscular del brazo (en $\text{cm}^2$) calculada según la ecuación de Heymsfield a partir del perímetro de brazo relajado y el pliegue tricipital.
- **Alcance / Propósito**: Indicador regional de seguimiento de masa muscular apendicular entre mediciones.
- **Lo que NO es**: No descuenta el área ósea humeral (corresponde al área muscular total sin corrección ósea de género).

### Índice de Masa Corporal (IMC)
- **Definición**: Relación entre el peso corporal y el cuadrado de la estatura ($\text{kg/m}^2$).
- **Alcance / Propósito**: Referencia general de tamaño corporal respecto a la altura dentro del resumen de consulta.
- **Lo que NO es**: No distingue cuánto del peso corresponde a masa grasa y cuánto a masa muscular u ósea, por lo que se interpreta junto al resto de la evaluación antropométrica.

### Índice de Masa Grasa (FMI — *Fat Mass Index*)
- **Definición**: Cantidad de masa grasa estimada ajustada por el cuadrado de la estatura ($\text{kg/m}^2$).
- **Alcance / Propósito**: Permite comparar el componente graso relativizado a la altura del paciente en el desglose de fraccionamiento bicompartimental.
- **Lo que NO es**: No equivale al porcentaje de grasa corporal; a diferencia del porcentaje, no se ve alterado si cambia la masa muscular manteniéndose constante la masa grasa.

### Índice de Masa Libre de Grasa (FFMI — *Fat-Free Mass Index*)
- **Definición**: Cantidad de masa libre de grasa (músculo, hueso, órganos y agua corporal) ajustada por el cuadrado de la estatura ($\text{kg/m}^2$).
- **Alcance / Propósito**: Permite evaluar y seguir el desarrollo del tejido magro en proporción a la altura del paciente a lo largo de las consultas.
- **Lo que NO es**: No representa únicamente masa muscular esquelética aislada, ya que engloba todo el peso corporal no graso.

### Suma 6 Pliegues
- **Definición**: Sumatoria directa (en $\text{mm}$) de los seis pliegues cutáneos de referencia del protocolo ISAK Nivel 1: tríceps, subescapular, supraespinal, abdominal, muslo medial y pantorrilla.
- **Alcance / Propósito**: Indicador directo y altamente sensible de la evolución de la adiposidad subcutánea entre consultas, sin depender de supuestos de ecuaciones predictivas de porcentaje graso.
- **Lo que NO es**: No es un porcentaje de grasa corporal ni incluye los pliegues de bíceps y cresta ilíaca (estos últimos se emplean en otras ecuaciones como Durnin & Womersley o Withers masculino).

### Suma 8 Pliegues
- **Definición**: Sumatoria directa (en $\text{mm}$) de la totalidad de los ocho pliegues cutáneos medidos en el protocolo ISAK Nivel 1 (Perfil Restringido): los seis sitios de Suma 6 más bíceps y cresta ilíaca.
- **Alcance / Propósito**: Ofrece una lectura global y completa de la adiposidad subcutánea medida en la sesión, complementando a la Suma 6 al incorporar sitios del brazo anterior y la región ilíaca.
- **Lo que NO es**: No reemplaza la Suma 6 para comparaciones con referencias históricas que utilizan seis sitios ni equivale a un porcentaje graso corporal.

### Distribución de Pliegues (Tronco vs. Extremidades)
- **Definición**: Desglose de la sumatoria total de pliegues cutáneos en dos regiones anatómicas: **Tronco** (subescapular, cresta ilíaca, supraespinal y abdominal) y **Extremidades** (tríceps, bíceps, muslo medial y pantorrilla), expresado tanto en milímetros como en proporción porcentual del total.
- **Alcance / Propósito**: Permite visualizar de forma descriptiva cómo se distribuye el tejido adiposo subcutáneo entre la zona central y los miembros, y observar en qué región se concentran los cambios entre consultas.
- **Lo que NO es**: No constituye una medición de grasa visceral intraabdominal ni un diagnóstico metabólico automático.

### Perímetros Corregidos por Pliegue (Brazo y Pantorrilla)
- **Definición**: Estimación del perímetro muscular-óseo de un segmento corporal obtenida al descontar el espesor del pliegue cutáneo subcutáneo correspondiente (convertido a centímetros) al perímetro medido: **Brazo corregido** (brazo flexionado en tensión menos pliegue tricipital) y **Pantorrilla corregida** (perímetro máximo de pantorrilla menos pliegue de pantorrilla).
- **Alcance / Propósito**: Aíslan mejor el componente músculo-esquelético regional del componente graso subcutáneo; forman parte del cálculo de **Mesomorfia** en Heath-Carter y sirven para seguir cambios de desarrollo muscular en tren superior e inferior.
- **Lo que NO es**: No descuentan el componente óseo ni equivalen a un área transversal en $\text{cm}^2$ como el AMB.

### Índice Cintura/Cadera (ICC)
- **Definición**: Cociente adimensional obtenido al dividir el perímetro mínimo de cintura por el perímetro máximo de cadera.
- **Alcance / Propósito**: Describe el patrón de distribución corporal entre la zona central (tronco) y la zona periférica (cadera) para seguir cambios de proporciones entre controles.
- **Lo que NO es**: No mide directamente el porcentaje total de grasa corporal ni sustituye una evaluación clínica integral.

### Índice Cintura/Estatura (ICE — *Waist-to-Height Ratio* / WHtR)
- **Definición**: Cociente adimensional obtenido al dividir el perímetro mínimo de cintura por la talla corporal, ambos expresados en centímetros.
- **Alcance / Propósito**: Relaciona el contorno de la zona central del tronco directamente con la estatura de la persona, complementando al ICC como referencia descriptiva de proporción central a lo largo del seguimiento.
- **Lo que NO es**: No requiere el perímetro de cadera, no estima el porcentaje de grasa total y no emite por sí solo un diagnóstico clínico automático.

### Índice Ponderal (HWR — *Height-Weight Ratio*)
- **Definición**: Relación entre la talla corporal en centímetros y la raíz cúbica del peso corporal en kilogramos ($\text{talla} / \sqrt[3]{\text{peso}}$).
- **Alcance / Propósito**: Parámetro geométrico utilizado por el modelo de Heath-Carter para calcular el componente de **Ectomorfia** (linealidad relativa) del somatotipo.
- **Lo que NO es**: No es equivalente al IMC; el HWR crece cuanto mayor es la esbeltez relativa respecto al peso.

### Autenticación Dual con Google (Profesional vs. Paciente)
- **Definición**: Mecanismo de acceso mediante cuenta de Google (Identity Platform / Firebase Auth) con selección explícita de rol entre **Profesional** (nutricionista evaluador) y **Paciente** (persona evaluada). Sin sesión iniciada o sin variables de configuración cloud, la aplicación continúa operando en modo **Profesional Local-First** sobre `IndexedDB`.
- **Alcance / Propósito**: Permite que el profesional sincronice sus pacientes y mediciones entre dispositivos en su espacio privado en la nube (`/users/{uid}/...`) con soporte offline, y que el paciente acceda a su historial completo actualizado iniciando sesión con el mismo correo de Google que su nutricionista registró en su ficha. Un mismo correo electrónico puede alternar entre ambos roles sin mezclar sus datos locales con las proyecciones de lectura.
- **Lo que NO es**: No exige crear contraseñas propias ni reemplaza el almacenamiento local offline del profesional; tampoco otorga al paciente permisos de escritura ni acceso al espacio privado del nutricionista.

### Portal Autenticado del Paciente y Proyección de Informe (`patientReports`)
- **Definición**: Vista en solo lectura a la que accede el paciente al iniciar sesión con su cuenta de Google en modo **Paciente**. Consume documentos sanitizados almacenados en la colección `/patientReports/{nutritionistUid}_{patientId}`, generados y actualizados automáticamente por el profesional autenticado cuando la ficha del paciente posee un correo electrónico (`email`) válido.
- **Alcance / Propósito**: Ofrece al paciente su Resumen con variables ISAK medidas, Somatocarta interactiva y Evolución temporal siempre actualizados tras cada consulta, sin depender del reenvío manual de enlaces y soportando consultas de múltiples profesionales. Al eliminar el paciente o quitar su correo de la ficha, la proyección se elimina automáticamente revocando el acceso.
- **Lo que NO es**: No expone tomas crudas ISAK (`takes`), PIN de cifrado, notas privadas del profesional ni datos de otros pacientes; las reglas de seguridad de Firestore validan `email_verified` y coincidencia exacta con el correo normalizado en minúsculas.

### Enlace Compartido Cifrado Legado (`#import=...`) y Vista Efímera
- **Definición**: URL autocontenida generada por el nutricionista cuyo fragmento hash (`#`) transporta los datos del paciente, del profesional evaluador y el historial de valores finales cifrados con **AES-GCM (Web Crypto API)** mediante una clave derivada del PIN de 4 dígitos del paciente (PBKDF2). Al abrirla, se desbloquea en memoria y `sessionStorage` sin escribir en `IndexedDB`.
- **Alcance / Propósito**: Actúa como respaldo (*fallback*) 100% offline/Zero-Backend para pacientes sin correo electrónico cargado o profesionales operando sin conexión/sesión cloud, y preserva compatibilidad retroactiva con enlaces históricos ya enviados por WhatsApp.
- **Lo que NO es**: No se sincroniza en vivo con consultas futuras; cada enlace `#import=` representa una instantánea inmutable de las mediciones incluidas al generarlo.

### Plantilla de Controles CSV
- **Definición**: Archivo de texto plano delimitado por comas (`.csv`) con las cabeceras estándar del protocolo ISAK Nivel 1 y datos demográficos del paciente (`Paciente`, `Sexo`, `Fecha de Nacimiento`, `Fecha de Medición`, variables antropométricas y notas). Puede generarse de forma **genérica** (en blanco con fila de referencia) o **contextualizada** (pre-completada con la identidad de un paciente específico desde su ficha).
- **Alcance / Propósito**: Brinda una estructura compatible con Excel y Google Sheets para registrar o migrar múltiples mediciones históricas fuera de la aplicación y luego cargarlas por lote.
- **Lo que NO es**: No reemplaza la auditoría de tomas crudas ISAK (Toma 1, 2 y 3) del Stepper en vivo; la plantilla carga directamente los valores finales consolidados.

### Importación Masiva de Controles (Batch CSV)
- **Definición**: Proceso de carga por lote ejecutado 100% en el navegador (Zero-Backend) que interpreta un archivo CSV, valida tipos y rangos ISAK, asocia los controles a pacientes existentes por coincidencia de nombre (o crea automáticamente nuevos pacientes) y descarta controles duplicados para una misma fecha.
- **Alcance / Propósito**: Permite a los profesionales incorporar registros históricos de múltiples visitas o pacientes en una sola operación atómica dentro de `IndexedDB`.
- **Lo que NO es**: No sobreescribe mediciones existentes de la misma fecha ni envía datos a servidores externos.

### Edición de Mediciones Antropométricas
- **Definición**: Capacidad del profesional evaluador para corregir o ajustar los valores de variables, fecha o notas de una medición existente almacenada en `IndexedDB`. Si la medición fue registrada originalmente mediante el Stepper en vivo, la edición opera sobre las tomas crudas (T1, T2, T3) recalculando automáticamente los valores finales (`finals`) según el protocolo ISAK; si fue importada vía CSV, permite editar directamente los valores finales.
- **Alcance / Propósito**: Permite enmendar errores de tipeo o corregir fechas sin tener que eliminar y recargar la consulta completa, manteniendo intacta la consistencia de rangos ISAK (`min`/`max`), cronología de nacimiento y actualización reactiva de la somatocarta y métricas corporales.
- **Lo que NO es**: No está disponible en la vista web efímera del paciente (`#import=...`), la cual permanece estrictamente en solo lectura.

### Notas del Profesional (Privadas vs. Visibles para el Paciente)
- **Definición**: Comentarios de texto plano que el nutricionista puede asociar tanto a la **ficha general del paciente** como a cada **medición individual**, clasificados explícitamente en dos niveles de visibilidad:
  - **Notas Visibles para el Paciente**: Pautas generales, objetivos de etapa, avisos o devoluciones de una consulta diseñadas para que el paciente las lea en todos sus canales de consulta (Portal Google, enlace cifrado `#import=` y vista previa).
  - **Notas Privadas (Solo Profesional)**: Observaciones clínicas internas del consultorio (tanto generales de la ficha como puntuales de una medición) almacenadas únicamente en el espacio privado del profesional y excluidas estrictamente de cualquier proyección o enlace dirigido al paciente.
- **Alcance / Propósito**: Permite al profesional comunicar recomendaciones y seguimiento claros al paciente sin riesgo de filtrar anotaciones internas, manteniendo límites acotados de longitud y renderizado estrictamente en texto plano seguro.
- **Lo que NO es**: No es un canal de chat bidireccional ni permite respuestas del paciente; tampoco admite formato enriquecido (HTML/Markdown) ni archivos adjuntos.
