import { describe, it, expect } from 'vitest';
import {
  INDICATOR_HELP,
  INDICATOR_HELP_KEYS,
  IndicatorHelpKey,
  SOMATOTYPE_CATEGORY_KEYS,
  formatSomatotypeCategoryNote,
  getFatMethodDescription,
  getIndicatorHelp,
  getSomatotypeCategoryExplanation,
} from './indicatorHelp';

const EXPECTED_KEYS: IndicatorHelpKey[] = [
  'bmi',
  'bodyFat',
  'bicompartmental',
  'fmi',
  'ffmi',
  'sum6',
  'sum8',
  'waistHipRatio',
  'waistHeightRatio',
  'armMuscleArea',
  'correctedGirths',
  'skinfoldProfile',
  'isakTable',
  'somatochart',
  'hwr',
  'evolutionWeight',
  'evolutionFatVsLean',
  'evolutionFatPct',
  'evolutionSum6',
  'evolutionGirths',
  'evolutionComparison',
];

describe('Catálogo de ayudas explicativas para pacientes (indicatorHelp)', () => {
  it('incluye todas las claves esperadas para Resumen, Somatocarta y Evolución', () => {
    expect(INDICATOR_HELP_KEYS).toHaveLength(EXPECTED_KEYS.length);
    for (const key of EXPECTED_KEYS) {
      expect(INDICATOR_HELP[key]).toBeDefined();
      expect(getIndicatorHelp(key).key).toBe(key);
    }
  });

  it('garantiza textos completos, claros y sin valores undefined/NaN en cada entrada', () => {
    for (const key of EXPECTED_KEYS) {
      const entry = getIndicatorHelp(key);

      expect(entry.title.trim().length).toBeGreaterThan(3);
      expect(entry.whatItMeasures.trim().length).toBeGreaterThan(40);
      expect(entry.howToReadEvolution.trim().length).toBeGreaterThan(40);
      expect(entry.missingDataRequirements.trim().length).toBeGreaterThan(25);
      expect(entry.professionalNote.trim().length).toBeGreaterThan(25);

      const combinedText = [
        entry.title,
        entry.acronym ?? '',
        entry.whatItMeasures,
        entry.howToReadEvolution,
        entry.missingDataRequirements,
        entry.professionalNote,
      ].join(' ');

      expect(combinedText).not.toMatch(/\bundefined\b|\bNaN\b/);
      expect(entry.professionalNote.toLowerCase()).toContain('nutricionista');
    }
  });

  it('traduce las siglas técnicas visibles en la vista del paciente', () => {
    expect(getIndicatorHelp('bodyFat').whatItMeasures).toContain('Durnin & Womersley');
    expect(getIndicatorHelp('bodyFat').whatItMeasures).toContain('Withers');
    expect(getIndicatorHelp('fmi').acronym).toContain('Fat Mass Index');
    expect(getIndicatorHelp('ffmi').acronym).toContain('Fat-Free Mass Index');
    expect(getIndicatorHelp('armMuscleArea').whatItMeasures).toContain('Heymsfield');
    expect(getIndicatorHelp('waistHeightRatio').acronym).toContain('WHtR');
    expect(getIndicatorHelp('correctedGirths').whatItMeasures).toContain('pantorrilla');
    expect(getIndicatorHelp('skinfoldProfile').whatItMeasures).toContain('tronco');
    expect(getIndicatorHelp('hwr').whatItMeasures).toContain('Height-Weight Ratio');
    expect(getIndicatorHelp('somatochart').whatItMeasures).toContain('eje X');
    expect(getIndicatorHelp('somatochart').whatItMeasures).toContain('eje Y');
  });

  it('aclara en la ayuda de la tabla ISAK las unidades y la diferencia en Pantorrilla (cm vs mm)', () => {
    const isakHelp = getIndicatorHelp('isakTable');
    expect(isakHelp.whatItMeasures).toContain('diámetros');
    expect(isakHelp.whatItMeasures).toContain('perímetros');
    expect(isakHelp.whatItMeasures).toContain('pliegues');
    expect(isakHelp.whatItMeasures).toContain('cm');
    expect(isakHelp.whatItMeasures).toContain('mm');
    expect(isakHelp.whatItMeasures).toContain('Pantorrilla');
  });

  it('no incluye diagnósticos clínicos automáticos ni rangos poblacionales fijos', () => {
    const forbiddenDiagnosticPatterns = [
      /\bobesidad\b/i,
      /\bsobrepeso\b/i,
      /\bbajo peso\b/i,
      /\briesgo cardiovascular\b/i,
      /18[.,]5\s*[-–a]\s*24[.,]9/i,
    ];

    for (const key of EXPECTED_KEYS) {
      const entry = getIndicatorHelp(key);
      const fullText = `${entry.title} ${entry.whatItMeasures} ${entry.howToReadEvolution} ${entry.missingDataRequirements} ${entry.professionalNote}`;
      for (const pattern of forbiddenDiagnosticPatterns) {
        expect(fullText).not.toMatch(pattern);
      }
    }
  });

  it('traduce los métodos de estimación grasa y tolera método ausente sin errores', () => {
    expect(getFatMethodDescription('DW')).toBe('Durnin & Womersley (1974)');
    expect(getFatMethodDescription('WITHERS')).toBe('Withers et al. (1987)');
    expect(getFatMethodDescription(undefined)).toBeUndefined();
  });

  it('explica en lenguaje claro las 10 categorías del somatotipo y tolera valores ausentes', () => {
    const expectedCategories = [
      'Mesomorfo balanceado',
      'Endo-mesomorfo',
      'Ecto-mesomorfo',
      'Endomorfo balanceado',
      'Meso-endomorfo',
      'Ecto-endomorfo',
      'Ectomorfo balanceado',
      'Meso-ectomorfo',
      'Endo-ectomorfo',
      'Central',
    ];

    expect(SOMATOTYPE_CATEGORY_KEYS).toHaveLength(expectedCategories.length);

    for (const category of expectedCategories) {
      const explanation = getSomatotypeCategoryExplanation(category);
      expect(explanation).toBeDefined();
      expect(explanation!.trim().length).toBeGreaterThan(40);
      expect(explanation).not.toMatch(/\bundefined\b|\bNaN\b/);
    }

    expect(getSomatotypeCategoryExplanation(undefined)).toBeUndefined();
    expect(getSomatotypeCategoryExplanation('Desconocida')).toBeUndefined();
    expect(formatSomatotypeCategoryNote('Endo-mesomorfo')).toContain(
      'Tu categoría actual es Endo-mesomorfo:'
    );
    expect(formatSomatotypeCategoryNote(undefined)).toBeUndefined();
  });
});
