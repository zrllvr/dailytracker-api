import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ALGERIAN_RECIPES } from '../data/algerianRecipes';
import { ALGERIAN_STREET_RECIPES } from '../data/algerianFoods';
import { HIGH_PROTEIN_RECIPES, mergeRecipesWithoutDuplicates } from '../data/highProteinRecipes';
import { createSeedState } from '../data/seedData';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import {
  AccentColor,
  AppLanguage,
  AppPersistedState,
  DailyMetrics,
  FastingProtocol,
  FoodCatalogItem,
  GoalSet,
  Habit,
  MealEntry,
  MealType,
  NavTab,
  Recipe,
  StrengthTableState,
  ThemeMode,
  UserGoals,
  UserPreferences,
  UserProfileData,
  WorkoutEntry,
} from '../types/tracker';
import { normalizeAccentColor } from '../utils/accentColors';
import { addDays, toDateKey } from '../utils/dateUtils';
import { scaleNutrients } from '../utils/nutritionUtils';
import { calculateDailyTargets } from '../utils/calorieMacroCalculator';
import {
  createDefaultStrengthTable,
  formatStrengthCell,
  resetStrengthTableCells,
} from '../utils/strengthTable';

export const STORAGE_KEYS = {
  stateSnapshot: 'chowhabit_state_v1',
  meals: 'chowhabit_meals_v1',
  habits: 'chowhabit_habits_v1',
  habitLogs: 'chowhabit_habit_logs_v1',
  recipes: 'chowhabit_recipes_v1',
  goals: 'chowhabit_goals_v1',
  workouts: 'chowhabit_workouts_v1',
  dailyMetrics: 'chowhabit_metrics_v1',
  fasting: 'chowhabit_fasting_v1',
  foods: 'chowhabit_foods_v1',
  preferences: 'chowhabit_preferences_v1',
  strengthTable: 'chowhabit_strength_table_v1',
  theme: 'chowhabit_theme_v1',
  legacyTheme: 'chowhabit_theme',
  accent: 'chowhabit_accent_v1',
  legacyAccent: 'dailytracker_accent',
  lang: 'dailytracker_lang',
  seedEnrich: 'dailytracker_seed_v2',
  freshReset: 'chowhabit_fresh_reset_v2',
  hpRecipesMerged: 'chowhabit_hp_recipes_v2',
  algerianRecipesMerged: 'chowhabit_alg_recipes_v3',
  algerianStreetRecipesMerged: 'dailytracker_alg_61_recipes_v1',
  recipeChat: 'chowhabit_recipe_chat_v1',
  myChefShowImages: 'chowhabit_my_chef_show_images_v1',
  logsShowQuickRepeat: 'chowhabit_logs_show_quick_repeat_v1',
  defaultThemeOrangeV1: 'dailytracker_default_theme_orange_v1',
} as const;

interface ModalState {
  goalsOpen: boolean;
  editingGoalSet: GoalSet | null;
  creatingGoalSet: boolean;
  logMealOpen: boolean;
  logMealDefaultType: MealType;
  quickLogOpen: boolean;
  logWorkoutOpen: boolean;
  habitModalOpen: boolean;
  editingHabit: Habit | null;
}

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  accentColor: AccentColor;
  setAccentColor: (color: AccentColor) => void;
  user: User | null;
  authLoading: boolean;
  authBusy: boolean;
  authError: string | null;
  profile: UserProfileData | null;
  cloudSynced: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateUserProfile: (updates: { displayName: string; bio: string }) => Promise<void>;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  tabResetCounts: Record<NavTab, number>;
  openGoalsScreen: () => void;
  goBackFromGoals: () => void;
  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  todayKey: string;
  state: AppPersistedState;
  modals: ModalState;
  openGoalsModal: (goalSet?: GoalSet | null, createNew?: boolean) => void;
  closeGoalsModal: () => void;
  openLogMealModal: (mealType?: MealType) => void;
  closeLogMealModal: () => void;
  openQuickLogModal: () => void;
  closeQuickLogModal: () => void;
  openLogWorkoutModal: () => void;
  closeLogWorkoutModal: () => void;
  openHabitModal: (habit?: Habit | null) => void;
  closeHabitModal: () => void;
  updateGoals: (goals: UserGoals) => void;
  goalSets: GoalSet[];
  activeGoalSetId: string;
  setActiveGoalSet: (id: string) => void;
  addGoalSet: (goalSet: Omit<GoalSet, 'id'>) => void;
  updateGoalSet: (id: string, updates: Omit<GoalSet, 'id'>) => void;
  deleteGoalSet: (id: string) => void;
  addMeal: (entry: Omit<MealEntry, 'id'>) => void;
  deleteMeal: (id: string) => void;
  addWorkout: (entry: Omit<WorkoutEntry, 'id'>) => void;
  deleteWorkout: (id: string) => void;
  adjustWater: (date: string, deltaMl: number) => void;
  adjustSleep: (date: string, deltaHours: number) => void;
  logWeight: (date: string, weightKg: number) => void;
  startFasting: (protocol: FastingProtocol, targetHours: number, startedAt?: number) => void;
  stopFasting: () => void;
  setFastingProtocol: (protocol: FastingProtocol, targetHours: number) => void;
  updateFastingStart: (startedAt: number) => void;
  toggleHabit: (date: string, habitId: string) => void;
  setHabitValue: (date: string, habitId: string, value: number) => void;
  addHabit: (habit: Omit<Habit, 'id' | 'createdAt'>) => void;
  updateHabit: (id: string, updates: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  addRecipe: (recipe: Omit<Recipe, 'id'>) => Recipe;
  updateRecipe: (id: string, updates: Partial<Omit<Recipe, 'id'>>) => void;
  toggleRecipeFavorite: (id: string) => void;
  deleteRecipe: (id: string) => void;
  logRecipeToMeal: (recipe: Recipe, date: string, mealType: MealType, servings?: number) => void;
  toggleFavoriteFood: (foodId: string) => void;
  addCustomFood: (food: Omit<FoodCatalogItem, 'id'>) => FoodCatalogItem;
  updateCustomFood: (foodId: string, updates: Partial<Omit<FoodCatalogItem, 'id'>>) => void;
  resetSampleData: () => void;
  resetDataKeepRecipes: () => void;
  updateStrengthCell: (rowId: string, dateKey: string, value: string) => void;
  addStrengthDate: (dateKey: string) => void;
  deleteStrengthDate: (dateKey: string) => void;
  markStrengthColumnRest: (dateKey: string) => void;
  addStrengthExercise: (muscleGroup: string, exerciseName: string) => void;
  deleteStrengthExercise: (rowId: string) => void;
  preferences: UserPreferences;
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  updatePreferencesAndSyncGoals: (updates: Partial<UserPreferences>) => void;
  syncNow: () => Promise<void>;
  resetNutritionGoals: () => void;
  clearSpecificData: (kind: 'meals' | 'workouts' | 'all') => void;
  importBackupData: (rawJson: string) => { ok: boolean; error?: string };
}

const DEFAULT_USER_PREFERENCES: UserPreferences = {
  gender: 'male',
  age: 24,
  heightCm: 178,
  weightKg: 74,
  dailySteps: 8000,
  goalMode: 'maintaining',
  unitPreference: 'metric',
  energyUnit: 'kcal',
  progressShape: 'circle',
  activityLevel: 'Lightly Active',
  language: 'en',
  streakNotifications: true,
  hydrationNotifications: true,
  privacyMode: false,
  includeStepsActivity: true,
};

const AppContext = createContext<AppContextValue | null>(null);

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === '') return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota / private-browsing storage errors
  }
}

function safeWriteString(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function normalizeIsoDate(dateStr: string | undefined, fallback?: string): string {
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    return dateStr.trim();
  }
  return fallback && /^\d{4}-\d{2}-\d{2}$/.test(fallback) ? fallback : toDateKey();
}

function clampDateToToday(dateStr: string | undefined, maxDateKey: string): string {
  const safeMax = normalizeIsoDate(maxDateKey, toDateKey());
  const normalized = normalizeIsoDate(dateStr, safeMax);
  return normalized > safeMax ? safeMax : normalized;
}

function persistThemeStorage(mode: ThemeMode): void {
  safeWriteString(STORAGE_KEYS.theme, mode);
  safeWriteString(STORAGE_KEYS.legacyTheme, mode);
}

function persistAccentStorage(color: AccentColor): void {
  safeWriteString(STORAGE_KEYS.accent, color);
  safeWriteString(STORAGE_KEYS.legacyAccent, color);
}

