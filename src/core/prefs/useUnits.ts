// The person's Settings preferences with defaults filled in, and unit formatters in their units (D12).
import { useMemo } from 'react';

import { useTranslation } from '@/core/i18n';

import { usePrefs } from './context';
import { resolvePrefs, type ResolvedPrefs } from './prefs';
import { formatLength, formatVolume, formatWeight, formatWeightChange, type UnitText } from './units';

export function useResolvedPrefs(): ResolvedPrefs {
  const { prefs } = usePrefs();
  return useMemo(() => resolvePrefs(prefs), [prefs]);
}

export interface Units {
  weightUnit: ResolvedPrefs['weightUnit'];
  volumeUnit: ResolvedPrefs['volumeUnit'];
  /** grams → "4.87 kg" / "10 lb 12 oz" */
  weight: (grams: number) => string;
  /** grams → "+0.3 kg" / "+11 oz" */
  weightChange: (grams: number) => string;
  /** millimetres → "56 cm" / "22 in" */
  length: (mm: number) => string;
  /** millilitres → "120 ml" / "4 fl oz" */
  volume: (ml: number) => string;
}

export function useUnits(): Units {
  const { t } = useTranslation();
  const { weightUnit, volumeUnit } = useResolvedPrefs();
  return useMemo(() => {
    const text: UnitText = {
      kg: (value) => t('units.kg', { value }),
      lbOz: (lb, oz) => t('units.lbOz', { lb, oz }),
      oz: (oz) => t('units.oz', { oz }),
      cm: (value) => t('units.cm', { value }),
      inch: (value) => t('units.inch', { value }),
      ml: (value) => t('units.ml', { value }),
      flOz: (value) => t('units.flOz', { value }),
    };
    return {
      weightUnit,
      volumeUnit,
      weight: (grams) => formatWeight(grams, weightUnit, text),
      weightChange: (grams) => formatWeightChange(grams, weightUnit, text),
      length: (mm) => formatLength(mm, weightUnit, text),
      volume: (ml) => formatVolume(ml, volumeUnit, text),
    };
  }, [t, weightUnit, volumeUnit]);
}
