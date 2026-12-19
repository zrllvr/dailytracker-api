export type ThemeMode = 'light' | 'dark';

export type AccentColor =
  | 'emerald'
  | 'carrot'
  | 'rose'
  | 'sky'
  | 'violet'
  | 'green'
  | 'red'
  | 'pink'
  | 'blue'
  | 'purple'
  | 'orange'
  | 'teal'
  | 'charcoal';

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  bio?: string;
  accentColor: AccentColor;
  themeMode: ThemeMode;
}

export type NavTab = 'overview' | 'habits' | 'logs' | 'progress' | 'recipes' | 'profile' | 'goals';

export type OverviewSubTab = 'calories' | 'macros' | 'exercise';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

export interface Nutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar: number;
  sodium: number;
  fiber: number;
  saturatedFat: number;
  unsaturatedFat: number;
}

export type FoodIconType =
  | 'meat'
  | 'egg'
  | 'produce'
  | 'fish'
  | 'grain'
  | 'dairy'
  | 'meal'
  | 'snack';

export interface FoodCatalogItem {
  id: string;
  name: string;
  brand?: string;
  keywords?: string;
  servingLabel: string;
  category: 'Protein' | 'Grains' | 'Produce' | 'Dairy' | 'Meals' | 'Snacks';
  iconType?: FoodIconType;
  verified?: boolean;
  imageUrl?: string;
  noImage?: boolean;
  source?: 'my-chef' | 'custom' | 'recipe';
  nutrients: Nutrients;
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  name: string;
  servingLabel: string;
  servings: number;
  nutrients: Nutrients;
  loggedAt: string; // HH:mm
}

export type WorkoutCategory = 'Cardio' | 'Strength' | 'HIIT' | 'Mobility' | 'Sports';

export interface WorkoutEntry {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  category: WorkoutCategory;
  durationMinutes: number;
  caloriesBurned: number;
  loggedAt: string;
}

export interface DailyMetrics {
  waterMl: number;
  sleepHours: number;
  weightKg?: number;
}

export type FastingProtocol = '16:8' | '18:6' | '20:4' | 'custom';

export interface FastingState {
  active: boolean;
  protocol: FastingProtocol;
  targetHours: number;
  startedAt: number | null;
  completedCount: number;
}

export interface UserGoals {
  goalName: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar: number;
  sodium: number;
  fiber: number;
  saturatedFat: number;
  unsaturatedFat: number;
  waterMl: number;
  sleepHours: number;
  exerciseCalories: number;
  addExerciseBonusToBudget: boolean;
  targetWeightKg: number;
  targetDate?: string; // YYYY-MM-DD
  goalMode?: GoalMode | 'custom';
}

export interface GoalSet extends UserGoals {
  id: string;
  targetDate: string; // YYYY-MM-DD
}

export type HabitIconName =
  | 'droplets'
  | 'book'
  | 'dumbbell'
  | 'brain'
  | 'moon'
  | 'sun'
  | 'footprints'
  | 'heart'
  | 'coffee'
  | 'apple'
  | 'check'
  | 'flame';

export type HabitColor = 'rose' | 'emerald' | 'orange' | 'sky' | 'violet' | 'amber';

export type HabitCategory = 'Health' | 'Fitness' | 'Mindfulness' | 'Learning' | 'Nutrition';

export interface Habit {
  id: string;
  name: string;
  icon: HabitIconName;
  color: HabitColor;
  category: HabitCategory;
  schedule: 'daily' | 'custom';
  daysOfWeek: number[]; // 0 (Sun) - 6 (Sat)
  type: 'boolean' | 'quantitative';
  targetValue: number;
  unit: string;
  createdAt: string;
}

// date -> habitId -> value (for boolean: 0 or 1; for quantitative: numeric progress)
export type HabitLogMap = Record<string, Record<string, number>>;

export interface RecipeIngredient {
  id: string;
  name: string;
  amount: string;
  nutrients: Nutrients;
}

export type RecipeCategory =
  | 'High Protein'
  | 'Quick Breakfast'
  | 'Low Carb'
  | 'Balanced'
  | 'Snacks'
  | 'Algerian';

export interface Recipe {
  id: string;
  name: string;
  category: RecipeCategory;
  prepMinutes: number;
  servings: number;
  servingLabel?: string;
  keywords?: string;
  imageUrl?: string;
  noImage?: boolean;
  source?: 'my-chef' | 'custom' | 'recipe';
  favorite: boolean;
  ingredients: RecipeIngredient[];
  steps?: string[];
  perServingNutrients: Nutrients;
}

export interface StrengthExerciseRow {
  id: string;
  muscleGroup: string;
  exerciseName: string;
  cells: Record<string, string>;
}

export interface StrengthTableState {
  dates: string[];
  rows: StrengthExerciseRow[];
}

export type UnitPreference = 'metric' | 'imperial';
export type EnergyUnit = 'kcal' | 'kj';
export type ProgressShape = 'circle' | 'heart';
export type ActivityLevel =
  | 'Sedentary'
  | 'Lightly Active'
  | 'Moderately Active'
  | 'Active'
  | 'Very Active';
export type Gender = 'male' | 'female';
export type GoalMode = 'bulking' | 'cutting' | 'maintaining';
export type AppLanguage = 'en' | 'ar';

export interface UserPreferences {
  displayName?: string;
  bio?: string;
  customPhotoURL?: string;
  gender?: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  dailySteps?: number;
  goalMode?: GoalMode;
  customAdjustmentKcal?: number;
  unitPreference: UnitPreference;
  energyUnit: EnergyUnit;
  progressShape: ProgressShape;
  activityLevel: ActivityLevel;
  language?: AppLanguage;
  streakNotifications: boolean;
  hydrationNotifications: boolean;
  privacyMode: boolean;
  includeStepsActivity?: boolean;
}

export interface AppPersistedState {
  goals: UserGoals;
  goalSets?: GoalSet[];
  activeGoalSetId?: string;
  meals: MealEntry[];
  workouts: WorkoutEntry[];
  dailyMetrics: Record<string, DailyMetrics>;
  fasting: FastingState;
  habits: Habit[];
  habitLogs: HabitLogMap;
  recipes: Recipe[];
  favoriteFoodIds: string[];
  customFoods: FoodCatalogItem[];
  preferences?: UserPreferences;
  strengthTable?: StrengthTableState;
}