function persistAllStateSlices(next: AppPersistedState): void {
  safeWriteJson(STORAGE_KEYS.meals, next.meals);
  safeWriteJson(STORAGE_KEYS.habits, next.habits);
  safeWriteJson(STORAGE_KEYS.habitLogs, next.habitLogs);
  safeWriteJson(STORAGE_KEYS.recipes, next.recipes);
  safeWriteJson(STORAGE_KEYS.goals, {
    goals: next.goals,
    goalSets: next.goalSets ?? [],
    activeGoalSetId: next.activeGoalSetId ?? 'goal-default',
  });
  safeWriteJson(STORAGE_KEYS.workouts, next.workouts);
  safeWriteJson(STORAGE_KEYS.dailyMetrics, next.dailyMetrics);
  safeWriteJson(STORAGE_KEYS.fasting, next.fasting);
  safeWriteJson(STORAGE_KEYS.foods, {
    favoriteFoodIds: next.favoriteFoodIds,
    customFoods: next.customFoods,
  });
  safeWriteJson(STORAGE_KEYS.preferences, next.preferences ?? DEFAULT_USER_PREFERENCES);
  if (next.strengthTable) {
    safeWriteJson(STORAGE_KEYS.strengthTable, next.strengthTable);
  }
  safeWriteJson(STORAGE_KEYS.stateSnapshot, next);
}

function ensureDefaultOrangeThemeMigration(): boolean {
  try {
    if (localStorage.getItem(STORAGE_KEYS.defaultThemeOrangeV1) === '1') {
      return true;
    }
    safeWriteString(STORAGE_KEYS.defaultThemeOrangeV1, '1');
    persistThemeStorage('light');
    persistAccentStorage('orange');
    return false;
  } catch {
    return false;
  }
}

