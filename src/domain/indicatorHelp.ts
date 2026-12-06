import { FatMethod } from '../types';

export type IndicatorHelpKey =
  | 'bmi'
  | 'bodyFat'
  | 'bicompartmental'
  | 'fmi'
  | 'ffmi'
  | 'sum6'
  | 'sum8'
  | 'waistHipRatio'
  | 'waistHeightRatio'
  | 'armMuscleArea'
  | 'correctedGirths'
  | 'skinfoldProfile'
  | 'isakTable'
  | 'somatochart'
  | 'hwr'
  | 'evolutionWeight'
  | 'evolutionFatVsLean'
  | 'evolutionFatPct'
  | 'evolutionSum6'
  | 'evolutionGirths'
  | 'evolutionComparison';

export interface IndicatorHelpContent {
  key: IndicatorHelpKey;
  title: string;
  acronym?: string;
  whatItMeasures: string;
  howToReadEvolution: string;
  missingDataRequirements: string;
  professionalNote: string;
}

const DEFAULT_PROFESSIONAL_NOTE =
  'Este valor es una referencia descriptiva y no constituye un diagnóstico clínico. Revisalo junto a tu nutricionista para interpretarlo según tus objetivos, etapa y contexto personal.';

export const INDICATOR_HELP: Record<IndicatorHelpKey, IndicatorHelpContent> = {
  bmi: {
    key: 'bmi',
    title: 'Índice de Masa Corporal (IMC)',
    acronym: 'IMC',
    whatItMeasures:
      'Relaciona tu peso corporal total con tu estatura al cuadrado (kg/m²). Es un dato general de tamaño corporal respecto a la altura, pero no distingue cuánto del peso corresponde a masa grasa y cuánto a masa muscular u ósea.',
    howToReadEvolution:
      'Miralo siempre en conjunto con tus pliegues cutáneos, el porcentaje de grasa y la masa magra. Dos personas —o una misma persona en dos consultas— pueden tener el mismo IMC con composiciones corporales muy distintas.',
    missingDataRequirements:
      'Para calcular el IMC se necesitan el peso corporal y la talla registrados en la consulta.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  bodyFat: {
    key: 'bodyFat',
    title: 'Porcentaje de Grasa Corporal y Método',
    acronym: 'DW / WITHERS',
    whatItMeasures:
      'Estima qué proporción de tu peso total corresponde a tejido graso a partir de la medición de pliegues cutáneos. El método indicado debajo muestra qué ecuación eligió tu nutricionista: DW corresponde a Durnin & Womersley (1974), de uso general en adultos y jóvenes, y WITHERS corresponde a Withers et al. (1987), desarrollada específicamente para población activa o deportiva.',
    howToReadEvolution:
      'La tendencia más útil se observa comparando consultas realizadas con el mismo método de estimación. Una variación gradual refleja cómo cambia la proporción de grasa respecto al peso total a lo largo del tiempo.',
    missingDataRequirements:
      'Para calcular el porcentaje de grasa se necesitan peso, talla y los pliegues cutáneos del método aplicado: 4 pliegues en DW (tríceps, bíceps, subescapular y cresta ilíaca) o 6/7 pliegues en WITHERS (tríceps, subescapular, supraespinal, abdominal, muslo medial, pantorrilla y bíceps en varones).',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  bicompartmental: {
    key: 'bicompartmental',
    title: 'Fraccionamiento Bicompartimental',
    acronym: 'Masa Grasa y Masa Magra',
    whatItMeasures:
      'Divide tu peso corporal total en dos grandes compartimentos: la Masa Grasa (tejido adiposo estimado en kilogramos) y la Masa Magra o Masa Libre de Grasa (todo el resto del cuerpo: músculo, huesos, órganos y agua corporal). La barra muestra visualmente la proporción de cada uno.',
    howToReadEvolution:
      'Permite ver de qué está hecho un cambio en la balanza. Por ejemplo, tu peso puede mantenerse parecido entre consultas mientras baja la masa grasa y aumenta o se sostiene la masa magra.',
    missingDataRequirements:
      'Para desglosar masa grasa y masa magra se requieren peso, talla y los pliegues cutáneos necesarios para estimar el porcentaje de grasa corporal.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  fmi: {
    key: 'fmi',
    title: 'Índice de Masa Grasa (FMI)',
    acronym: 'FMI · Fat Mass Index',
    whatItMeasures:
      'Expresa tu masa grasa estimada ajustada por tu estatura al cuadrado (kg/m²). Funciona de manera similar al IMC, pero enfocándose únicamente en el componente graso del peso corporal.',
    howToReadEvolution:
      'A diferencia del porcentaje de grasa, el FMI no cambia solo porque suba o baje tu masa muscular: te muestra de forma directa si tu cantidad absoluta de grasa relativa a tu altura aumentó, disminuyó o se mantuvo estable.',
    missingDataRequirements:
      'Para calcular el FMI se necesitan peso, talla y los pliegues cutáneos requeridos para estimar tu masa grasa.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  ffmi: {
    key: 'ffmi',
    title: 'Índice de Masa Libre de Grasa (FFMI)',
    acronym: 'FFMI · Fat-Free Mass Index',
    whatItMeasures:
      'Expresa tu masa libre de grasa (músculo, hueso, órganos y agua corporal) ajustada por tu estatura al cuadrado (kg/m²). Ayuda a dimensionar el tejido magro en proporción a tu altura.',
    howToReadEvolution:
      'Es especialmente útil para seguir si estás conservando o incrementando tu estructura magra a lo largo de un plan nutricional o de entrenamiento, independientemente de las variaciones de grasa corporal.',
    missingDataRequirements:
      'Para calcular el FFMI se necesitan peso, talla y los pliegues cutáneos requeridos para estimar tu masa libre de grasa.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  sum6: {
    key: 'sum6',
    title: 'Suma de 6 Pliegues Cutáneos',
    acronym: 'Suma 6 Pliegues (mm)',
    whatItMeasures:
      'Es la suma directa en milímetros de seis pliegues de piel y tejido adiposo subcutáneo medidos en distintos sitios del cuerpo: tríceps, subescapular, supraespinal, abdominal, muslo medial y pantorrilla.',
    howToReadEvolution:
      'Al no depender de fórmulas predictivas de porcentaje de grasa, es uno de los indicadores más directos y sensibles para seguir cambios en la adiposidad subcutánea entre consultas.',
    missingDataRequirements:
      'Para calcular la Suma 6 Pliegues deben estar registrados los 6 sitios: tríceps, subescapular, supraespinal, abdominal, muslo medial y pantorrilla.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  sum8: {
    key: 'sum8',
    title: 'Suma de 8 Pliegues Cutáneos',
    acronym: 'Suma 8 Pliegues (mm)',
    whatItMeasures:
      'Es la suma directa en milímetros de la totalidad de los ocho pliegues cutáneos del protocolo ISAK Nivel 1: los seis sitios de Suma 6 más bíceps y cresta ilíaca.',
    howToReadEvolution:
      'Complementa a la Suma 6 ofreciendo una lectura completa de todos los pliegues medidos en la sesión, útil para detectar cambios globales en la adiposidad subcutánea a lo largo de tus controles.',
    missingDataRequirements:
      'Para calcular la Suma 8 Pliegues deben estar registrados los 8 pliegues del protocolo ISAK Nivel 1 (tríceps, subescapular, bíceps, cresta ilíaca, supraespinal, abdominal, muslo medial y pantorrilla).',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  waistHipRatio: {
    key: 'waistHipRatio',
    title: 'Índice Cintura / Cadera',
    acronym: 'Índice Cint/Cad (ICC)',
    whatItMeasures:
      'Es el cociente que resulta de dividir el perímetro mínimo de cintura por el perímetro máximo de cadera. Describe la relación de proporciones entre la zona media del tronco y la zona de la cadera.',
    howToReadEvolution:
      'Permite observar si los cambios de perímetros se concentran más en la zona central o periférica del cuerpo a lo largo de las evaluaciones. Conviene leerlo junto a los valores individuales de cintura y cadera en la tabla.',
    missingDataRequirements:
      'Para calcular el Índice Cintura/Cadera se requieren el perímetro mínimo de cintura y el perímetro máximo de cadera.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  waistHeightRatio: {
    key: 'waistHeightRatio',
    title: 'Índice Cintura / Estatura (ICE)',
    acronym: 'ICE · WHtR (Waist-to-Height Ratio)',
    whatItMeasures:
      'Es el cociente que resulta de dividir el perímetro mínimo de cintura por tu estatura, ambos medidos en centímetros. Relaciona el contorno de la zona central del tronco directamente con tu altura.',
    howToReadEvolution:
      'Complementa al Índice Cintura/Cadera porque toma tu estatura como referencia fija en adultos, facilitando seguir la evolución del perímetro central entre consultas.',
    missingDataRequirements:
      'Para calcular el Índice Cintura/Estatura se requieren el perímetro mínimo de cintura y la talla corporal registrados en la consulta.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  armMuscleArea: {
    key: 'armMuscleArea',
    title: 'Área Muscular de Brazo (AMB)',
    acronym: 'AMB (cm²)',
    whatItMeasures:
      'Estima la superficie transversal de tejido muscular en la parte media del brazo (en cm²) combinando el perímetro del brazo relajado y descontando el espesor del pliegue cutáneo del tríceps (ecuación de Heymsfield).',
    howToReadEvolution:
      'Sirve como indicador regional para seguir la evolución de la masa muscular en el tren superior. Un aumento con pliegue tricipital estable o menor suele acompañar mejoras en el desarrollo muscular del brazo.',
    missingDataRequirements:
      'Para calcular el AMB se necesitan el perímetro de brazo relajado y el pliegue cutáneo de tríceps.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  correctedGirths: {
    key: 'correctedGirths',
    title: 'Perímetros Corregidos por Pliegue',
    acronym: 'Brazo y Pantorrilla corregidos (cm)',
    whatItMeasures:
      'Estiman el contorno músculo-esquelético del brazo flexionado y de la pantorrilla descontando el espesor del pliegue cutáneo correspondiente (convertido a centímetros): brazo flexionado menos pliegue de tríceps, y pantorrilla máxima menos pliegue de pantorrilla.',
    howToReadEvolution:
      'Al restar el componente graso subcutáneo de cada segmento, permiten observar con mayor claridad si el desarrollo muscular de tren superior e inferior aumenta, se mantiene o disminuye entre controles.',
    missingDataRequirements:
      'Para calcular Brazo corregido se necesitan brazo flexionado en tensión y pliegue tricipital; para Pantorrilla corregida se necesitan perímetro y pliegue de pantorrilla.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  skinfoldProfile: {
    key: 'skinfoldProfile',
    title: 'Perfil de Pliegues y Distribución Corporal',
    acronym: '8 sitios · Tronco vs. Extremidades',
    whatItMeasures:
      'Muestra el espesor en milímetros de cada uno de los 8 pliegues cutáneos medidos y resume qué proporción del total se concentra en el tronco (subescapular, cresta ilíaca, supraespinal y abdominal) frente a las extremidades (tríceps, bíceps, muslo medial y pantorrilla).',
    howToReadEvolution:
      'Comparar las barras con la consulta anterior te permite ver de forma visual en qué sitios específicos disminuyó, aumentó o se mantuvo estable el tejido subcutáneo.',
    missingDataRequirements:
      'Cada barra muestra los pliegues efectivamente registrados en la consulta. El balance porcentual Tronco vs. Extremidades se calcula cuando están completos los 8 sitios ISAK Nivel 1.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  isakTable: {
    key: 'isakTable',
    title: 'Variables Antropométricas (ISAK Nivel 1)',
    acronym: 'ISAK Nivel 1',
    whatItMeasures:
      'Reúne las mediciones directas tomadas en consultorio bajo el protocolo estandarizado ISAK Nivel 1 (Perfil Restringido). Incluye datos básicos (peso en kg y talla en cm), diámetros óseos (en cm, que miden el ancho de estructuras óseas como codo y rodilla), perímetros (en cm, contorno de segmentos corporales) y pliegues cutáneos (en mm, espesor del tejido subcutáneo medido con plicómetro). Por eso un mismo sitio como Pantorrilla puede aparecer dos veces con distintas unidades: una fila en cm corresponde al perímetro y otra en mm corresponde al pliegue cutáneo.',
    howToReadEvolution:
      'Los diámetros óseos en adultos prácticamente no cambian y sirven como referencia estructural; los perímetros y los pliegues cutáneos son los valores que mejor reflejan los cambios de composición corporal entre consultas.',
    missingDataRequirements:
      'La tabla muestra las variables efectivamente registradas en la consulta seleccionada. Si alguna medición no figura, significa que no fue cargada en esa sesión.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  somatochart: {
    key: 'somatochart',
    title: 'Somatotipo y Somatocarta de Heath & Carter',
    acronym: 'Ejes X / Y y Categoría',
    whatItMeasures:
      'La somatocarta ubica tu forma corporal actual en un mapa triangular construido a partir de tres componentes: Endomorfia (adiposidad relativa, abajo a la izquierda), Mesomorfia (desarrollo músculo-esquelético relativo, arriba) y Ectomorfia (linealidad y esbeltez relativa, abajo a la derecha). En las categorías compuestas (como Endo-mesomorfo o Meso-endomorfo), la segunda palabra indica el componente predominante y la primera el componente que lo acompaña. El eje X refleja el balance entre Ectomorfia y Endomorfia (izquierda: mayor adiposidad relativa; derecha: mayor linealidad) y el eje Y refleja el peso de la Mesomorfia frente a los otros dos componentes (más arriba: mayor desarrollo músculo-esquelético relativo).',
    howToReadEvolution:
      'El punto destacado corresponde a la consulta seleccionada y los puntos grises unidos por líneas punteadas muestran la trayectoria desde tus evaluaciones anteriores. Observar hacia qué vértice se desplaza el punto te ayuda a ver cómo cambia tu forma corporal con el tiempo.',
    missingDataRequirements:
      'Para calcular el somatotipo y graficar la somatocarta se requieren peso, talla, diámetros humeral y femoral, perímetros de brazo flexionado en tensión y pantorrilla máxima, y pliegues de tríceps, subescapular, supraespinal y pantorrilla.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  hwr: {
    key: 'hwr',
    title: 'Índice Ponderal (HWR)',
    acronym: 'HWR · Height-Weight Ratio',
    whatItMeasures:
      'Significa Height-Weight Ratio (relación talla-peso) y se calcula dividiendo tu estatura en centímetros por la raíz cúbica de tu peso corporal. Es la base matemática que utiliza el modelo de Heath & Carter para determinar tu componente de Ectomorfia.',
    howToReadEvolution:
      'Un valor más alto expresa mayor esbeltez o linealidad en relación con el peso, mientras que un valor menor expresa una contextura más compacta. Su cambio entre consultas acompaña directamente el movimiento del componente de Ectomorfia.',
    missingDataRequirements:
      'Para calcular el HWR dentro del somatotipo se requieren talla corporal y peso bruto junto con las mediciones completas del somatotipo.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  evolutionWeight: {
    key: 'evolutionWeight',
    title: 'Evolución del Peso Corporal',
    acronym: 'Peso (kg)',
    whatItMeasures:
      'Muestra la trayectoria cronológica de tu peso corporal total registrado en cada consulta.',
    howToReadEvolution:
      'El peso corporal refleja la suma de todos los tejidos y líquidos del cuerpo, por lo que puede fluctuar por hidratación o cambios musculares. Interpretalo siempre junto a los gráficos de masa grasa/magra, porcentaje graso y suma de 6 pliegues para distinguir cambios de peso de cambios de composición corporal.',
    missingDataRequirements:
      'Se requieren al menos dos consultas con registro de peso corporal para trazar la curva de evolución.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  evolutionFatVsLean: {
    key: 'evolutionFatVsLean',
    title: 'Evolución de Masa Grasa vs. Masa Magra',
    acronym: 'Composición en kg',
    whatItMeasures:
      'Grafica en kilogramos cómo evolucionan en paralelo los dos grandes compartimentos del cuerpo: la Masa Grasa estimada y la Masa Magra o Libre de Grasa (músculo, hueso, órganos y agua corporal).',
    howToReadEvolution:
      'Permite entender qué explica las variaciones de peso corporal: por ejemplo, conservar o aumentar la masa magra mientras cambia la masa grasa a lo largo de un proceso nutricional o de entrenamiento.',
    missingDataRequirements:
      'Se requieren al menos dos consultas con estimación válida de composición corporal (peso, talla y pliegues cutáneos del método elegido).',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  evolutionFatPct: {
    key: 'evolutionFatPct',
    title: 'Evolución del Porcentaje Graso',
    acronym: '% Graso',
    whatItMeasures:
      'Muestra cómo varió tu porcentaje estimado de grasa corporal a lo largo de tus evaluaciones sucesivas.',
    howToReadEvolution:
      'Más allá de pequeñas oscilaciones puntuales, lo valioso es la dirección general de la curva a lo largo de varias consultas y cómo se comporta en paralelo con el peso corporal.',
    missingDataRequirements:
      'Se requieren al menos dos consultas con el porcentaje de grasa corporal calculado (peso, talla y pliegues cutáneos del método elegido).',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  evolutionSum6: {
    key: 'evolutionSum6',
    title: 'Evolución de la Suma 6 Pliegues',
    acronym: 'Suma 6 (mm)',
    whatItMeasures:
      'Grafica la suma en milímetros de los seis pliegues cutáneos de referencia (tríceps, subescapular, supraespinal, abdominal, muslo medial y pantorrilla) en cada fecha de control.',
    howToReadEvolution:
      'Es una referencia muy clara del progreso en la adiposidad subcutánea porque refleja mediciones directas en milímetros. Comparar su pendiente con la del peso ayuda a detectar mejoras de composición corporal incluso cuando la balanza cambia poco.',
    missingDataRequirements:
      'Se requieren al menos dos consultas que tengan completos los seis pliegues cutáneos de referencia.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  evolutionGirths: {
    key: 'evolutionGirths',
    title: 'Evolución de Perímetros Clave',
    acronym: 'Cintura y Perímetros Corregidos (cm)',
    whatItMeasures:
      'Muestra la evolución en centímetros del perímetro mínimo de cintura junto con los perímetros corregidos por pliegue de brazo y pantorrilla.',
    howToReadEvolution:
      'Permite observar en paralelo cómo evoluciona el contorno de la zona central y la estructura muscular de las extremidades a lo largo de los distintos controles.',
    missingDataRequirements:
      'Se requieren al menos dos consultas con registro de cintura o de las mediciones necesarias para calcular brazo y pantorrilla corregidos.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },

  evolutionComparison: {
    key: 'evolutionComparison',
    title: 'Comparador Flexible de Consultas (A vs. B)',
    acronym: 'Balance entre dos fechas',
    whatItMeasures:
      'Permite elegir cualquier consulta base (A) y cualquier consulta objetivo (B) para ver la diferencia neta (Δ) en Peso, % Graso, Masa Grasa (kg), Masa Magra (kg), Suma 6 y Suma 8 pliegues, Cintura y Perímetros Corregidos.',
    howToReadEvolution:
      'Por defecto compara tu primera y tu última consulta, pero podés elegir dos fechas puntuales para evaluar una etapa específica de entrenamiento o plan alimentario. Los valores de variación son informativos y se leen en conjunto.',
    missingDataRequirements:
      'Se necesitan al menos dos consultas registradas para habilitar la comparativa. Si una métrica muestra "—", faltaron datos en alguna de las dos fechas elegidas.',
    professionalNote: DEFAULT_PROFESSIONAL_NOTE,
  },
};

export const INDICATOR_HELP_KEYS = Object.keys(
  INDICATOR_HELP
) as IndicatorHelpKey[];

export function getIndicatorHelp(key: IndicatorHelpKey): IndicatorHelpContent {
  return INDICATOR_HELP[key];
}

export function getFatMethodDescription(method?: FatMethod): string | undefined {
  if (method === 'DW') {
    return 'Durnin & Womersley (1974)';
  }
  if (method === 'WITHERS') {
    return 'Withers et al. (1987)';
  }
  return undefined;
}

const SOMATOTYPE_CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'Mesomorfo balanceado':
    'Predomina el desarrollo músculo-esquelético (mesomorfia), mientras que la adiposidad relativa (endomorfia) y la linealidad (ectomorfia) están equilibradas entre sí.',
  'Endo-mesomorfo':
    'Predomina el desarrollo músculo-esquelético y la estructura robusta (mesomorfia), acompañado en segundo lugar por la adiposidad relativa (endomorfia). En los nombres compuestos, la segunda palabra indica el rasgo principal.',
  'Ecto-mesomorfo':
    'Predomina el desarrollo músculo-esquelético (mesomorfia), acompañado en segundo lugar por una contextura más alargada y esbelta (ectomorfia). En los nombres compuestos, la segunda palabra indica el rasgo principal.',
  'Endomorfo balanceado':
    'Predomina la adiposidad relativa (endomorfia), mientras que el desarrollo músculo-esquelético (mesomorfia) y la linealidad (ectomorfia) están equilibrados entre sí.',
  'Meso-endomorfo':
    'Predomina la adiposidad relativa (endomorfia), acompañada en segundo lugar por el desarrollo músculo-esquelético (mesomorfia). En los nombres compuestos, la segunda palabra indica el rasgo principal.',
  'Ecto-endomorfo':
    'Predomina la adiposidad relativa (endomorfia), acompañada en segundo lugar por la linealidad relativa (ectomorfia). En los nombres compuestos, la segunda palabra indica el rasgo principal.',
  'Ectomorfo balanceado':
    'Predomina la linealidad y esbeltez relativa respecto al peso (ectomorfia), con adiposidad relativa (endomorfia) y desarrollo músculo-esquelético (mesomorfia) equilibrados entre sí.',
  'Meso-ectomorfo':
    'Predomina la linealidad y esbeltez relativa (ectomorfia), acompañada en segundo lugar por el desarrollo músculo-esquelético (mesomorfia). En los nombres compuestos, la segunda palabra indica el rasgo principal.',
  'Endo-ectomorfo':
    'Predomina la linealidad relativa (ectomorfia), acompañada en segundo lugar por la adiposidad relativa (endomorfia). En los nombres compuestos, la segunda palabra indica el rasgo principal.',
  Central:
    'Los tres componentes (endomorfia, mesomorfia y ectomorfia) están equilibrados entre sí, sin que uno domine claramente sobre los demás.',
};

export const SOMATOTYPE_CATEGORY_KEYS = Object.keys(
  SOMATOTYPE_CATEGORY_DESCRIPTIONS
);

export function getSomatotypeCategoryExplanation(
  category?: string
): string | undefined {
  if (!category) return undefined;
  return SOMATOTYPE_CATEGORY_DESCRIPTIONS[category];
}

export function formatSomatotypeCategoryNote(
  category?: string
): string | undefined {
  const explanation = getSomatotypeCategoryExplanation(category);
  if (!category || !explanation) return undefined;
  return `Tu categoría actual es ${category}: ${explanation}`;
}
