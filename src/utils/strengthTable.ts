import { StrengthExerciseRow, StrengthTableState } from '../types/tracker';
import { toDateKey } from './dateUtils';

export const DEFAULT_STRENGTH_TEMPLATE: Array<{ muscleGroup: string; exercises: string[] }> = [
  {
    muscleGroup: 'Back',
    exercises: ['Lats pull down', 'T bar', 'Machine row'],
  },
  {
    muscleGroup: 'Pec',
    exercises: ['Pec deck', 'Incline machine', 'Bench'],
  },
  {
    muscleGroup: 'Delts',
    exercises: ['Side delts mach', 'Rear delts'],
  },
  {
    muscleGroup: 'Arms',
    exercises: ['Biceps curl mach', 'Hummer', 'Triceps', 'Avant bras'],
  },
  {
    muscleGroup: 'Legs',
    exercises: ['Squad mach', 'Leg press', 'Adductor', 'Squad', 'Leg curls'],
  },
];

export function createDefaultStrengthTable(initialDates: string[] = [toDateKey()]): StrengthTableState {
  const rows: StrengthExerciseRow[] = [];
  for (const group of DEFAULT_STRENGTH_TEMPLATE) {
    for (const exerciseName of group.exercises) {
      const slug = `${group.muscleGroup}-${exerciseName}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      rows.push({
        id: `str-${slug}`,
        muscleGroup: group.muscleGroup,
        exerciseName,
        cells: {},
      });
    }
  }
  return {
    dates: initialDates,
    rows,
  };
}

export function resetStrengthTableCells(
  current?: StrengthTableState,
  todayKey: string = toDateKey()
): StrengthTableState {
  if (!current || !Array.isArray(current.rows) || current.rows.length === 0) {
    return createDefaultStrengthTable([todayKey]);
  }
  return {
    dates: [todayKey],
    rows: current.rows.map((row) => ({
      ...row,
      cells: {},
    })),
  };
}

/**
 * Formats a weight progression cell on save/blur:
 * - Preserves empty '', '-', and 'Re' (Rest day)
 * - Auto-appends lowercase 'k' to numeric tokens unless already ending in 'k'/'K'
 * - Prevents duplicate 'kk'
 * Examples:
 *   "20-25"  -> "20k-25k"
 *   "50/55"  -> "50k/55k"
 *   "55-60"  -> "55k-60k"
 *   "40"     -> "40k"
 *   "20k-25k" -> "20k-25k"
 *   "re"     -> "Re"
 */
export function formatStrengthCell(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed === '-') return '-';
  if (/^re$/i.test(trimmed)) return 'Re';

  return trimmed.replace(/(\d+(?:\.\d+)?)\s*[kK]*/g, (_match, num: string) => `${num}k`);
}
