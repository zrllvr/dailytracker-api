import { ActivityLevel, Gender, GoalMode, UserPreferences } from '../types/tracker';

export const ACTIVITY_LEVELS: ActivityLevel[] = [
  'Sedentary',
  'Lightly Active',
  'Moderately Active',
  'Active',
  'Very Active',
];

export const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  Sedentary: 1.2,
  'Lightly Active': 1.375,
  'Moderately Active': 1.55,
  Active: 1.65,
  'Very Active': 1.725,
};

export const DEFAULT_SURPLUS_KCAL = 350;
export const DEFAULT_DEFICIT_KCAL = 450;

export function safeParseNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const normalized =
    typeof value === 'string' ? value.trim().replace(/[,\u066B]/g, '.') : value;
  const num = typeof normalized === 'number' ? normalized : Number(normalized);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function normalizeActivityLevel(level: unknown): ActivityLevel {
  if (typeof level === 'string' && level in ACTIVITY_MULTIPLIER) {
    return level as ActivityLevel;
  }
  return 'Lightly Active';
}

export function normalizeGender(gender: unknown): Gender {
  return gender === 'female' ? 'female' : 'male';
}

export function normalizeGoalMode(mode: unknown): GoalMode {
  if (mode === 'bulking' || mode === 'cutting' || mode === 'maintaining') {
    return mode;
  }
  return 'maintaining';
}

export interface TargetCalculationInput {
  gender?: Gender | string;
  age?: unknown;
  heightCm?: unknown;
  weightKg?: unknown;
  activityLevel?: ActivityLevel | string;
  dailySteps?: unknown;
  goalMode?: GoalMode | string;
  customAdjustmentKcal?: unknown;
}

export interface TargetCalculationResult {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  activityMultiplier: number;
  dailySteps: number;
  goalMode: GoalMode;
  adjustmentKcal: number;
  bmr: number;
  activityCalories: number;
  stepCalories: number;
  maintenanceCalories: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  saturatedFat: number;
  unsaturatedFat: number;
  sodium: number;
  sugar: number;
  suggestedTargetWeightKg: number;
}

export function calculateDailyTargets(
  input: TargetCalculationInput | UserPreferences
): TargetCalculationResult {
  const gender = normalizeGender(input.gender);
  const age = Math.round(safeParseNumber(input.age, 24, 10, 120));
  const heightCm = Math.round(safeParseNumber(input.heightCm, 178, 90, 250));
  const weightKg = Math.round(safeParseNumber(input.weightKg, 74, 25, 350) * 10) / 10;
  const activityLevel = normalizeActivityLevel(input.activityLevel);
  const activityMultiplier = ACTIVITY_MULTIPLIER[activityLevel] ?? 1.375;
  const dailySteps = Math.round(safeParseNumber(input.dailySteps, 8000, 0, 100000));
  const goalMode = normalizeGoalMode(input.goalMode);

  // Mifflin-St Jeor BMR
  const bmrRaw = 10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'female' ? -161 : 5);
  const bmr = Math.max(500, Math.round(bmrRaw));

  const activityCalories = Math.max(600, Math.round(bmrRaw * activityMultiplier));
  const stepCalories = Math.max(0, Math.round(dailySteps * weightKg * 0.0005));
  const maintenanceCalories = Math.max(1000, activityCalories + stepCalories);

  let adjustmentKcal = 0;
  if (goalMode === 'bulking') {
    const customMag =
      input.customAdjustmentKcal !== undefined && input.customAdjustmentKcal !== ''
        ? safeParseNumber(Math.abs(Number(input.customAdjustmentKcal)), DEFAULT_SURPLUS_KCAL, 50, 1500)
        : DEFAULT_SURPLUS_KCAL;
    adjustmentKcal = Math.round(customMag);
  } else if (goalMode === 'cutting') {
    const customMag =
      input.customAdjustmentKcal !== undefined && input.customAdjustmentKcal !== ''
        ? safeParseNumber(Math.abs(Number(input.customAdjustmentKcal)), DEFAULT_DEFICIT_KCAL, 50, 1500)
        : DEFAULT_DEFICIT_KCAL;
    adjustmentKcal = -Math.round(customMag);
  }

  const rawTargetCalories = Math.max(1200, maintenanceCalories + adjustmentKcal);

  // Macro calculation:
  // Protein: 2.0g/kg for Bulking/Cutting, 1.8g/kg for Maintaining
  const proteinPerKg = goalMode === 'maintaining' ? 1.8 : 2.0;
  const maxProteinG = Math.max(30, Math.floor((rawTargetCalories - 25 * 9) / 4));
  const protein = Math.max(30, Math.min(maxProteinG, Math.round(weightKg * proteinPerKg)));

  // Fat: ~0.9g/kg, safely clamped inside remaining calorie budget
  const remainingAfterProtein = Math.max(0, rawTargetCalories - protein * 4);
  const maxFatG = Math.max(20, Math.floor(remainingAfterProtein / 9));
  const fat = Math.max(20, Math.min(maxFatG, Math.round(weightKg * 0.9)));

  // Carbs: remaining calories / 4, minimum 0g
  const carbs = Math.max(0, Math.round((rawTargetCalories - protein * 4 - fat * 9) / 4));

  // Align target calories cleanly with P*4 + C*4 + F*9
  const calories = Math.max(1000, protein * 4 + carbs * 4 + fat * 9);

  // Advanced Nutrient Targets
  // Fiber: ~14g per 1,000 kcal
  const fiber = Math.max(15, Math.round((calories / 1000) * 14));

  // Fat split: Sat. fat (~8% of calories / 9, capped cleanly) + Unsat. fat = total Fat
  const rawSatFat = Math.round((calories * 0.08) / 9);
  const saturatedFat = Math.max(
    0,
    Math.min(fat, 35, Math.max(1, Math.floor(fat * 0.4)), rawSatFat)
  );
  const unsaturatedFat = Math.max(0, fat - saturatedFat);

  // Sodium: sensible ~2300 mg baseline, lightly adjusted for steps & intake
  const stepSodiumBonus = dailySteps >= 10000 ? 150 : dailySteps >= 7500 ? 50 : 0;
  const kcalSodiumAdj = calories >= 2800 ? 100 : calories <= 1700 ? -150 : 0;
  const sodium = Math.round((2250 + stepSodiumBonus + kcalSodiumAdj) / 50) * 50;

  // Sugar: ~9% of calories / 4 (~40-55g typical), capped cleanly inside carb budget
  const sugar = Math.max(
    15,
    Math.min(Math.max(15, carbs), 65, Math.round((calories * 0.09) / 4))
  );

  const suggestedTargetWeightKg =
    goalMode === 'cutting'
      ? Math.max(35, Math.round((weightKg - 4) * 10) / 10)
      : goalMode === 'bulking'
      ? Math.round((weightKg + 3) * 10) / 10
      : weightKg;

  return {
    gender,
    age,
    heightCm,
    weightKg,
    activityLevel,
    activityMultiplier,
    dailySteps,
    goalMode,
    adjustmentKcal,
    bmr,
    activityCalories,
    stepCalories,
    maintenanceCalories,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    saturatedFat,
    unsaturatedFat,
    sodium,
    sugar,
    suggestedTargetWeightKg,
  };
}