function loadInitialTheme(): ThemeMode {
  const alreadyMigrated = ensureDefaultOrangeThemeMigration();
  if (!alreadyMigrated) {
    return 'light';
  }
  try {
    const v1 = localStorage.getItem(STORAGE_KEYS.theme);
    if (v1 === 'dark' || v1 === 'light') return v1;
    const legacy = localStorage.getItem(STORAGE_KEYS.legacyTheme);
    if (legacy === 'dark' || legacy === 'light') {
      persistThemeStorage(legacy);
      return legacy;
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function loadInitialAccent(): AccentColor {
  const alreadyMigrated = ensureDefaultOrangeThemeMigration();
  if (!alreadyMigrated) {
    return 'orange';
  }
  try {
    const v1 = localStorage.getItem(STORAGE_KEYS.accent);
    if (v1) return normalizeAccentColor(v1, 'orange');
    const legacy = localStorage.getItem(STORAGE_KEYS.legacyAccent);
    if (legacy) {
      const normalized = normalizeAccentColor(legacy, 'orange');
      persistAccentStorage(normalized);
      return normalized;
    }
  } catch {
    // ignore
  }
  return 'orange';
}

function loadInitialState(): AppPersistedState {
  const todayKey = toDateKey();
  const defaults = createSeedState(todayKey);

  try {
    const legacySnapshot = safeReadJson<Partial<AppPersistedState>>(STORAGE_KEYS.stateSnapshot);
    const storedMeals = safeReadJson<unknown>(STORAGE_KEYS.meals);
    const storedHabits = safeReadJson<unknown>(STORAGE_KEYS.habits);
    const storedHabitLogs = safeReadJson<unknown>(STORAGE_KEYS.habitLogs);
    const storedRecipes = safeReadJson<unknown>(STORAGE_KEYS.recipes);
    const storedGoalsPack = safeReadJson<{
      goals?: UserGoals;
      goalSets?: GoalSet[];
      activeGoalSetId?: string;
    }>(STORAGE_KEYS.goals);
    const storedWorkouts = safeReadJson<unknown>(STORAGE_KEYS.workouts);
    const storedMetrics = safeReadJson<unknown>(STORAGE_KEYS.dailyMetrics);
    const storedFasting = safeReadJson<unknown>(STORAGE_KEYS.fasting);
    const storedFoods = safeReadJson<{
      favoriteFoodIds?: string[];
      customFoods?: FoodCatalogItem[];
    }>(STORAGE_KEYS.foods);
    const storedPrefs = safeReadJson<Partial<UserPreferences>>(STORAGE_KEYS.preferences);
    const storedStrengthTable = safeReadJson<StrengthTableState>(STORAGE_KEYS.strengthTable);

    const hasLegacy = Boolean(
      legacySnapshot &&
        legacySnapshot.goals &&
        Array.isArray(legacySnapshot.habits) &&
        Array.isArray(legacySnapshot.meals)
    );
    const hasVersioned =
      Array.isArray(storedMeals) ||
      Array.isArray(storedHabits) ||
      Array.isArray(storedRecipes) ||
      isPlainObject(storedGoalsPack?.goals) ||
      isPlainObject(storedStrengthTable);

    const freshResetDone = localStorage.getItem(STORAGE_KEYS.freshReset) === '1';
    const hpRecipesMerged = localStorage.getItem(STORAGE_KEYS.hpRecipesMerged) === '1';
    const algerianMerged = localStorage.getItem(STORAGE_KEYS.algerianRecipesMerged) === '1';
    const alg61Merged = localStorage.getItem(STORAGE_KEYS.algerianStreetRecipesMerged) === '1';

    if (hasVersioned || hasLegacy) {
      const alreadyEnriched = localStorage.getItem(STORAGE_KEYS.seedEnrich) === '1';
      const defaultGoalSets = defaults.goalSets ?? [];

      let nextMeals: MealEntry[] = Array.isArray(storedMeals)
        ? (storedMeals as MealEntry[])
        : Array.isArray(legacySnapshot?.meals)
        ? legacySnapshot.meals
        : [];

      const nextHabits: Habit[] = Array.isArray(storedHabits)
        ? (storedHabits as Habit[])
        : Array.isArray(legacySnapshot?.habits)
        ? legacySnapshot.habits
        : defaults.habits;

      let nextHabitLogs = isPlainObject(storedHabitLogs)
        ? (storedHabitLogs as AppPersistedState['habitLogs'])
        : isPlainObject(legacySnapshot?.habitLogs)
        ? legacySnapshot.habitLogs
        : {};

      let nextRecipes: Recipe[] = Array.isArray(storedRecipes)
        ? (storedRecipes as Recipe[])
        : Array.isArray(legacySnapshot?.recipes)
        ? legacySnapshot.recipes
        : defaults.recipes;

      const nextGoals: UserGoals = isPlainObject(storedGoalsPack?.goals)
        ? (storedGoalsPack.goals as UserGoals)
        : isPlainObject(legacySnapshot?.goals)
        ? legacySnapshot.goals
        : defaults.goals;

      let nextGoalSets: GoalSet[] =
        Array.isArray(storedGoalsPack?.goalSets) && storedGoalsPack.goalSets.length > 0
          ? storedGoalsPack.goalSets
          : Array.isArray(legacySnapshot?.goalSets) && legacySnapshot.goalSets.length > 0
          ? legacySnapshot.goalSets
          : defaultGoalSets;

      const nextActiveGoalSetId =
        typeof storedGoalsPack?.activeGoalSetId === 'string' && storedGoalsPack.activeGoalSetId
          ? storedGoalsPack.activeGoalSetId
          : typeof legacySnapshot?.activeGoalSetId === 'string' && legacySnapshot.activeGoalSetId
          ? legacySnapshot.activeGoalSetId
          : defaults.activeGoalSetId;

      let nextWorkouts: WorkoutEntry[] = Array.isArray(storedWorkouts)
        ? (storedWorkouts as WorkoutEntry[])
        : Array.isArray(legacySnapshot?.workouts)
        ? legacySnapshot.workouts
        : [];

      let nextMetrics = isPlainObject(storedMetrics)
        ? (storedMetrics as AppPersistedState['dailyMetrics'])
        : isPlainObject(legacySnapshot?.dailyMetrics)
        ? legacySnapshot.dailyMetrics
        : {};

      let nextFasting: AppPersistedState['fasting'] = isPlainObject(storedFasting)
        ? { ...defaults.fasting, ...(storedFasting as unknown as Partial<AppPersistedState['fasting']>) }
        : isPlainObject(legacySnapshot?.fasting)
        ? { ...defaults.fasting, ...legacySnapshot.fasting }
        : { ...defaults.fasting, active: false, startedAt: null, completedCount: 0 };

      const nextFavoriteFoodIds = Array.isArray(storedFoods?.favoriteFoodIds)
        ? storedFoods.favoriteFoodIds
        : Array.isArray(legacySnapshot?.favoriteFoodIds)
        ? legacySnapshot.favoriteFoodIds
        : defaults.favoriteFoodIds;

      let nextCustomFoods: FoodCatalogItem[] = Array.isArray(storedFoods?.customFoods)
        ? storedFoods.customFoods
        : Array.isArray(legacySnapshot?.customFoods)
        ? legacySnapshot.customFoods
        : defaults.customFoods;

      const nextPreferences: UserPreferences = {
        ...DEFAULT_USER_PREFERENCES,
        ...(isPlainObject(legacySnapshot?.preferences) ? legacySnapshot.preferences : {}),
        ...(isPlainObject(storedPrefs) ? storedPrefs : {}),
      };

      let nextStrengthTable: StrengthTableState =
        isPlainObject(storedStrengthTable) && Array.isArray(storedStrengthTable.rows)
          ? storedStrengthTable
          : isPlainObject(legacySnapshot?.strengthTable) &&
            Array.isArray(legacySnapshot.strengthTable.rows)
          ? legacySnapshot.strengthTable
          : createDefaultStrengthTable([todayKey]);

      if (!alreadyEnriched) {
        nextRecipes = mergeRecipesWithoutDuplicates(nextRecipes, defaults.recipes);

        const existingCustomIds = new Set(nextCustomFoods.map((f) => f.id));
        nextCustomFoods = [
          ...nextCustomFoods,
          ...defaults.customFoods.filter((f) => !existingCustomIds.has(f.id)),
        ];

        const existingGoalIds = new Set(nextGoalSets.map((g) => g.id));
        nextGoalSets = [
          ...nextGoalSets,
          ...defaultGoalSets.filter((g) => !existingGoalIds.has(g.id)),
        ];

        safeWriteString(STORAGE_KEYS.seedEnrich, '1');
      }

      // Merge the 7 high-protein muscle-building recipes without deleting/duplicating existing recipes
      if (!hpRecipesMerged || !freshResetDone) {
        nextRecipes = mergeRecipesWithoutDuplicates(nextRecipes, HIGH_PROTEIN_RECIPES);
        safeWriteString(STORAGE_KEYS.hpRecipesMerged, '1');
      }

      // Merge Algerian fast food, sandwich, and street classics without deleting/duplicating existing recipes
      if (!algerianMerged || !freshResetDone) {
        nextRecipes = mergeRecipesWithoutDuplicates(nextRecipes, ALGERIAN_RECIPES);
        safeWriteString(STORAGE_KEYS.algerianRecipesMerged, '1');
      }

      // Non-destructively merge the 61 Algerian street food, bakery & traditional dishes into My Recipes
      if (!alg61Merged || !freshResetDone) {
        nextRecipes = mergeRecipesWithoutDuplicates(nextRecipes, ALGERIAN_STREET_RECIPES);
        safeWriteString(STORAGE_KEYS.algerianStreetRecipesMerged, '1');
      }

      // One-time fresh start reset (clears logs, streaks, metrics, workouts, fasting counts & table cells; preserves recipes & goals)
      if (!freshResetDone) {
        nextMeals = [];
        nextWorkouts = [];
        nextMetrics = {};
        nextHabitLogs = {};
        nextFasting = {
          active: false,
          protocol: nextFasting.protocol || '16:8',
          targetHours: nextFasting.targetHours || 16,
          startedAt: null,
          completedCount: 0,
        };
        nextStrengthTable = resetStrengthTableCells(nextStrengthTable, todayKey);
        safeWriteString(STORAGE_KEYS.freshReset, '1');
      }

      const assembled: AppPersistedState = {
        ...defaults,
        goals: nextGoals,
        goalSets: nextGoalSets,
        activeGoalSetId: nextActiveGoalSetId,
        meals: nextMeals,
        workouts: nextWorkouts,
        dailyMetrics: nextMetrics,
        fasting: nextFasting,
        habits: nextHabits,
        habitLogs: nextHabitLogs,
        recipes: nextRecipes,
        strengthTable: nextStrengthTable,
        favoriteFoodIds: nextFavoriteFoodIds,
        customFoods: nextCustomFoods,
        preferences: nextPreferences,
      };

      if (!hasVersioned || !alreadyEnriched || !freshResetDone || !hpRecipesMerged || !algerianMerged || !alg61Merged) {
        persistAllStateSlices(assembled);
      }

      return assembled;
    }
  } catch {
    // fallback to fresh start seed below only if storage had no valid data
  }

  safeWriteString(STORAGE_KEYS.seedEnrich, '1');
  safeWriteString(STORAGE_KEYS.freshReset, '1');
  safeWriteString(STORAGE_KEYS.hpRecipesMerged, '1');
  safeWriteString(STORAGE_KEYS.algerianRecipesMerged, '1');
  safeWriteString(STORAGE_KEYS.algerianStreetRecipesMerged, '1');
  const seeded: AppPersistedState = {
    ...defaults,
    meals: [],
    workouts: [],
    dailyMetrics: {},
    habitLogs: {},
    fasting: {
      active: false,
      protocol: '16:8',
      targetHours: 16,
      startedAt: null,
      completedCount: 0,
    },
    strengthTable: createDefaultStrengthTable([todayKey]),
    recipes: mergeRecipesWithoutDuplicates(
      mergeRecipesWithoutDuplicates(
        mergeRecipesWithoutDuplicates(defaults.recipes, HIGH_PROTEIN_RECIPES),
        ALGERIAN_RECIPES
      ),
      ALGERIAN_STREET_RECIPES
    ),
    preferences: DEFAULT_USER_PREFERENCES,
  };
  persistAllStateSlices(seeded);
  return seeded;
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(val) ? val : min));
}

function sanitizeGoalPayload(uid: string, goals: UserGoals) {
  return {
    uid,
    goalName: (goals.goalName || 'My First Goals').trim().slice(0, 80) || 'My First Goals',
    calories: Math.round(clamp(goals.calories, 500, 10000)),
    protein: Math.round(clamp(goals.protein, 0, 1000)),
    carbs: Math.round(clamp(goals.carbs, 0, 2000)),
    fat: Math.round(clamp(goals.fat, 0, 1000)),
    waterMl: Math.round(clamp(goals.waterMl, 250, 15000)),
    sleepHours: clamp(goals.sleepHours, 1, 24),
    targetWeightKg: clamp(goals.targetWeightKg, 20, 400),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeMealPayload(uid: string, meal: MealEntry) {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(meal.date) ? meal.date : toDateKey();
  return {
    uid,
    date: safeDate,
    mealType: meal.mealType,
    name: (meal.name || 'Meal').trim().slice(0, 160) || 'Meal',
    servingLabel: (meal.servingLabel || '1 serving').trim().slice(0, 80) || '1 serving',
    servings: clamp(meal.servings || 1, 0.1, 50),
    calories: Math.round(clamp(meal.nutrients.calories, 0, 20000)),
    protein: Math.round(clamp(meal.nutrients.protein, 0, 2000) * 10) / 10,
    carbs: Math.round(clamp(meal.nutrients.carbs, 0, 3000) * 10) / 10,
    fat: Math.round(clamp(meal.nutrients.fat, 0, 2000) * 10) / 10,
    loggedAt: (meal.loggedAt || '12:00').slice(0, 10) || '12:00',
    createdAt: serverTimestamp(),
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [todayKey, setTodayKey] = useState<string>(() => toDateKey());
  const [theme, setThemeState] = useState<ThemeMode>(loadInitialTheme);
  const [accentColor, setAccentColorState] = useState<AccentColor>(loadInitialAccent);
  const [activeTab, setActiveTabState] = useState<NavTab>('overview');
  const [previousTab, setPreviousTab] = useState<NavTab>('overview');
  const [tabResetCounts, setTabResetCounts] = useState<Record<NavTab, number>>({
    overview: 0,
    logs: 0,
    progress: 0,
    recipes: 0,
    habits: 0,
    profile: 0,
    goals: 0,
  });
  const [selectedDate, setSelectedDateState] = useState<string>(() => toDateKey());
  const setSelectedDate = useCallback(
    (dateKey: string) => {
      setSelectedDateState(clampDateToToday(dateKey, todayKey));
    },
    [todayKey]
  );
  const [state, setState] = useState<AppPersistedState>(loadInitialState);

  const stateRef = useRef<AppPersistedState>(state);
  stateRef.current = state;

  const commitState = useCallback(
    (updater: (prev: AppPersistedState) => AppPersistedState): AppPersistedState => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      persistAllStateSlices(next);
      setState(next);
      return next;
    },
    []
  );

  const setActiveTab = useCallback((tab: NavTab) => {
    setActiveTabState((curr) => {
      if (curr === tab) {
        setTabResetCounts((prev) => ({ ...prev, [tab]: prev[tab] + 1 }));
      }
      if (tab === 'goals' && curr !== 'goals') {
        setPreviousTab(curr);
      }
      return tab;
    });
  }, []);

  const openGoalsScreen = useCallback(() => {
    setActiveTabState((curr) => {
      if (curr !== 'goals') {
        setPreviousTab(curr);
      }
      return 'goals';
    });
  }, []);

  const goBackFromGoals = useCallback(() => {
    setActiveTabState(previousTab === 'goals' ? 'overview' : previousTab);
  }, [previousTab]);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);

  const profileReadyUidRef = useRef<string | null>(null);
  const latestGoalsRef = useRef<UserGoals>(state.goals);
  latestGoalsRef.current = state.goals;
  const latestThemeRef = useRef<ThemeMode>(theme);
  latestThemeRef.current = theme;
  const latestAccentRef = useRef<AccentColor>(accentColor);
  latestAccentRef.current = accentColor;

  const [modals, setModals] = useState<ModalState>({
    goalsOpen: false,
    editingGoalSet: null,
    creatingGoalSet: false,
    logMealOpen: false,
    logMealDefaultType: 'lunch',
    quickLogOpen: false,
    logWorkoutOpen: false,
    habitModalOpen: false,
    editingHabit: null,
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeMeta = document.getElementById('theme-color-meta');
    if (themeMeta) {
      themeMeta.setAttribute('content', theme === 'dark' ? '#111317' : '#F8FAFC');
    }
    persistThemeStorage(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accentColor);
    persistAccentStorage(accentColor);
  }, [accentColor]);

  const activeLanguage: AppLanguage = state.preferences?.language === 'ar' ? 'ar' : 'en';
  useEffect(() => {
    const root = document.documentElement;
    root.lang = activeLanguage;
    root.dir = activeLanguage === 'ar' ? 'rtl' : 'ltr';
    safeWriteString(STORAGE_KEYS.lang, activeLanguage);
  }, [activeLanguage]);

  useEffect(() => {
    persistAllStateSlices(state);
  }, [state]);

  // Flush state on Safari pagehide/visibilitychange and roll over todayKey cleanly at midnight
  useEffect(() => {
    const checkDateRollover = () => {
      const freshToday = toDateKey();
      setTodayKey((prevToday) => {
        if (prevToday !== freshToday) {
          setSelectedDateState((prevSelected) =>
            prevSelected === prevToday || prevSelected > freshToday ? freshToday : prevSelected
          );
          return freshToday;
        }
        return prevToday;
      });
    };

    const flushStorage = () => {
      persistAllStateSlices(stateRef.current);
      persistThemeStorage(latestThemeRef.current);
      persistAccentStorage(latestAccentRef.current);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushStorage();
      } else {
        checkDateRollover();
      }
    };

    window.addEventListener('pagehide', flushStorage);
    window.addEventListener('beforeunload', flushStorage);
    window.addEventListener('focus', checkDateRollover);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const intervalId = window.setInterval(checkDateRollover, 60_000);

    return () => {
      window.removeEventListener('pagehide', flushStorage);
      window.removeEventListener('beforeunload', flushStorage);
      window.removeEventListener('focus', checkDateRollover);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, []);

  // Listen for Firebase Auth & sync Firestore profile, goals, and meals
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubGoals: (() => void) | null = null;
    let unsubMeals: (() => void) | null = null;
    let cancelled = false;

    const cleanupSubs = () => {
      unsubProfile?.();
      unsubGoals?.();
      unsubMeals?.();
      unsubProfile = null;
      unsubGoals = null;
      unsubMeals = null;
    };

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      cleanupSubs();
      profileReadyUidRef.current = null;
      setCloudSynced(false);

      if (!firebaseUser || !firebaseUser.emailVerified || !firebaseUser.email) {
        setUser(null);
        setProfile(null);
        setAuthLoading(false);
        return;
      }

      setUser(firebaseUser);
      const uid = firebaseUser.uid;
      const userPath = `users/${uid}`;
      const userDocRef = doc(db, 'users', uid);

      try {
        const snap = await getDoc(userDocRef);
        if (cancelled) return;

        if (!snap.exists()) {
          const initialName =
            (firebaseUser.displayName || firebaseUser.email.split('@')[0] || 'DailyTracker User')
              .trim()
              .slice(0, 100);
          const photo =
            firebaseUser.photoURL && firebaseUser.photoURL.length <= 1000
              ? firebaseUser.photoURL
              : undefined;

          await setDoc(userDocRef, {
            uid,
            displayName: initialName,
            email: firebaseUser.email.slice(0, 200),
            ...(photo ? { photoURL: photo } : {}),
            bio: '',
            accentColor: latestAccentRef.current,
            themeMode: latestThemeRef.current,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        setAuthLoading(false);
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }

      if (cancelled) return;
      profileReadyUidRef.current = uid;
      setAuthLoading(false);

      unsubProfile = onSnapshot(
        userDocRef,
        (docSnap) => {
          if (!docSnap.exists()) return;
          const data = docSnap.data();
          const nextAccent: AccentColor = data.accentColor
            ? normalizeAccentColor(data.accentColor, latestAccentRef.current)
            : latestAccentRef.current;
          const nextTheme: ThemeMode =
            data.themeMode === 'dark' || data.themeMode === 'light'
              ? data.themeMode
              : latestThemeRef.current;

          setProfile({
            uid,
            displayName: String(data.displayName || 'DailyTracker User'),
            email: String(data.email || firebaseUser.email || ''),
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
            bio: typeof data.bio === 'string' ? data.bio : '',
            accentColor: nextAccent,
            themeMode: nextTheme,
          });
          setAccentColorState(nextAccent);
          latestAccentRef.current = nextAccent;
          persistAccentStorage(nextAccent);
          setThemeState(nextTheme);
          latestThemeRef.current = nextTheme;
          persistThemeStorage(nextTheme);
          setCloudSynced(true);
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, userPath);
        }
      );

      const goalsPath = `users/${uid}/goals/current`;
      const goalsRef = doc(db, 'users', uid, 'goals', 'current');
      unsubGoals = onSnapshot(
        goalsRef,
        async (goalSnap) => {
          if (!goalSnap.exists()) {
            try {
              await setDoc(goalsRef, sanitizeGoalPayload(uid, latestGoalsRef.current));
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, goalsPath);
            }
            return;
          }
          const data = goalSnap.data();
          commitState((prev) => ({
            ...prev,
            goals: {
              ...prev.goals,
              goalName: typeof data.goalName === 'string' ? data.goalName : prev.goals.goalName,
              calories: typeof data.calories === 'number' ? data.calories : prev.goals.calories,
              protein: typeof data.protein === 'number' ? data.protein : prev.goals.protein,
              carbs: typeof data.carbs === 'number' ? data.carbs : prev.goals.carbs,
              fat: typeof data.fat === 'number' ? data.fat : prev.goals.fat,
              waterMl: typeof data.waterMl === 'number' ? data.waterMl : prev.goals.waterMl,
              sleepHours:
                typeof data.sleepHours === 'number' ? data.sleepHours : prev.goals.sleepHours,
              targetWeightKg:
                typeof data.targetWeightKg === 'number'
                  ? data.targetWeightKg
                  : prev.goals.targetWeightKg,
            },
          }));
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, goalsPath);
        }
      );

      const mealsPath = `users/${uid}/meals`;
      const mealsQuery = query(
        collection(db, 'users', uid, 'meals'),
        where('uid', '==', uid),
        limit(200)
      );
      unsubMeals = onSnapshot(
        mealsQuery,
        (snapshot) => {
          if (snapshot.empty) return;
          const sortedDocs = [...snapshot.docs].sort((a, b) => {
            const aData = a.data();
            const bData = b.data();
            const aMs =
              typeof aData.createdAt?.toMillis === 'function' ? aData.createdAt.toMillis() : 0;
            const bMs =
              typeof bData.createdAt?.toMillis === 'function' ? bData.createdAt.toMillis() : 0;
            if (bMs !== aMs) return bMs - aMs;
            const aKey = `${aData.date || ''}_${aData.loggedAt || ''}`;
            const bKey = `${bData.date || ''}_${bData.loggedAt || ''}`;
            return bKey.localeCompare(aKey);
          });

          commitState((prev) => {
            const prevById = new Map(prev.meals.map((item) => [item.id, item]));
            const cloudMeals: MealEntry[] = sortedDocs.map((d) => {
              const m = d.data();
              const existing = prevById.get(d.id);
              return {
                id: d.id,
                date: typeof m.date === 'string' ? m.date : toDateKey(),
                mealType: (m.mealType as MealType) || 'lunch',
                name: typeof m.name === 'string' ? m.name : 'Meal',
                servingLabel: typeof m.servingLabel === 'string' ? m.servingLabel : '1 serving',
                servings: typeof m.servings === 'number' ? m.servings : 1,
                loggedAt: typeof m.loggedAt === 'string' ? m.loggedAt : '12:00',
                nutrients: {
                  calories: Number(m.calories) || 0,
                  protein: Number(m.protein) || 0,
                  carbs: Number(m.carbs) || 0,
                  fat: Number(m.fat) || 0,
                  sugar: existing?.nutrients.sugar ?? 0,
                  sodium: existing?.nutrients.sodium ?? 0,
                  fiber: existing?.nutrients.fiber ?? 0,
                  saturatedFat: existing?.nutrients.saturatedFat ?? 0,
                  unsaturatedFat: existing?.nutrients.unsaturatedFat ?? 0,
                },
              };
            });
            const cloudIds = new Set(cloudMeals.map((m) => m.id));
            const localOnly = prev.meals.filter((m) => !cloudIds.has(m.id));
            return {
              ...prev,
              meals: [...cloudMeals, ...localOnly],
            };
          });
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, mealsPath);
        }
      );
    });

    return () => {
      cancelled = true;
      cleanupSubs();
      unsubAuth();
    };
  }, [commitState]);

  const syncUserPrefs = useCallback(
    async (partial: { accentColor?: AccentColor; themeMode?: ThemeMode }) => {
      const uid = profileReadyUidRef.current;
      if (!uid || !auth.currentUser?.emailVerified) return;
      const path = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          ...partial,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    []
  );

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      latestThemeRef.current = mode;
      persistThemeStorage(mode);
      setThemeState(mode);
      void syncUserPrefs({ themeMode: mode });
    },
    [syncUserPrefs]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = latestThemeRef.current === 'dark' ? 'light' : 'dark';
    latestThemeRef.current = next;
    persistThemeStorage(next);
    setThemeState(next);
    void syncUserPrefs({ themeMode: next });
  }, [syncUserPrefs]);

  const setAccentColor = useCallback(
    (color: AccentColor) => {
      latestAccentRef.current = color;
      persistAccentStorage(color);
      setAccentColorState(color);
      void syncUserPrefs({ accentColor: color });
    },
    [syncUserPrefs]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user') && !msg.includes('cancelled-popup-request')) {
        setAuthError(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setProfile(null);
      setCloudSynced(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to sign out.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const updateUserProfile = useCallback(
    async ({ displayName, bio }: { displayName: string; bio: string }) => {
      const safeName = displayName.trim().slice(0, 100);
      const safeBio = bio.trim().slice(0, 300);

      commitState((prev) => ({
        ...prev,
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          ...(prev.preferences ?? {}),
          ...(safeName ? { displayName: safeName } : {}),
          bio: safeBio,
        },
      }));

      const uid = profileReadyUidRef.current;
      if (!uid || !auth.currentUser?.emailVerified || !safeName) return;
      const path = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          displayName: safeName,
          bio: safeBio,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [commitState]
  );

  const openGoalsModal = useCallback((goalSet: GoalSet | null = null, createNew = false) => {
    setModals((m) => ({
      ...m,
      goalsOpen: true,
      editingGoalSet: goalSet,
      creatingGoalSet: createNew,
    }));
  }, []);
  const closeGoalsModal = useCallback(
    () => setModals((m) => ({ ...m, goalsOpen: false, editingGoalSet: null, creatingGoalSet: false })),
    []
  );

  const openLogMealModal = useCallback((mealType: MealType = 'lunch') => {
    setModals((m) => ({ ...m, logMealOpen: true, logMealDefaultType: mealType }));
  }, []);
  const closeLogMealModal = useCallback(() => setModals((m) => ({ ...m, logMealOpen: false })), []);

  const openQuickLogModal = useCallback(() => setModals((m) => ({ ...m, quickLogOpen: true })), []);
  const closeQuickLogModal = useCallback(() => setModals((m) => ({ ...m, quickLogOpen: false })), []);

  const openLogWorkoutModal = useCallback(() => setModals((m) => ({ ...m, logWorkoutOpen: true })), []);
  const closeLogWorkoutModal = useCallback(() => setModals((m) => ({ ...m, logWorkoutOpen: false })), []);

  const openHabitModal = useCallback((habit: Habit | null = null) => {
    setModals((m) => ({ ...m, habitModalOpen: true, editingHabit: habit }));
  }, []);
  const closeHabitModal = useCallback(() => {
    setModals((m) => ({ ...m, habitModalOpen: false, editingHabit: null }));
  }, []);

  const defaultTargetDate = useMemo(() => addDays(todayKey, 90), [todayKey]);

  const goalSets = useMemo<GoalSet[]>(() => {
    if (Array.isArray(state.goalSets) && state.goalSets.length > 0) {
      return state.goalSets;
    }
    return [
      {
        ...state.goals,
        id: state.activeGoalSetId || 'goal-default',
        targetDate: state.goals.targetDate || defaultTargetDate,
      },
    ];
  }, [state.goalSets, state.goals, state.activeGoalSetId, defaultTargetDate]);

  const activeGoalSetId = useMemo(() => {
    const id = state.activeGoalSetId;
    if (id && goalSets.some((g) => g.id === id)) return id;
    return goalSets[0].id;
  }, [state.activeGoalSetId, goalSets]);

  const syncGoalsToCloud = useCallback((goals: UserGoals) => {
    const uid = profileReadyUidRef.current;
    if (uid && auth.currentUser?.emailVerified) {
      const path = `users/${uid}/goals/current`;
      void setDoc(doc(db, 'users', uid, 'goals', 'current'), sanitizeGoalPayload(uid, goals)).catch(
        (err) => handleFirestoreError(err, OperationType.WRITE, path)
      );
    }
  }, []);

  const updateGoals = useCallback(
    (goals: UserGoals) => {
      commitState((prev) => {
        const currentSets =
          Array.isArray(prev.goalSets) && prev.goalSets.length > 0
            ? prev.goalSets
            : [
                {
                  ...prev.goals,
                  id: prev.activeGoalSetId || 'goal-default',
                  targetDate: prev.goals.targetDate || defaultTargetDate,
                },
              ];
        const targetId =
          prev.activeGoalSetId && currentSets.some((g) => g.id === prev.activeGoalSetId)
            ? prev.activeGoalSetId
            : currentSets[0].id;
        return {
          ...prev,
          goals,
          activeGoalSetId: targetId,
          goalSets: currentSets.map((gs) =>
            gs.id === targetId
              ? { ...goals, id: targetId, targetDate: goals.targetDate || gs.targetDate }
              : gs
          ),
        };
      });
      syncGoalsToCloud(goals);
    },
    [commitState, defaultTargetDate, syncGoalsToCloud]
  );

  const setActiveGoalSet = useCallback(
    (id: string) => {
      let chosen: GoalSet | undefined;
      commitState((prev) => {
        const sets =
          Array.isArray(prev.goalSets) && prev.goalSets.length > 0
            ? prev.goalSets
            : [
                {
                  ...prev.goals,
                  id: prev.activeGoalSetId || 'goal-default',
                  targetDate: prev.goals.targetDate || defaultTargetDate,
                },
              ];
        chosen = sets.find((g) => g.id === id);
        if (!chosen) return prev;
        const { id: _ignored, ...goalsPayload } = chosen;
        return {
          ...prev,
          activeGoalSetId: id,
          goalSets: sets,
          goals: goalsPayload,
        };
      });
      if (chosen) {
        const { id: _ignored, ...goalsPayload } = chosen;
        syncGoalsToCloud(goalsPayload);
      }
    },
    [commitState, defaultTargetDate, syncGoalsToCloud]
  );

  const addGoalSet = useCallback(
    (goalSet: Omit<GoalSet, 'id'>) => {
      const newSet: GoalSet = { ...goalSet, id: createId('goal') };
      commitState((prev) => {
        const currentSets =
          Array.isArray(prev.goalSets) && prev.goalSets.length > 0
            ? prev.goalSets
            : [
                {
                  ...prev.goals,
                  id: prev.activeGoalSetId || 'goal-default',
                  targetDate: prev.goals.targetDate || defaultTargetDate,
                },
              ];
        const { id: _ignored, ...goalsPayload } = newSet;
        return {
          ...prev,
          goalSets: [newSet, ...currentSets],
          activeGoalSetId: newSet.id,
          goals: goalsPayload,
        };
      });
      const { id: _ignored, ...goalsPayload } = newSet;
      syncGoalsToCloud(goalsPayload);
    },
    [commitState, defaultTargetDate, syncGoalsToCloud]
  );

  const updateGoalSet = useCallback(
    (id: string, updates: Omit<GoalSet, 'id'>) => {
      let updatedActive = false;
      commitState((prev) => {
        const currentSets =
          Array.isArray(prev.goalSets) && prev.goalSets.length > 0
            ? prev.goalSets
            : [
                {
                  ...prev.goals,
                  id: prev.activeGoalSetId || 'goal-default',
                  targetDate: prev.goals.targetDate || defaultTargetDate,
                },
              ];
        const activeId =
          prev.activeGoalSetId && currentSets.some((g) => g.id === prev.activeGoalSetId)
            ? prev.activeGoalSetId
            : currentSets[0].id;
        updatedActive = activeId === id;
        const nextSets = currentSets.map((gs) => (gs.id === id ? { ...updates, id } : gs));
        return {
          ...prev,
          goalSets: nextSets,
          goals: updatedActive ? { ...updates } : prev.goals,
        };
      });
      if (updatedActive) {
        syncGoalsToCloud(updates);
      }
    },
    [commitState, defaultTargetDate, syncGoalsToCloud]
  );

  const deleteGoalSet = useCallback(
    (id: string) => {
      let fallbackGoals: UserGoals | null = null;
      commitState((prev) => {
        const currentSets =
          Array.isArray(prev.goalSets) && prev.goalSets.length > 0
            ? prev.goalSets
            : [
                {
                  ...prev.goals,
                  id: prev.activeGoalSetId || 'goal-default',
                  targetDate: prev.goals.targetDate || defaultTargetDate,
                },
              ];
        if (currentSets.length <= 1) return prev;
        const remaining = currentSets.filter((gs) => gs.id !== id);
        const wasActive = prev.activeGoalSetId === id;
        const nextActive = wasActive
          ? remaining[0]
          : remaining.find((g) => g.id === prev.activeGoalSetId) || remaining[0];
        const { id: _ignored, ...goalsPayload } = nextActive;
        if (wasActive) {
          fallbackGoals = goalsPayload;
        }
        return {
          ...prev,
          goalSets: remaining,
          activeGoalSetId: nextActive.id,
          goals: wasActive ? goalsPayload : prev.goals,
        };
      });
      if (fallbackGoals) {
        syncGoalsToCloud(fallbackGoals);
      }
    },
    [commitState, defaultTargetDate, syncGoalsToCloud]
  );

  const addMeal = useCallback(
    (entry: Omit<MealEntry, 'id'>) => {
      const safeDate = clampDateToToday(entry.date, todayKey);
      const newMeal: MealEntry = { ...entry, date: safeDate, id: createId('meal') };
      commitState((prev) => ({
        ...prev,
        meals: [newMeal, ...prev.meals],
      }));
      const uid = profileReadyUidRef.current;
      if (uid && auth.currentUser?.emailVerified) {
        const path = `users/${uid}/meals/${newMeal.id}`;
        void setDoc(doc(db, 'users', uid, 'meals', newMeal.id), sanitizeMealPayload(uid, newMeal)).catch(
          (err) => handleFirestoreError(err, OperationType.CREATE, path)
        );
      }
    },
    [commitState, todayKey]
  );

  const deleteMeal = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        meals: prev.meals.filter((m) => m.id !== id),
      }));
      const uid = profileReadyUidRef.current;
      if (uid && auth.currentUser?.emailVerified && /^[a-zA-Z0-9_\-]+$/.test(id)) {
        const path = `users/${uid}/meals/${id}`;
        void deleteDoc(doc(db, 'users', uid, 'meals', id)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, path)
        );
      }
    },
    [commitState]
  );

  const addWorkout = useCallback(
    (entry: Omit<WorkoutEntry, 'id'>) => {
      const safeDate = clampDateToToday(entry.date, todayKey);
      commitState((prev) => ({
        ...prev,
        workouts: [{ ...entry, date: safeDate, id: createId('wo') }, ...prev.workouts],
      }));
    },
    [commitState, todayKey]
  );

  const deleteWorkout = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        workouts: prev.workouts.filter((w) => w.id !== id),
      }));
    },
    [commitState]
  );

  const adjustWater = useCallback(
    (date: string, deltaMl: number) => {
      const safeDate = clampDateToToday(date, todayKey);
      commitState((prev) => {
        const current: DailyMetrics = prev.dailyMetrics[safeDate] ?? { waterMl: 0, sleepHours: 0 };
        const nextWater = Math.max(0, Math.min(10000, current.waterMl + deltaMl));
        return {
          ...prev,
          dailyMetrics: {
            ...prev.dailyMetrics,
            [safeDate]: { ...current, waterMl: nextWater },
          },
        };
      });
    },
    [commitState, todayKey]
  );

  const adjustSleep = useCallback(
    (date: string, deltaHours: number) => {
      const safeDate = clampDateToToday(date, todayKey);
      commitState((prev) => {
        const current: DailyMetrics = prev.dailyMetrics[safeDate] ?? { waterMl: 0, sleepHours: 0 };
        const nextSleep = Math.max(0, Math.min(24, Math.round((current.sleepHours + deltaHours) * 2) / 2));
        return {
          ...prev,
          dailyMetrics: {
            ...prev.dailyMetrics,
            [safeDate]: { ...current, sleepHours: nextSleep },
          },
        };
      });
    },
    [commitState, todayKey]
  );

  const logWeight = useCallback(
    (date: string, weightKg: number) => {
      const safeDate = clampDateToToday(date, todayKey);
      commitState((prev) => {
        const current: DailyMetrics = prev.dailyMetrics[safeDate] ?? { waterMl: 0, sleepHours: 0 };
        return {
          ...prev,
          dailyMetrics: {
            ...prev.dailyMetrics,
            [safeDate]: { ...current, weightKg: Math.round(weightKg * 10) / 10 },
          },
        };
      });
    },
    [commitState, todayKey]
  );

  const startFasting = useCallback(
    (protocol: FastingProtocol, targetHours: number, startedAt?: number) => {
      commitState((prev) => ({
        ...prev,
        fasting: {
          ...prev.fasting,
          active: true,
          protocol,
          targetHours,
          startedAt: startedAt ?? Date.now(),
        },
      }));
    },
    [commitState]
  );

  const stopFasting = useCallback(() => {
    commitState((prev) => {
      const elapsedHours = prev.fasting.startedAt
        ? (Date.now() - prev.fasting.startedAt) / 3600000
        : 0;
      const completed = elapsedHours >= prev.fasting.targetHours * 0.5 ? 1 : 0;
      return {
        ...prev,
        fasting: {
          ...prev.fasting,
          active: false,
          startedAt: null,
          completedCount: prev.fasting.completedCount + completed,
        },
      };
    });
  }, [commitState]);

  const setFastingProtocol = useCallback(
    (protocol: FastingProtocol, targetHours: number) => {
      commitState((prev) => ({
        ...prev,
        fasting: {
          ...prev.fasting,
          protocol,
          targetHours,
        },
      }));
    },
    [commitState]
  );

  const updateFastingStart = useCallback(
    (startedAt: number) => {
      commitState((prev) => ({
        ...prev,
        fasting: {
          ...prev.fasting,
          startedAt,
        },
      }));
    },
    [commitState]
  );

  const toggleHabit = useCallback(
    (date: string, habitId: string) => {
      const safeDate = clampDateToToday(date, todayKey);
      commitState((prev) => {
        const habit = prev.habits.find((h) => h.id === habitId);
        if (!habit) return prev;
        const dayMap = prev.habitLogs[safeDate] ?? {};
        const currentVal = dayMap[habitId] ?? 0;
        let nextVal = 0;
        if (habit.type === 'boolean') {
          nextVal = currentVal >= 1 ? 0 : 1;
        } else {
          nextVal = currentVal >= habit.targetValue ? 0 : habit.targetValue;
        }
        return {
          ...prev,
          habitLogs: {
            ...prev.habitLogs,
            [safeDate]: {
              ...dayMap,
              [habitId]: nextVal,
            },
          },
        };
      });
    },
    [commitState, todayKey]
  );

  const setHabitValue = useCallback(
    (date: string, habitId: string, value: number) => {
      const safeDate = clampDateToToday(date, todayKey);
      commitState((prev) => {
        const dayMap = prev.habitLogs[safeDate] ?? {};
        return {
          ...prev,
          habitLogs: {
            ...prev.habitLogs,
            [safeDate]: {
              ...dayMap,
              [habitId]: Math.max(0, value),
            },
          },
        };
      });
    },
    [commitState, todayKey]
  );

  const addHabit = useCallback(
    (habit: Omit<Habit, 'id' | 'createdAt'>) => {
      commitState((prev) => ({
        ...prev,
        habits: [
          ...prev.habits,
          {
            ...habit,
            id: createId('hab'),
            createdAt: toDateKey(),
          },
        ],
      }));
    },
    [commitState]
  );

  const updateHabit = useCallback(
    (id: string, updates: Partial<Habit>) => {
      commitState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? { ...h, ...updates } : h)),
      }));
    },
    [commitState]
  );

  const deleteHabit = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
      }));
    },
    [commitState]
  );

  const addRecipe = useCallback(
    (recipe: Omit<Recipe, 'id'>): Recipe => {
      const created: Recipe = { ...recipe, id: createId('rec') };
      commitState((prev) => ({
        ...prev,
        recipes: [created, ...prev.recipes],
      }));
      return created;
    },
    [commitState]
  );

  const updateRecipe = useCallback(
    (id: string, updates: Partial<Omit<Recipe, 'id'>>) => {
      commitState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) => (r.id === id ? { ...r, ...updates } : r)),
      }));
    },
    [commitState]
  );

  const toggleRecipeFavorite = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) => (r.id === id ? { ...r, favorite: !r.favorite } : r)),
      }));
    },
    [commitState]
  );

  const deleteRecipe = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        recipes: prev.recipes.filter((r) => r.id !== id),
      }));
    },
    [commitState]
  );

  const logRecipeToMeal = useCallback(
    (recipe: Recipe, date: string, mealType: MealType, servings = 1) => {
      const safeDate = clampDateToToday(date, todayKey);
      const now = new Date();
      const loggedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const newMeal: MealEntry = {
        id: createId('meal'),
        date: safeDate,
        mealType,
        name: recipe.name,
        servingLabel: recipe.servingLabel
          ? servings === 1
            ? recipe.servingLabel
            : `${servings}x ${recipe.servingLabel}`
          : `${servings} serving${servings === 1 ? '' : 's'}`,
        servings,
        nutrients: scaleNutrients(recipe.perServingNutrients, servings),
        loggedAt,
      };
      commitState((prev) => ({
        ...prev,
        meals: [newMeal, ...prev.meals],
      }));
      const uid = profileReadyUidRef.current;
      if (uid && auth.currentUser?.emailVerified) {
        const path = `users/${uid}/meals/${newMeal.id}`;
        void setDoc(doc(db, 'users', uid, 'meals', newMeal.id), sanitizeMealPayload(uid, newMeal)).catch(
          (err) => handleFirestoreError(err, OperationType.CREATE, path)
        );
      }
    },
    [commitState, todayKey]
  );

  const toggleFavoriteFood = useCallback(
    (foodId: string) => {
      commitState((prev) => {
        const exists = prev.favoriteFoodIds.includes(foodId);
        return {
          ...prev,
          favoriteFoodIds: exists
            ? prev.favoriteFoodIds.filter((id) => id !== foodId)
            : [...prev.favoriteFoodIds, foodId],
        };
      });
    },
    [commitState]
  );

  const addCustomFood = useCallback(
    (food: Omit<FoodCatalogItem, 'id'>): FoodCatalogItem => {
      const newFood: FoodCatalogItem = { ...food, id: createId('my-food') };
      commitState((prev) => ({
        ...prev,
        customFoods: [newFood, ...prev.customFoods],
      }));
      return newFood;
    },
    [commitState]
  );

  const updateCustomFood = useCallback(
    (foodId: string, updates: Partial<Omit<FoodCatalogItem, 'id'>>) => {
      commitState((prev) => ({
        ...prev,
        customFoods: prev.customFoods.map((food) =>
          food.id === foodId ? { ...food, ...updates } : food
        ),
      }));
    },
    [commitState]
  );

  const resetSampleData = useCallback(() => {
    const freshKey = toDateKey();
    const fresh = createSeedState(freshKey);
    commitState((prev) => ({
      ...fresh,
      preferences: prev.preferences ?? DEFAULT_USER_PREFERENCES,
    }));
    setSelectedDate(freshKey);
  }, [commitState]);

  const resetDataKeepRecipes = useCallback(() => {
    const freshKey = toDateKey();
    commitState((prev) => ({
      ...prev,
      meals: [],
      workouts: [],
      dailyMetrics: {},
      habitLogs: {},
      fasting: {
        active: false,
        protocol: prev.fasting.protocol || '16:8',
        targetHours: prev.fasting.targetHours || 16,
        startedAt: null,
        completedCount: 0,
      },
      strengthTable: resetStrengthTableCells(prev.strengthTable, freshKey),
    }));
    setSelectedDate(freshKey);
  }, [commitState]);

  const updateStrengthCell = useCallback(
    (rowId: string, dateKey: string, value: string) => {
      const safeDate = clampDateToToday(dateKey, todayKey);
      const formatted = formatStrengthCell(value);
      commitState((prev) => {
        const currTable = prev.strengthTable ?? createDefaultStrengthTable([todayKey]);
        const dates = currTable.dates.includes(safeDate)
          ? currTable.dates
          : [...currTable.dates, safeDate];
        const rows = currTable.rows.map((row) => {
          if (row.id !== rowId) return row;
          const nextCells = { ...row.cells };
          if (!formatted) {
            delete nextCells[safeDate];
          } else {
            nextCells[safeDate] = formatted;
          }
          return { ...row, cells: nextCells };
        });
        return {
          ...prev,
          strengthTable: { dates, rows },
        };
      });
    },
    [commitState, todayKey]
  );

  const addStrengthDate = useCallback(
    (dateKey: string) => {
      const safeDate = clampDateToToday(dateKey, todayKey);
      commitState((prev) => {
        const currTable = prev.strengthTable ?? createDefaultStrengthTable([todayKey]);
        if (currTable.dates.includes(safeDate)) return prev;
        const nextDates = [...currTable.dates, safeDate].sort();
        return {
          ...prev,
          strengthTable: {
            ...currTable,
            dates: nextDates,
          },
        };
      });
    },
    [commitState, todayKey]
  );

  const deleteStrengthDate = useCallback(
    (dateKey: string) => {
      commitState((prev) => {
        const currTable = prev.strengthTable ?? createDefaultStrengthTable([todayKey]);
        const nextDates = currTable.dates.filter((d) => d !== dateKey);
        const nextRows = currTable.rows.map((row) => {
          if (!Object.prototype.hasOwnProperty.call(row.cells, dateKey)) {
            return row;
          }
          const nextCells = { ...row.cells };
          delete nextCells[dateKey];
          return { ...row, cells: nextCells };
        });
        return {
          ...prev,
          strengthTable: {
            ...currTable,
            dates: nextDates,
            rows: nextRows,
          },
        };
      });
    },
    [commitState, todayKey]
  );

  const markStrengthColumnRest = useCallback(
    (dateKey: string) => {
      commitState((prev) => {
        const currTable = prev.strengthTable ?? createDefaultStrengthTable([todayKey]);
        const allRest =
          currTable.rows.length > 0 &&
          currTable.rows.every((r) => (r.cells[dateKey] || '').toLowerCase() === 're');
        const rows = currTable.rows.map((row) => {
          const nextCells = { ...row.cells };
          if (allRest) {
            delete nextCells[dateKey];
          } else {
            nextCells[dateKey] = 'Re';
          }
          return { ...row, cells: nextCells };
        });
        return {
          ...prev,
          strengthTable: { ...currTable, rows },
        };
      });
    },
    [commitState, todayKey]
  );

  const addStrengthExercise = useCallback(
    (muscleGroup: string, exerciseName: string) => {
      const cleanGroup = muscleGroup.trim();
      const cleanEx = exerciseName.trim();
      if (!cleanGroup || !cleanEx) return;
      commitState((prev) => {
        const currTable = prev.strengthTable ?? createDefaultStrengthTable([todayKey]);
        const newRow = {
          id: createId('str'),
          muscleGroup: cleanGroup,
          exerciseName: cleanEx,
          cells: {},
        };
        const lastGroupIdx = currTable.rows.reduce(
          (acc, r, idx) =>
            r.muscleGroup.toLowerCase() === cleanGroup.toLowerCase() ? idx : acc,
          -1
        );
        const rows = [...currTable.rows];
        if (lastGroupIdx >= 0) {
          rows.splice(lastGroupIdx + 1, 0, newRow);
        } else {
          rows.push(newRow);
        }
        return {
          ...prev,
          strengthTable: { ...currTable, rows },
        };
      });
    },
    [commitState, todayKey]
  );

  const deleteStrengthExercise = useCallback(
    (rowId: string) => {
      commitState((prev) => {
        const currTable = prev.strengthTable ?? createDefaultStrengthTable([todayKey]);
        return {
          ...prev,
          strengthTable: {
            ...currTable,
            rows: currTable.rows.filter((r) => r.id !== rowId),
          },
        };
      });
    },
    [commitState, todayKey]
  );

  const preferences = useMemo<UserPreferences>(
    () => ({
      ...DEFAULT_USER_PREFERENCES,
      ...(state.preferences ?? {}),
    }),
    [state.preferences]
  );

  const updatePreferences = useCallback(
    (updates: Partial<UserPreferences>) => {
      commitState((prev) => ({
        ...prev,
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          ...(prev.preferences ?? {}),
          ...updates,
        },
      }));
    },
    [commitState]
  );

  const updatePreferencesAndSyncGoals = useCallback(
    (updates: Partial<UserPreferences>) => {
      let syncedGoals: UserGoals | null = null;
      commitState((prev) => {
        const nextPrefs: UserPreferences = {
          ...DEFAULT_USER_PREFERENCES,
          ...(prev.preferences ?? {}),
          ...updates,
        };
        const calc = calculateDailyTargets(nextPrefs);
        const sanitizedPrefs: UserPreferences = {
          ...nextPrefs,
          gender: calc.gender,
          age: calc.age,
          heightCm: calc.heightCm,
          weightKg: calc.weightKg,
          activityLevel: calc.activityLevel,
          dailySteps: calc.dailySteps,
          goalMode: calc.goalMode,
        };
        const nextGoals: UserGoals = {
          ...prev.goals,
          calories: calc.calories,
          protein: calc.protein,
          carbs: calc.carbs,
          fat: calc.fat,
          fiber: calc.fiber,
          saturatedFat: calc.saturatedFat,
          unsaturatedFat: calc.unsaturatedFat,
          sodium: calc.sodium,
          sugar: calc.sugar,
          goalMode: calc.goalMode,
        };
        syncedGoals = nextGoals;

        const currentSets =
          Array.isArray(prev.goalSets) && prev.goalSets.length > 0
            ? prev.goalSets
            : [
                {
                  ...prev.goals,
                  id: prev.activeGoalSetId || 'goal-default',
                  targetDate: prev.goals.targetDate || defaultTargetDate,
                },
              ];
        const targetId =
          prev.activeGoalSetId && currentSets.some((g) => g.id === prev.activeGoalSetId)
            ? prev.activeGoalSetId
            : currentSets[0].id;

        return {
          ...prev,
          preferences: sanitizedPrefs,
          goals: nextGoals,
          activeGoalSetId: targetId,
          goalSets: currentSets.map((gs) =>
            gs.id === targetId
              ? {
                  ...gs,
                  calories: calc.calories,
                  protein: calc.protein,
                  carbs: calc.carbs,
                  fat: calc.fat,
                  fiber: calc.fiber,
                  saturatedFat: calc.saturatedFat,
                  unsaturatedFat: calc.unsaturatedFat,
                  sodium: calc.sodium,
                  sugar: calc.sugar,
                  goalMode: calc.goalMode,
                }
              : gs
          ),
        };
      });
      if (syncedGoals) {
        syncGoalsToCloud(syncedGoals);
      }
    },
    [commitState, defaultTargetDate, syncGoalsToCloud]
  );

  const syncNow = useCallback(async () => {
    const uid = profileReadyUidRef.current;
    if (!uid || !auth.currentUser?.emailVerified) return;
    const goalsPath = `users/${uid}/goals/current`;
    const userPath = `users/${uid}`;
    try {
      await setDoc(doc(db, 'users', uid, 'goals', 'current'), sanitizeGoalPayload(uid, latestGoalsRef.current));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, goalsPath);
    }
    try {
      await updateDoc(doc(db, 'users', uid), {
        accentColor: latestAccentRef.current,
        themeMode: latestThemeRef.current,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  }, []);

  const resetNutritionGoals = useCallback(() => {
    const freshGoals = createSeedState(toDateKey()).goals;
    updateGoals(freshGoals);
  }, [updateGoals]);

  const clearSpecificData = useCallback(
    (kind: 'meals' | 'workouts' | 'all') => {
      if (kind === 'all') {
        commitState((prev) => ({
          ...prev,
          meals: [],
          workouts: [],
          dailyMetrics: {},
        }));
        return;
      }
      if (kind === 'meals') {
        commitState((prev) => ({ ...prev, meals: [] }));
        return;
      }
      if (kind === 'workouts') {
        commitState((prev) => ({ ...prev, workouts: [] }));
      }
    },
    [commitState]
  );

  const importBackupData = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      try {
        const parsedRaw = JSON.parse(rawJson) as unknown;
        if (!isPlainObject(parsedRaw)) {
          return { ok: false, error: 'Invalid backup structure.' };
        }
        const candidate = isPlainObject(parsedRaw.state)
          ? parsedRaw.state
          : isPlainObject(parsedRaw.data)
          ? parsedRaw.data
          : parsedRaw;

        const hasRecognizedFields =
          Array.isArray(candidate.meals) ||
          Array.isArray(candidate.habits) ||
          Array.isArray(candidate.recipes) ||
          isPlainObject(candidate.goals) ||
          isPlainObject(candidate.habitLogs) ||
          Array.isArray(candidate.workouts) ||
          isPlainObject(candidate.dailyMetrics);

        if (!hasRecognizedFields) {
          return { ok: false, error: 'No ChowHabit data found in this JSON file.' };
        }

        const current = stateRef.current;
        const normalizedMeals: MealEntry[] = Array.isArray(candidate.meals)
          ? (candidate.meals as MealEntry[]).map((m) => ({
              ...m,
              date: normalizeIsoDate(m?.date, todayKey),
            }))
          : current.meals;

        const normalizedWorkouts: WorkoutEntry[] = Array.isArray(candidate.workouts)
          ? (candidate.workouts as WorkoutEntry[]).map((w) => ({
              ...w,
              date: normalizeIsoDate(w?.date, todayKey),
            }))
          : current.workouts;

        const nextGoalSets: GoalSet[] =
          Array.isArray(candidate.goalSets) && candidate.goalSets.length > 0
            ? (candidate.goalSets as GoalSet[])
            : current.goalSets ?? [];

        const nextGoals: UserGoals = isPlainObject(candidate.goals)
          ? (candidate.goals as unknown as UserGoals)
          : current.goals;

        safeWriteString(STORAGE_KEYS.seedEnrich, '1');

        const restoredState = commitState((prev) => ({
          ...prev,
          goals: nextGoals,
          goalSets: nextGoalSets.length > 0 ? nextGoalSets : prev.goalSets,
          activeGoalSetId:
            typeof candidate.activeGoalSetId === 'string' && candidate.activeGoalSetId
              ? candidate.activeGoalSetId
              : prev.activeGoalSetId,
          meals: normalizedMeals,
          workouts: normalizedWorkouts,
          dailyMetrics: isPlainObject(candidate.dailyMetrics)
            ? (candidate.dailyMetrics as AppPersistedState['dailyMetrics'])
            : prev.dailyMetrics,
          fasting: isPlainObject(candidate.fasting)
            ? (candidate.fasting as unknown as AppPersistedState['fasting'])
            : prev.fasting,
          habits: Array.isArray(candidate.habits)
            ? (candidate.habits as Habit[])
            : prev.habits,
          habitLogs: isPlainObject(candidate.habitLogs)
            ? (candidate.habitLogs as AppPersistedState['habitLogs'])
            : prev.habitLogs,
          recipes: Array.isArray(candidate.recipes)
            ? (candidate.recipes as Recipe[])
            : prev.recipes,
          strengthTable:
            isPlainObject(candidate.strengthTable) &&
            Array.isArray((candidate.strengthTable as unknown as StrengthTableState).rows)
              ? (candidate.strengthTable as unknown as StrengthTableState)
              : prev.strengthTable,
          favoriteFoodIds: Array.isArray(candidate.favoriteFoodIds)
            ? (candidate.favoriteFoodIds as string[])
            : prev.favoriteFoodIds,
          customFoods: Array.isArray(candidate.customFoods)
            ? (candidate.customFoods as FoodCatalogItem[])
            : prev.customFoods,
          preferences: isPlainObject(candidate.preferences)
            ? {
                ...DEFAULT_USER_PREFERENCES,
                ...(candidate.preferences as Partial<UserPreferences>),
              }
            : prev.preferences,
        }));

        if (parsedRaw.theme === 'dark' || parsedRaw.theme === 'light') {
          latestThemeRef.current = parsedRaw.theme;
          persistThemeStorage(parsedRaw.theme);
          setThemeState(parsedRaw.theme);
        }
        if (parsedRaw.accentColor) {
          const restoredAccent = normalizeAccentColor(
            parsedRaw.accentColor,
            latestAccentRef.current
          );
          latestAccentRef.current = restoredAccent;
          persistAccentStorage(restoredAccent);
          setAccentColorState(restoredAccent);
        }
        if (Array.isArray(parsedRaw.recipeChat)) {
          safeWriteJson(STORAGE_KEYS.recipeChat, parsedRaw.recipeChat);
          window.dispatchEvent(new Event('chowhabit:chat-restored'));
        }

        syncGoalsToCloud(restoredState.goals);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },
    [commitState, syncGoalsToCloud, todayKey]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      accentColor,
      setAccentColor,
      user,
      authLoading,
      authBusy,
      authError,
      profile,
      cloudSynced,
      signInWithGoogle,
      signOutUser,
      updateUserProfile,
      activeTab,
      setActiveTab,
      tabResetCounts,
      openGoalsScreen,
      goBackFromGoals,
      selectedDate,
      setSelectedDate,
      todayKey,
      state,
      modals,
      openGoalsModal,
      closeGoalsModal,
      openLogMealModal,
      closeLogMealModal,
      openQuickLogModal,
      closeQuickLogModal,
      openLogWorkoutModal,
      closeLogWorkoutModal,
      openHabitModal,
      closeHabitModal,
      updateGoals,
      goalSets,
      activeGoalSetId,
      setActiveGoalSet,
      addGoalSet,
      updateGoalSet,
      deleteGoalSet,
      addMeal,
      deleteMeal,
      addWorkout,
      deleteWorkout,
      adjustWater,
      adjustSleep,
      logWeight,
      startFasting,
      stopFasting,
      setFastingProtocol,
      updateFastingStart,
      toggleHabit,
      setHabitValue,
      addHabit,
      updateHabit,
      deleteHabit,
      addRecipe,
      updateRecipe,
      toggleRecipeFavorite,
      deleteRecipe,
      logRecipeToMeal,
      toggleFavoriteFood,
      addCustomFood,
      updateCustomFood,
      resetSampleData,
      resetDataKeepRecipes,
      updateStrengthCell,
      addStrengthDate,
      deleteStrengthDate,
      markStrengthColumnRest,
      addStrengthExercise,
      deleteStrengthExercise,
      preferences,
      updatePreferences,
      updatePreferencesAndSyncGoals,
      syncNow,
      resetNutritionGoals,
      clearSpecificData,
      importBackupData,
    }),
    [
      theme,
      setTheme,
      toggleTheme,
      accentColor,
      setAccentColor,
      user,
      authLoading,
      authBusy,
      authError,
      profile,
      cloudSynced,
      signInWithGoogle,
      signOutUser,
      updateUserProfile,
      activeTab,
      setActiveTab,
      tabResetCounts,
      openGoalsScreen,
      goBackFromGoals,
      selectedDate,
      setSelectedDate,
      todayKey,
      state,
      modals,
      openGoalsModal,
      closeGoalsModal,
      openLogMealModal,
      closeLogMealModal,
      openQuickLogModal,
      closeQuickLogModal,
      openLogWorkoutModal,
      closeLogWorkoutModal,
      openHabitModal,
      closeHabitModal,
      updateGoals,
      goalSets,
      activeGoalSetId,
      setActiveGoalSet,
      addGoalSet,
      updateGoalSet,
      deleteGoalSet,
      addMeal,
      deleteMeal,
      addWorkout,
      deleteWorkout,
      adjustWater,
      adjustSleep,
      logWeight,
      startFasting,
      stopFasting,
      setFastingProtocol,
      updateFastingStart,
      toggleHabit,
      setHabitValue,
      addHabit,
      updateHabit,
      deleteHabit,
      addRecipe,
      updateRecipe,
      toggleRecipeFavorite,
      deleteRecipe,
      logRecipeToMeal,
      toggleFavoriteFood,
      addCustomFood,
      updateCustomFood,
      resetSampleData,
      resetDataKeepRecipes,
      updateStrengthCell,
      addStrengthDate,
      deleteStrengthDate,
      markStrengthColumnRest,
      addStrengthExercise,
      deleteStrengthExercise,
      preferences,
      updatePreferences,
      updatePreferencesAndSyncGoals,
      syncNow,
      resetNutritionGoals,
      clearSpecificData,
      importBackupData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
