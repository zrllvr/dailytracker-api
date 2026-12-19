import { AccentColor } from '../types/tracker';

export interface AccentOption {
  id: AccentColor;
  label: string;
  swatchHex: string;
  darkSwatchHex: string;
  ringHex: string;
}

export const ACCENT_OPTIONS: AccentOption[] = [
  {
    id: 'emerald',
    label: 'Emerald',
    swatchHex: '#10B981',
    darkSwatchHex: '#10B981',
    ringHex: '#10B981',
  },
  {
    id: 'carrot',
    label: 'Carrot',
    swatchHex: '#F97316',
    darkSwatchHex: '#F97316',
    ringHex: '#F97316',
  },
  {
    id: 'rose',
    label: 'Rose',
    swatchHex: '#F43F5E',
    darkSwatchHex: '#F43F5E',
    ringHex: '#F43F5E',
  },
  {
    id: 'sky',
    label: 'Ocean Sky',
    swatchHex: '#0EA5E9',
    darkSwatchHex: '#38BDF8',
    ringHex: '#0EA5E9',
  },
  {
    id: 'violet',
    label: 'Violet',
    swatchHex: '#8B5CF6',
    darkSwatchHex: '#8B5CF6',
    ringHex: '#8B5CF6',
  },
  {
    id: 'green',
    label: 'Green',
    swatchHex: '#34A853',
    darkSwatchHex: '#34A853',
    ringHex: '#34A853',
  },
  {
    id: 'red',
    label: 'Red',
    swatchHex: '#EA4335',
    darkSwatchHex: '#EA4335',
    ringHex: '#EA4335',
  },
  {
    id: 'pink',
    label: 'Baby Pink',
    swatchHex: '#F48FB1',
    darkSwatchHex: '#F48FB1',
    ringHex: '#F48FB1',
  },
  {
    id: 'blue',
    label: 'Blue',
    swatchHex: '#1E88E5',
    darkSwatchHex: '#1E88E5',
    ringHex: '#1E88E5',
  },
  {
    id: 'purple',
    label: 'Purple',
    swatchHex: '#9C27B0',
    darkSwatchHex: '#9C27B0',
    ringHex: '#9C27B0',
  },
  {
    id: 'orange',
    label: 'Orange',
    swatchHex: '#FB8C00',
    darkSwatchHex: '#FB8C00',
    ringHex: '#FB8C00',
  },
  {
    id: 'teal',
    label: 'Teal',
    swatchHex: '#009688',
    darkSwatchHex: '#009688',
    ringHex: '#009688',
  },
  {
    id: 'charcoal',
    label: 'Charcoal',
    swatchHex: '#262626',
    darkSwatchHex: '#262626',
    ringHex: '#262626',
  },
];

export function isValidAccentColor(val: unknown): val is AccentColor {
  return (
    val === 'emerald' ||
    val === 'carrot' ||
    val === 'rose' ||
    val === 'sky' ||
    val === 'violet' ||
    val === 'green' ||
    val === 'red' ||
    val === 'pink' ||
    val === 'blue' ||
    val === 'purple' ||
    val === 'orange' ||
    val === 'teal' ||
    val === 'charcoal'
  );
}

export function normalizeAccentColor(val: unknown, fallback: AccentColor = 'orange'): AccentColor {
  if (isValidAccentColor(val)) return val;
  return fallback;
}
