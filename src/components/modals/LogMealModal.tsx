import { apiUrl } from '../../utils/api';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Barcode,
  Box,
  Camera,
  Check,
  Droplet,
  Drumstick,
  Dumbbell,
  Egg,
  FileText,
  Fish,
  Flame,
  Heart,
  Lightbulb,
  Link2,
  Loader2,
  Mic,
  Milk,
  Minus,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  ShieldAlert,
  Sprout,
  Square,
  Trash2,
  Trees,
  Upload,
  Utensils,
  Wheat,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FOOD_CATALOG } from '../../data/foodCatalog';
import { FoodCatalogItem, FoodIconType, MealType, Nutrients } from '../../types/tracker';
import { emptyNutrients, scaleNutrients, sumMealNutrients } from '../../utils/nutritionUtils';
import { useModalScrollLock } from '../../utils/useModalScrollLock';
import { useT } from '../../i18n/translations';
import { NumericInput, parseDecimalInput } from '../common/NumericInput';
import { matchesSearchQuery } from '../../utils/searchUtils';
import { compressMealImageFile, RECIPE_IMAGE_PRESETS } from '../../utils/recipeCardAssets';

type LogTab = 'search' | 'my-foods' | 'favorites';
type AiPanelMode = null | 'barcode' | 'ai-scan' | 'package-scan' | 'say-it' | 'create-custom';

interface AiDetectedItem {
  name: string;
  servingLabel: string;
  nutrients: Nutrients;
  selected: boolean;
  servings: number;
}

function cleanScannedName(raw: string): string {
  return (
    raw
      .replace(/\s+/g, ' ')
      .replace(/\s*[-–—,;]?\s*\bwait\b[:,]?\s*.*$/i, '')
      .replace(/\(\s*(?:barcode|upc|ean|gtin)\s*[:#]?[^)]*\)/gi, '')
      .replace(/\([^)]{32,}\)/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/[\s,;:\-–—]+$/g, '')
      .trim() || 'Detected Food'
  );
}

function cleanScannedServing(raw: string): string {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/\s*[-–—,;]?\s*\bwait\b[:,]?\s*.*$/i, '')
    .replace(/\(\s*(?:barcode|upc|ean|gtin)\s*[:#]?[^)]*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s,;:\-–—]+$/g, '')
    .trim();
  return (cleaned.length > 28 ? cleaned.slice(0, 28).trim() : cleaned) || '1 serving';
}

const MEAL_SLOT_IDS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

const FRACTION_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: '0' },
  { value: 0.25, label: '1/4' },
  { value: 1 / 3, label: '1/3' },
  { value: 0.5, label: '1/2' },
  { value: 2 / 3, label: '2/3' },
  { value: 0.75, label: '3/4' },
];

interface ServingUnitOption {
  id: string;
  label: string;
  factorPerUnit: number;
  defaultWhole: number;
}

function getServingUnitOptions(food: FoodCatalogItem, servingUnitWord: string): ServingUnitOption[] {
  const options: ServingUnitOption[] = [
    {
      id: 'base',
      label: food.servingLabel,
      factorPerUnit: 1,
      defaultWhole: 1,
    },
  ];
  const gramsMatch = food.servingLabel.match(/(\d+(?:[.,]\d+)?)\s*g\b/i);
  const baseGrams = gramsMatch ? parseDecimalInput(gramsMatch[1]) : NaN;
  if (Number.isFinite(baseGrams) && baseGrams > 0) {
    if (food.servingLabel.toLowerCase().replace(/\s+/g, '') !== '100g') {
      options.push({
        id: '100g',
        label: '100 g',
        factorPerUnit: 100 / baseGrams,
        defaultWhole: 1,
      });
    }
    options.push({
      id: 'g',
      label: 'g',
      factorPerUnit: 1 / baseGrams,
      defaultWhole: Math.round(baseGrams),
    });
  }
  if (!food.servingLabel.toLowerCase().includes('serving')) {
    options.push({
      id: 'serving',
      label: servingUnitWord,
      factorPerUnit: 1,
      defaultWhole: 1,
    });
  }
  return options;
}

function formatAmountLabel(whole: number, fraction: number): string {
  const fracObj = FRACTION_OPTIONS.find((f) => Math.abs(f.value - fraction) < 0.01);
  if (whole === 0 && fraction > 0 && fracObj) return fracObj.label;
  if (fraction > 0 && fracObj) return `${whole} ${fracObj.label}`;
  return String(Math.round(whole * 100) / 100);
}

function FoodTileIcon({ type }: { type?: FoodIconType }) {
  switch (type) {
    case 'meat':
      return <Drumstick className="w-5 h-5" aria-hidden="true" />;
    case 'egg':
      return <Egg className="w-5 h-5" aria-hidden="true" />;
    case 'produce':
      return <Trees className="w-5 h-5" aria-hidden="true" />;
    case 'fish':
      return <Fish className="w-5 h-5" aria-hidden="true" />;
    case 'grain':
      return <Wheat className="w-5 h-5" aria-hidden="true" />;
    case 'dairy':
      return <Milk className="w-5 h-5" aria-hidden="true" />;
    default:
      return <Utensils className="w-5 h-5" aria-hidden="true" />;
  }
}

async function fileToBase64(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const rawRead = () =>
    new Promise<{ base64: string; mimeType: string; previewUrl: string }>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
        resolve({
          base64,
          mimeType: file.type || 'image/jpeg',
          previewUrl: result,
        });
      };
      reader.onerror = () => reject(new Error('Could not read selected file.'));
      reader.readAsDataURL(file);
    });

  // Resize large camera photos cleanly so mobile uploads stay fast and never exceed payload limits
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          rawRead().then(resolve);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        URL.revokeObjectURL(objectUrl);
        const commaIdx = dataUrl.indexOf(',');
        resolve({
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          mimeType: 'image/jpeg',
          previewUrl: dataUrl,
        });
      } catch {
        URL.revokeObjectURL(objectUrl);
        rawRead().then(resolve);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      rawRead().then(resolve);
    };
    img.src = objectUrl;
  });
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not encode audio recording.'));
    reader.readAsDataURL(blob);
  });
}

async function safeJson<T>(res: Response): Promise<T & { error?: string }> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T & { error?: string };
  } catch {
    throw new Error(
      res.ok
        ? 'Unexpected response from server.'
        : `Server returned error ${res.status}. Please try again.`
    );
  }
}

export function LogMealModal() {
  const {
    modals,
    closeLogMealModal,
    addMeal,
    selectedDate,
    state,
    preferences,
    toggleFavoriteFood,
    addCustomFood,
    updateCustomFood,
    updateRecipe,
  } = useApp();
  const { lang, t, mealLabel } = useT();

  const [activeTab, setActiveTab] = useState<LogTab>('search');
  const [aiMode, setAiMode] = useState<AiPanelMode>(null);
  const [mealType, setMealType] = useState<MealType>(modals.logMealDefaultType);
  const [query, setQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodCatalogItem | null>(null);
  const [wholeAmount, setWholeAmount] = useState(1);
  const [fractionAmount, setFractionAmount] = useState(0);
  const [activeUnitId, setActiveUnitId] = useState('base');
  const [nutrientsDraft, setNutrientsDraft] = useState<Nutrients>(emptyNutrients());

  // AI shared state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [aiItems, setAiItems] = useState<AiDetectedItem[]>([]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Barcode state
  const [barcodeInput, setBarcodeInput] = useState('');

  // Say It (Voice + Text) state
  const [sayText, setSayText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Custom food creation
  const [customName, setCustomName] = useState('');
  const [customServing, setCustomServing] = useState('1 serving');
  const [customNutrients, setCustomNutrients] = useState<Nutrients>(emptyNutrients());
  const [customImageUrl, setCustomImageUrl] = useState<string | undefined>(undefined);
  const [customPhotoUrlInput, setCustomPhotoUrlInput] = useState('');
  const [customPhotoError, setCustomPhotoError] = useState<string | null>(null);

  // Manual photo editing inside My Foods
  const [editingFoodPhoto, setEditingFoodPhoto] = useState<FoodCatalogItem | null>(null);
  const [foodPhotoUrlInput, setFoodPhotoUrlInput] = useState('');
  const [foodPhotoError, setFoodPhotoError] = useState<string | null>(null);
  const [brokenImageFoodIds, setBrokenImageFoodIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (modals.logMealOpen) {
      setMealType(modals.logMealDefaultType);
      setActiveTab('search');
      setAiMode(null);
      setQuery('');
      setSelectedFood(null);
      setWholeAmount(1);
      setFractionAmount(0);
      setActiveUnitId('base');
      setNutrientsDraft(emptyNutrients());
      setAiLoading(false);
      setAiError(null);
      setAiSummary('');
      setAiItems([]);
      setImagePreview(null);
      setBarcodeInput('');
      setSayText('');
      setIsRecording(false);
      setCustomName('');
      setCustomServing('1 serving');
      setCustomNutrients(emptyNutrients());
      setCustomImageUrl(undefined);
      setCustomPhotoUrlInput('');
      setCustomPhotoError(null);
      setEditingFoodPhoto(null);
      setFoodPhotoUrlInput('');
      setFoodPhotoError(null);
      setBrokenImageFoodIds({});
    }
  }, [modals.logMealOpen, modals.logMealDefaultType]);

  useEffect(() => {
    if (!selectedFood) return;
    setWholeAmount(1);
    setFractionAmount(0);
    setActiveUnitId('base');
    setNutrientsDraft({ ...selectedFood.nutrients });
  }, [selectedFood]);

  const myFoodsList = useMemo<FoodCatalogItem[]>(() => {
    const combined: FoodCatalogItem[] = [];
    const seenNames = new Set<string>();
    const seenIds = new Set<string>();

    for (const food of state.customFoods) {
      const normName = food.name.trim().toLowerCase();
      if (!seenIds.has(food.id) && !seenNames.has(normName)) {
        seenIds.add(food.id);
        seenNames.add(normName);
        combined.push(food.noImage ? { ...food, imageUrl: undefined } : food);
      }
    }

    for (const recipe of state.recipes) {
      const normName = recipe.name.trim().toLowerCase();
      const mappedId = `recipe-${recipe.id}`;
      if (!seenIds.has(mappedId) && !seenNames.has(normName)) {
        seenIds.add(mappedId);
        seenNames.add(normName);
        combined.push({
          id: mappedId,
          name: recipe.name,
          brand: recipe.category,
          keywords: recipe.keywords,
          servingLabel: recipe.servingLabel || '1 serving',
          category: 'Meals',
          iconType: 'meal',
          verified: false,
          imageUrl: recipe.noImage ? undefined : recipe.imageUrl,
          noImage: recipe.noImage,
          source: recipe.source,
          nutrients: recipe.perServingNutrients,
        });
      }
    }

    return combined;
  }, [state.customFoods, state.recipes]);

  const macroPulse = useMemo(() => {
    const dayMeals = state.meals.filter((m) => m.date === selectedDate);
    const dayTotals = sumMealNutrients(dayMeals);
    const slotTotals = sumMealNutrients(dayMeals.filter((m) => m.mealType === mealType));
    const dayWorkouts = state.workouts.filter((w) => w.date === selectedDate);
    const includeStepsActivity = preferences.includeStepsActivity ?? true;
    const stepsCount = state.habitLogs[selectedDate]?.['hab-steps'] ?? 0;
    const stepsCalories = includeStepsActivity && stepsCount > 0 ? Math.round(stepsCount * 0.04) : 0;
    const workoutCalories = dayWorkouts.reduce((acc, w) => acc + w.caloriesBurned, 0);
    const effectiveCalorieTarget =
      state.goals.calories +
      (state.goals.addExerciseBonusToBudget ? workoutCalories + stepsCalories : 0);

    const remainingCalories = Math.round(effectiveCalorieTarget - dayTotals.calories);
    const remProtein = Math.max(0, Math.round(state.goals.protein - dayTotals.protein));
    const remCarbs = Math.max(0, Math.round(state.goals.carbs - dayTotals.carbs));
    const remFat = Math.max(0, Math.round(state.goals.fat - dayTotals.fat));

    const remProteinKcal = remProtein * 4;
    const remCarbsKcal = remCarbs * 4;
    const remFatKcal = remFat * 9;
    const totalRemMacroKcal = remProteinKcal + remCarbsKcal + remFatKcal;
    const targetMacroKcal = Math.max(
      1,
      state.goals.protein * 4 + state.goals.carbs * 4 + state.goals.fat * 9
    );
    const barDenom = Math.max(targetMacroKcal, totalRemMacroKcal);

    return {
      remainingCalories,
      slotCalories: slotTotals.calories,
      slotCarbs: slotTotals.carbs,
      slotFat: slotTotals.fat,
      slotProtein: slotTotals.protein,
      remProtein,
      remCarbs,
      remFat,
      proteinPct: barDenom > 0 ? (remProteinKcal / barDenom) * 100 : 0,
      carbsPct: barDenom > 0 ? (remCarbsKcal / barDenom) * 100 : 0,
      fatPct: barDenom > 0 ? (remFatKcal / barDenom) * 100 : 0,
    };
  }, [
    state.meals,
    state.workouts,
    state.habitLogs,
    state.goals,
    preferences.includeStepsActivity,
    selectedDate,
    mealType,
  ]);

  const goalInsight = useMemo(() => {
    const slotName = mealLabel(mealType);
    const isBulking =
      state.goals.goalMode === 'bulking' || preferences.goalMode === 'bulking';
    const slotShare = mealType === 'snacks' ? 0.15 : 0.3;
    const slotCarbTarget = state.goals.carbs * slotShare;
    const slotFatTarget = state.goals.fat * slotShare;

    const buildMacroAlert = (
      nextSlotCarbs: number,
      nextSlotFat: number,
      remCarbsBudget: number,
      remFatBudget: number
    ): { prefix: string; text: string } | null => {
      const carbOverSlot = Math.round(nextSlotCarbs - slotCarbTarget);
      const fatOverSlot = Math.round(nextSlotFat - slotFatTarget);

      if (carbOverSlot >= 8) {
        const exceedsDaily = nextSlotCarbs - macroPulse.slotCarbs > remCarbsBudget;
        return {
          prefix: t.macroAlertPrefix(t.carbs),
          text: exceedsDaily
            ? t.macroAlertOverDaily(
                Math.round(nextSlotCarbs - macroPulse.slotCarbs - remCarbsBudget),
                t.carbs.toLowerCase()
              )
            : isBulking
            ? t.macroAlertOverSlotFitsBulking(carbOverSlot, slotName, t.carbs.toLowerCase())
            : t.macroAlertOverSlotFitsDaily(carbOverSlot, slotName, t.carbs.toLowerCase()),
        };
      }
      if (fatOverSlot >= 5) {
        const exceedsDaily = nextSlotFat - macroPulse.slotFat > remFatBudget;
        return {
          prefix: t.macroAlertPrefix(t.fat),
          text: exceedsDaily
            ? t.macroAlertOverDaily(
                Math.round(nextSlotFat - macroPulse.slotFat - remFatBudget),
                t.fat.toLowerCase()
              )
            : isBulking
            ? t.macroAlertOverSlotFitsBulking(fatOverSlot, slotName, t.fat.toLowerCase())
            : t.macroAlertOverSlotFitsDaily(fatOverSlot, slotName, t.fat.toLowerCase()),
        };
      }
      return null;
    };

    if (aiMode === null && selectedFood) {
      const mealCal = Math.round(nutrientsDraft.calories);
      const mealPro = Math.round(nutrientsDraft.protein);
      const mealCarb = Math.round(nutrientsDraft.carbs);
      const mealFat = Math.round(nutrientsDraft.fat);
      const singleMealCalLimit =
        mealType === 'snacks' ? state.goals.calories * 0.25 : state.goals.calories * 0.42;
      const singleMealFatLimit = state.goals.fat * 0.45;
      const macroAlert = buildMacroAlert(
        macroPulse.slotCarbs + mealCarb,
        macroPulse.slotFat + mealFat,
        macroPulse.remCarbs,
        macroPulse.remFat
      );

      if (macroPulse.remainingCalories >= 0 && mealCal > macroPulse.remainingCalories + 120) {
        return {
          tone: 'warning' as const,
          text: t.goalInsightExceedsRemaining(
            Math.round(mealCal - macroPulse.remainingCalories).toLocaleString()
          ),
          alert: macroAlert,
        };
      }
      if (macroPulse.remProtein > 0 && mealPro >= macroPulse.remProtein) {
        return {
          tone: macroAlert ? ('warning' as const) : ('positive' as const),
          text:
            mealCarb <= macroPulse.remCarbs
              ? t.goalInsightNamedCompletesProteinFit(selectedFood.name, mealPro, slotName)
              : t.goalInsightNamedCompletesProtein(selectedFood.name, mealPro, slotName),
          alert: macroAlert,
        };
      }
      if (mealCal > singleMealCalLimit || mealFat > singleMealFatLimit) {
        return {
          tone: 'warning' as const,
          text: t.goalInsightExceedsSingleMeal(slotName, mealCal.toLocaleString()),
          alert: macroAlert,
        };
      }
      if (mealPro >= 18 && mealCarb <= macroPulse.remCarbs) {
        return {
          tone: macroAlert ? ('warning' as const) : ('positive' as const),
          text: t.goalInsightFitsMacros(
            mealPro,
            Math.max(0, macroPulse.remProtein - mealPro),
            slotName
          ),
          alert: macroAlert,
        };
      }
      return {
        tone: macroAlert ? ('warning' as const) : ('neutral' as const),
        text: t.goalInsightFitsSlot(
          slotName,
          Math.max(0, macroPulse.remainingCalories - mealCal).toLocaleString()
        ),
        alert: macroAlert,
      };
    }

    const browseAlert =
      macroPulse.slotCarbs > slotCarbTarget + 8
        ? {
            prefix: t.macroAlertPrefix(t.carbs),
            text: isBulking
              ? t.macroAlertOverSlotFitsBulking(
                  Math.round(macroPulse.slotCarbs - slotCarbTarget),
                  slotName,
                  t.carbs.toLowerCase()
                )
              : t.macroAlertOverSlotFitsDaily(
                  Math.round(macroPulse.slotCarbs - slotCarbTarget),
                  slotName,
                  t.carbs.toLowerCase()
                ),
          }
        : macroPulse.slotFat > slotFatTarget + 5
        ? {
            prefix: t.macroAlertPrefix(t.fat),
            text: isBulking
              ? t.macroAlertOverSlotFitsBulking(
                  Math.round(macroPulse.slotFat - slotFatTarget),
                  slotName,
                  t.fat.toLowerCase()
                )
              : t.macroAlertOverSlotFitsDaily(
                  Math.round(macroPulse.slotFat - slotFatTarget),
                  slotName,
                  t.fat.toLowerCase()
                ),
          }
        : null;

    if (macroPulse.remainingCalories < 0) {
      return {
        tone: 'warning' as const,
        text: t.goalInsightBrowseOver(
          Math.abs(macroPulse.remainingCalories).toLocaleString(),
          slotName
        ),
        alert: browseAlert,
      };
    }
    if (macroPulse.remProtein === 0) {
      return {
        tone: 'positive' as const,
        text: t.goalInsightBrowseProteinDone(macroPulse.remCarbs, macroPulse.remFat, slotName),
        alert: browseAlert,
      };
    }
    return {
      tone: 'neutral' as const,
      text: t.goalInsightBrowseDefault(macroPulse.remProtein, macroPulse.remCarbs, slotName),
      alert: browseAlert,
    };
  }, [
    aiMode,
    selectedFood,
    nutrientsDraft,
    mealType,
    mealLabel,
    state.goals.calories,
    state.goals.carbs,
    state.goals.fat,
    state.goals.goalMode,
    preferences.goalMode,
    macroPulse,
    t,
  ]);

  const allFoods = useMemo(
    () => [...myFoodsList, ...FOOD_CATALOG],
    [myFoodsList]
  );

  const filteredFoods = useMemo(() => {
    const base =
      activeTab === 'my-foods'
        ? myFoodsList
        : activeTab === 'favorites'
        ? allFoods.filter((f) => state.favoriteFoodIds.includes(f.id))
        : FOOD_CATALOG;

    if (!query.trim()) return base;
    return base.filter((f) =>
      matchesSearchQuery(query, [f.name, f.category, f.brand, f.servingLabel, f.keywords])
    );
  }, [activeTab, allFoods, myFoodsList, query, state.favoriteFoodIds]);

  const recentFoods = useMemo(() => {
    const recentNames = Array.from(new Set(state.meals.slice(0, 12).map((m) => m.name.toLowerCase())));
    const matched = allFoods.filter((f) =>
      recentNames.some((rn) => rn.includes(f.name.toLowerCase()) || f.name.toLowerCase().includes(rn))
    );
    return matched.length > 0 ? matched.slice(0, 3) : [FOOD_CATALOG[0]];
  }, [allFoods, state.meals]);

  const selectedUnitOptions = useMemo(
    () => (selectedFood ? getServingUnitOptions(selectedFood, t.servingUnitWord) : []),
    [selectedFood, t.servingUnitWord]
  );

  const selectedUnit = useMemo(
    () => selectedUnitOptions.find((u) => u.id === activeUnitId) ?? selectedUnitOptions[0] ?? null,
    [selectedUnitOptions, activeUnitId]
  );

  useModalScrollLock(modals.logMealOpen);

  if (!modals.logMealOpen) return null;

  const getNowTime = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };

  const recomputeFromServing = (
    food: FoodCatalogItem,
    nextWhole: number,
    nextFraction: number,
    unitOpt: ServingUnitOption | null
  ) => {
    const qty = Math.max(0.01, nextWhole + nextFraction);
    const factor = unitOpt ? qty * unitOpt.factorPerUnit : qty;
    setNutrientsDraft(scaleNutrients(food.nutrients, factor));
  };

  const handleLogSelectedFood = () => {
    if (!selectedFood) return;
    const qty = Math.max(0.01, wholeAmount + fractionAmount);
    const unitLabel = selectedUnit?.label ?? selectedFood.servingLabel;
    const factor = selectedUnit ? qty * selectedUnit.factorPerUnit : qty;
    const amountStr = formatAmountLabel(wholeAmount, fractionAmount);
    const servingDisplay =
      wholeAmount === 1 && fractionAmount === 0 && (!selectedUnit || selectedUnit.id === 'base')
        ? selectedFood.servingLabel
        : selectedUnit?.id === 'g'
        ? `${amountStr} g`
        : `${amountStr} × ${unitLabel}`;

    addMeal({
      date: selectedDate,
      mealType,
      name: selectedFood.name,
      servingLabel: servingDisplay,
      servings: Math.round(factor * 100) / 100,
      nutrients: nutrientsDraft,
      loggedAt: getNowTime(),
    });
    closeLogMealModal();
  };

  const resetAiResult = () => {
    setAiError(null);
    setAiSummary('');
    setAiItems([]);
    setImagePreview(null);
  };

  const openAiMode = (mode: AiPanelMode) => {
    resetAiResult();
    setSelectedFood(null);
    setAiMode(mode);
  };

  const handleImageAnalysis = async (
    file: File,
    mode: 'meal' | 'package' | 'barcode'
  ) => {
    setAiLoading(true);
    setAiError(null);
    setAiItems([]);
    try {
      const { base64, mimeType, previewUrl } = await fileToBase64(file);
      setImagePreview(previewUrl);
      const res = await fetch(apiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType, mode }),
      });
      const data = await safeJson<{
        summary?: string;
        items?: Array<{ name: string; servingLabel: string; nutrients: Nutrients }>;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze image.');
      }
      setAiSummary(data.summary || 'Analysis complete');
      setAiItems(
        (data.items || []).map((item) => ({
          ...item,
          name: cleanScannedName(item.name),
          servingLabel: cleanScannedServing(item.servingLabel),
          selected: true,
          servings: 1,
        }))
      );
      if (!data.items || data.items.length === 0) {
        setAiError('No food items or nutrition label detected. Try a clearer photo.');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleBarcodeLookup = async (code: string) => {
    const clean = code.trim();
    if (!clean) {
      setAiError('Enter a barcode number or scan a product photo.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setAiItems([]);
    try {
      const res = await fetch(apiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ barcode: clean }),
      });
      const data = await safeJson<{
        summary?: string;
        items?: Array<{ name: string; servingLabel: string; nutrients: Nutrients }>;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Barcode lookup failed.');
      }
      setAiSummary(data.summary || `Barcode ${clean}`);
      const mapped = (data.items || []).map((it) => ({
        ...it,
        name: cleanScannedName(it.name),
        servingLabel: cleanScannedServing(it.servingLabel),
        selected: true,
        servings: 1,
      }));
      setAiItems(mapped);
      if (mapped.length === 0) {
        setAiError(`No product found for barcode ${clean}. Try Package Scan or another code.`);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Barcode lookup failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSayItParse = async (payload: { transcript?: string; audioBase64?: string; mimeType?: string }) => {
    setAiLoading(true);
    setAiError(null);
    setAiItems([]);
    try {
      const res = await fetch(apiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await safeJson<{
        transcript?: string;
        summary?: string;
        items?: Array<{ name: string; servingLabel: string; nutrients: Nutrients }>;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not parse meal.');
      }
      if (data.transcript) {
        setSayText(data.transcript);
      }
      setAiSummary(data.summary || 'Parsed meal items');
      const mapped = (data.items || []).map((it) => ({
        ...it,
        name: cleanScannedName(it.name),
        servingLabel: cleanScannedServing(it.servingLabel),
        selected: true,
        servings: 1,
      }));
      setAiItems(mapped);
      if (mapped.length === 0) {
        setAiError('Could not extract food items from that description.');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Voice/text meal parsing failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const toggleRecording = async () => {
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    setAiError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setAiError('Microphone recording is not available in this browser. Type your meal below instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const rawMime = recorder.mimeType || preferredMime || 'audio/webm';
        const cleanMime = rawMime.split(';')[0].trim() || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: cleanMime });
        if (blob.size > 0) {
          const audioBase64 = await blobToBase64(blob);
          await handleSayItParse({ audioBase64, mimeType: cleanMime });
        } else {
          setAiError('No audio captured. Please try speaking again or type your meal.');
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setAiError('Microphone permission denied. Type what you ate below instead.');
    }
  };

  const handleLogAiItems = (alsoSaveToMyFoods = false) => {
    const selected = aiItems.filter((i) => i.selected);
    if (selected.length === 0) return;
    const loggedAt = getNowTime();
    for (const item of selected) {
      addMeal({
        date: selectedDate,
        mealType,
        name: item.name,
        servingLabel:
          item.servings === 1 ? item.servingLabel : `${item.servings}x ${item.servingLabel}`,
        servings: item.servings,
        nutrients: scaleNutrients(item.nutrients, item.servings),
        loggedAt,
      });
      if (alsoSaveToMyFoods) {
        addCustomFood({
          name: item.name,
          servingLabel: item.servingLabel,
          category: 'Meals',
          iconType: 'meal',
          verified: false,
          nutrients: item.nutrients,
        });
      }
    }
    closeLogMealModal();
  };

  const normalizeManualImageUrl = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('/')
    ) {
      return trimmed;
    }
    return null;
  };

  const persistFoodPhoto = (foodId: string, nextUrl?: string) => {
    setBrokenImageFoodIds((prev) => {
      if (!prev[foodId]) return prev;
      const next = { ...prev };
      delete next[foodId];
      return next;
    });
    if (foodId.startsWith('recipe-')) {
      const recipeId = foodId.slice(7);
      updateRecipe(recipeId, { imageUrl: nextUrl, noImage: !nextUrl });
    } else {
      updateCustomFood(foodId, { imageUrl: nextUrl, noImage: !nextUrl });
    }
    setSelectedFood((prev) =>
      prev && prev.id === foodId ? { ...prev, imageUrl: nextUrl, noImage: !nextUrl } : prev
    );
    setEditingFoodPhoto((prev) =>
      prev && prev.id === foodId ? { ...prev, imageUrl: nextUrl, noImage: !nextUrl } : prev
    );
  };

  const openFoodPhotoEditor = (food: FoodCatalogItem) => {
    setEditingFoodPhoto(food);
    setFoodPhotoError(null);
    setFoodPhotoUrlInput(
      food.imageUrl && /^https?:\/\//i.test(food.imageUrl) ? food.imageUrl : ''
    );
  };

  const handleFoodPhotoUpload = async (file: File, targetFoodId?: string) => {
    try {
      const compressed = await compressMealImageFile(file, 640);
      if (targetFoodId) {
        setFoodPhotoError(null);
        persistFoodPhoto(targetFoodId, compressed);
      } else {
        setCustomPhotoError(null);
        setCustomImageUrl(compressed);
      }
    } catch {
      const msg = lang === 'ar' ? 'تعذّر قراءة الصورة المحددة.' : 'Could not load the selected image.';
      if (targetFoodId) {
        setFoodPhotoError(msg);
      } else {
        setCustomPhotoError(msg);
      }
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const saved = addCustomFood({
      name: customName.trim(),
      servingLabel: customServing.trim() || '1 serving',
      category: 'Meals',
      iconType: 'meal',
      verified: false,
      imageUrl: customImageUrl,
      nutrients: customNutrients,
    });
    addMeal({
      date: selectedDate,
      mealType,
      name: saved.name,
      servingLabel: saved.servingLabel,
      servings: 1,
      nutrients: saved.nutrients,
      loggedAt: getNowTime(),
    });
    closeLogMealModal();
  };

  const updateCustomNutrient = (key: keyof Nutrients, val: string) => {
    const num = parseDecimalInput(val);
    setCustomNutrients((prev) => ({
      ...prev,
      [key]: Number.isFinite(num) ? Math.max(0, num) : 0,
    }));
  };

  const renderFoodCard = (food: FoodCatalogItem) => {
    const isFav = state.favoriteFoodIds.includes(food.id);
    const isMyFoodsTab = activeTab === 'my-foods';
    const hasValidPhoto = Boolean(
      !food.noImage && food.imageUrl && !brokenImageFoodIds[food.id]
    );
    return (
      <div
        key={food.id}
        className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34]/75 hover:border-[var(--accent-ring)] transition-colors p-3.5 flex items-center justify-between gap-2.5"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedFood(food);
          }}
          className="flex items-center gap-3.5 flex-1 min-w-0 text-start cursor-pointer"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-200 dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] border border-[#E2E8F0] dark:border-[#2E3542]">
            <FoodTileIcon type={food.iconType} />
          </span>

          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                {food.name}
              </p>
              {food.verified && (
                <BadgeCheck className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
              )}
            </div>

            <div className="inline-block px-2.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-[#1C2026] text-[11px] font-bold text-[#334155] dark:text-[#CBD5E1] tabular-nums">
              {t.calPerServing(food.nutrients.calories, food.servingLabel)}
            </div>

            {/* Color-coded Macro Chips matching reference screenshots */}
            <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1D4ED8] text-white text-[11px] font-extrabold">
                <Dumbbell className="w-3 h-3" aria-hidden="true" />
                {food.nutrients.protein}g
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#15803D] text-white text-[11px] font-extrabold">
                <Wheat className="w-3 h-3" aria-hidden="true" />
                {food.nutrients.carbs}g
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EAB308] text-slate-950 text-[11px] font-extrabold">
                <Milk className="w-3 h-3" aria-hidden="true" />
                {food.nutrients.fat}g
              </span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {isMyFoodsTab && (
            <button
              type="button"
              onClick={() => openFoodPhotoEditor(food)}
              aria-label={`${t.editFoodPhotoTitle}: ${food.name}`}
              title={hasValidPhoto ? t.changePhotoLabel : t.addPhotoBtn}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-[#1C2026] text-[#475569] dark:text-[#CBD5E1] hover:text-[var(--accent-text)] cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => toggleFavoriteFood(food.id)}
            aria-label={isFav ? `Remove ${food.name} from favorites` : `Favorite ${food.name}`}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-[#1C2026] cursor-pointer shrink-0"
          >
            <Heart
              className={`w-5 h-5 transition-colors ${
                isFav
                  ? 'fill-[#F43F5E] text-[#F43F5E]'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    );
  };

  const renderAiResults = (allowSaveCustom = false) => {
    if (aiLoading) {
      return (
        <div className="p-6 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] flex flex-col items-center justify-center gap-2 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-text)]" aria-hidden="true" />
          <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            {t.analyzingGemini}
          </p>
        </div>
      );
    }

    if (aiError) {
      return (
        <div className="p-4 rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-xs font-semibold text-rose-800 dark:text-rose-200">
          {aiError}
        </div>
      );
    }

    if (aiItems.length === 0) return null;

    const selectedItems = aiItems.filter((item) => item.selected);
    const totalMacros = selectedItems.reduce(
      (acc, item) => {
        const scaled = scaleNutrients(item.nutrients, item.servings);
        return {
          calories: acc.calories + scaled.calories,
          protein: acc.protein + scaled.protein,
          carbs: acc.carbs + scaled.carbs,
          fat: acc.fat + scaled.fat,
        };
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );

    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] overflow-hidden">
          <div className="divide-y divide-[#E2E8F0]/70 dark:divide-[#2E3542]/70 px-3.5">
            {aiItems.map((item, idx) => {
              const scaled = scaleNutrients(item.nutrients, item.servings);
              return (
                <div key={`${item.name}-${idx}`} className="py-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setAiItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, selected: !x.selected } : x))
                        )
                      }
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-start cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                          item.selected
                            ? 'bg-[var(--accent)] border-transparent text-[var(--accent-fg)]'
                            : 'border-slate-400 dark:border-slate-600'
                        }`}
                      >
                        {item.selected && (
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                        )}
                      </span>
                      <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {item.name}
                      </p>
                    </button>

                    <NumericInput
                      allowDecimal
                      min={0.5}
                      max={10}
                      fallbackOnBlur={1}
                      aria-label={`Servings for ${item.name}`}
                      value={item.servings}
                      onValueChange={(val) => {
                        const nextVal = val > 0 ? val : 1;
                        setAiItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, servings: nextVal } : x))
                        );
                      }}
                      className="w-14 min-h-[32px] px-2 rounded-lg border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-sm font-bold text-center tabular-nums text-[#0F172A] dark:text-[#F8FAFC] shrink-0"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 ps-7.5">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#252A34] text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] truncate max-w-[150px]">
                      {item.servingLabel}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EF4444] text-white text-[11px] font-extrabold">
                        <Flame className="w-3 h-3 fill-current" aria-hidden="true" />
                        {scaled.calories} {t.kcal}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#0EA5E9] text-white text-[11px] font-extrabold">
                        {scaled.protein.toFixed(1)}g
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#22C55E] text-white text-[11px] font-extrabold">
                        {scaled.carbs.toFixed(1)}g
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F59E0B] text-white text-[11px] font-extrabold">
                        {scaled.fat.toFixed(1)}g
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-3.5 py-3 border-t border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC]/70 dark:bg-[#171A20] flex flex-wrap items-center gap-1.5 tabular-nums">
            <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8] me-1">
              {t.mealTotalLabel}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EF4444] text-white text-xs font-extrabold">
              <Flame className="w-3 h-3 fill-current" aria-hidden="true" />
              {totalMacros.calories} {t.kcal}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0EA5E9] text-white text-xs font-extrabold">
              <Dumbbell className="w-3 h-3" aria-hidden="true" />
              {totalMacros.protein.toFixed(1)}g
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#22C55E] text-white text-xs font-extrabold">
              <Wheat className="w-3 h-3" aria-hidden="true" />
              {totalMacros.carbs.toFixed(1)}g
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F59E0B] text-white text-xs font-extrabold">
              <Droplet className="w-3 h-3 fill-current" aria-hidden="true" />
              {totalMacros.fat.toFixed(1)}g
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={selectedItems.length === 0}
            onClick={() => handleLogAiItems(false)}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-fg)] text-xs font-extrabold transition-colors cursor-pointer"
          >
            {t.logSelectedTo(mealLabel(mealType))}
          </button>
          {allowSaveCustom && (
            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={() => handleLogAiItems(true)}
              className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#252A34] disabled:opacity-50 text-[#0F172A] dark:text-[#F8FAFC] text-xs font-bold cursor-pointer"
            >
              {t.logAndSaveMyFoods}
            </button>
          )}
        </div>
      </div>
    );
  };

  const inputClass =
    'w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] text-base font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm overscroll-none p-0 sm:p-4 pt-[env(safe-area-inset-top)] ios-modal-backdrop"
      onClick={closeLogMealModal}
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-meal-title"
    >
      <div
        className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#111317] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar: Dedicated Log Food header vs Search / AI header */}
        {aiMode === null && selectedFood ? (
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0 bg-[#FFFFFF] dark:bg-[#111317]">
            <button
              type="button"
              onClick={() => setSelectedFood(null)}
              aria-label={t.backWord}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#F8FAFC] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            </button>

            <div className="min-w-0 flex-1 text-end">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--accent-text)]">
                {t.logFoodBtn}
              </p>
              <h2
                id="log-meal-title"
                className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate"
              >
                {selectedFood.name}
              </h2>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
            <button
              type="button"
              onClick={aiMode ? () => setAiMode(null) : closeLogMealModal}
              aria-label={aiMode ? 'Back to food search' : 'Close log meal modal'}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
            >
              {aiMode ? <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /> : <X className="w-4 h-4" aria-hidden="true" />}
            </button>

            <h2 id="log-meal-title" className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              {aiMode === 'barcode'
                ? t.barcodeIt
                : aiMode === 'ai-scan'
                ? t.aiScanIt
                : aiMode === 'package-scan'
                ? t.packageScan
                : aiMode === 'say-it'
                ? t.sayIt
                : aiMode === 'create-custom'
                ? t.createCustomFood
                : t.logMeal}
            </h2>

            <select
              aria-label="Select meal slot"
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              className="min-h-[42px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              {MEAL_SLOT_IDS.map((id) => (
                <option key={id} value={id}>
                  {mealLabel(id)}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Main Body */}
        <div className="flex-1 min-h-0 overflow-y-auto ios-scroll px-5 py-4 space-y-4">
          {/* Stacked Remaining Macro Bar + Goal Insight / Macro Alert Card */}
          {aiMode === null && (
            <div className="-mx-5 -mt-4 px-5 pt-3 pb-3 border-b border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC]/60 dark:bg-[#171A20] space-y-3">
              {/* Stacked Macro Progress Bar & Inline Legend */}
              <div className="space-y-1.5">
                <div
                  className="h-2 w-full rounded-full bg-[#E5E9F0] dark:bg-[#252A34] overflow-hidden flex gap-0.5"
                  role="img"
                  aria-label={`${t.protein} ${macroPulse.remProtein}g, ${t.carbs} ${macroPulse.remCarbs}g, ${t.fat} ${macroPulse.remFat}g`}
                >
                  {macroPulse.proteinPct > 0 && (
                    <div
                      className="h-full bg-[#2563EB] transition-all duration-300"
                      style={{ width: `${macroPulse.proteinPct}%` }}
                    />
                  )}
                  {macroPulse.carbsPct > 0 && (
                    <div
                      className="h-full bg-[#22C55E] transition-all duration-300"
                      style={{ width: `${macroPulse.carbsPct}%` }}
                    />
                  )}
                  {macroPulse.fatPct > 0 && (
                    <div
                      className="h-full bg-[#EAB308] transition-all duration-300"
                      style={{ width: `${macroPulse.fatPct}%` }}
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] sm:text-xs tabular-nums">
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5">
                    <span className="whitespace-nowrap">
                      <span className="font-bold text-[#2563EB] dark:text-[#60A5FA]">
                        {t.protShortLabel}
                      </span>{' '}
                      <span className="font-medium text-[#475569] dark:text-[#94A3B8]">
                        {t.macroLeftShort(macroPulse.remProtein)}
                      </span>
                    </span>
                    <span className="whitespace-nowrap">
                      <span className="font-bold text-[#16A34A] dark:text-[#4ADE80]">
                        {t.carbs}
                      </span>{' '}
                      <span className="font-medium text-[#475569] dark:text-[#94A3B8]">
                        {t.macroLeftShort(macroPulse.remCarbs)}
                      </span>
                    </span>
                    <span className="whitespace-nowrap">
                      <span className="font-bold text-[#CA8A04] dark:text-[#FACC15]">
                        {t.fat}
                      </span>{' '}
                      <span className="font-medium text-[#475569] dark:text-[#94A3B8]">
                        {t.macroLeftShort(macroPulse.remFat)}
                      </span>
                    </span>
                  </div>

                  <span
                    className={
                      macroPulse.remainingCalories >= 0
                        ? 'font-semibold text-[#334155] dark:text-[#CBD5E1] whitespace-nowrap'
                        : 'font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap'
                    }
                  >
                    {macroPulse.remainingCalories >= 0
                      ? t.kcalLeftShort(macroPulse.remainingCalories.toLocaleString())
                      : t.kcalOverShort(Math.abs(macroPulse.remainingCalories).toLocaleString())}
                  </span>
                </div>
              </div>

              {/* Warm Rounded Goal Insight & Macro Alert Card */}
              <div
                role="status"
                className="rounded-xl border border-[#F5D693] dark:border-amber-700/45 bg-[#FFF9EC] dark:bg-amber-500/10 px-3.5 py-2.5 space-y-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex items-start gap-2 text-xs leading-snug text-[#0F172A] dark:text-amber-100">
                  <Lightbulb
                    className="w-4 h-4 shrink-0 mt-0.5 text-[#F59E0B] fill-[#F59E0B]/25 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <p className="min-w-0 font-medium">
                    <span className="font-extrabold me-1">{t.goalInsightPrefix}</span>
                    <span>{goalInsight.text}</span>
                  </p>
                </div>

                {goalInsight.alert && (
                  <div className="flex items-start gap-2 text-xs leading-snug text-[#0F172A] dark:text-amber-100">
                    <AlertTriangle
                      className="w-4 h-4 shrink-0 mt-0.5 text-[#F59E0B] fill-[#F59E0B]/20 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <p className="min-w-0 font-medium">
                      <span className="font-extrabold me-1">{goalInsight.alert.prefix}</span>
                      <span>{goalInsight.alert.text}</span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {aiMode === null && selectedFood ? (
            <>
              {/* 1. Live Summary Bar */}
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {!selectedFood.noImage && selectedFood.imageUrl && !brokenImageFoodIds[selectedFood.id] && (
                    <img
                      src={selectedFood.imageUrl}
                      alt={selectedFood.name}
                      onError={() =>
                        setBrokenImageFoodIds((prev) => ({ ...prev, [selectedFood.id]: true }))
                      }
                      className="h-12 w-12 shrink-0 rounded-2xl object-cover border border-[#E2E8F0] dark:border-[#2E3542]"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                      {Math.round(nutrientsDraft.calories)} {t.cal}
                    </p>
                    <p className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] truncate mt-0.5 tabular-nums">
                      {formatAmountLabel(wholeAmount, fractionAmount)} × {selectedUnit?.label ?? selectedFood.servingLabel}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1D4ED8] text-white text-xs font-extrabold">
                    <Dumbbell className="w-3 h-3" aria-hidden="true" />
                    {Math.round(nutrientsDraft.protein * 10) / 10}g
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#15803D] text-white text-xs font-extrabold">
                    <Wheat className="w-3 h-3" aria-hidden="true" />
                    {Math.round(nutrientsDraft.carbs * 10) / 10}g
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAB308] text-slate-950 text-xs font-extrabold">
                    <Droplet className="w-3 h-3 fill-current" aria-hidden="true" />
                    {Math.round(nutrientsDraft.fat * 10) / 10}g
                  </span>
                </div>
              </section>

              {/* 2. Serving Size Card */}
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.servingSizeCardTitle}
                  </h3>
                  <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    {selectedFood.category}
                  </span>
                </div>

                {/* Stepper */}
                <div className="flex items-center justify-center gap-4">
                  <button
                    type="button"
                    aria-label="Decrease serving amount"
                    onClick={() => {
                      const step = selectedUnit?.id === 'g' ? 10 : 1;
                      const nextWhole = Math.max(0, wholeAmount - step);
                      const finalWhole = nextWhole === 0 && fractionAmount === 0 ? (selectedUnit?.id === 'g' ? 10 : 1) : nextWhole;
                      setWholeAmount(finalWhole);
                      recomputeFromServing(selectedFood, finalWhole, fractionAmount, selectedUnit);
                    }}
                    className="h-11 w-11 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                  >
                    <Minus className="w-5 h-5" aria-hidden="true" />
                  </button>

                  <NumericInput
                    allowDecimal
                    min={0}
                    max={2000}
                    fallbackOnBlur={1}
                    aria-label={t.servingSizeCardTitle}
                    value={wholeAmount}
                    onValueChange={(val) => {
                      const safe = Math.max(0, val);
                      setWholeAmount(safe);
                      recomputeFromServing(selectedFood, safe, fractionAmount, selectedUnit);
                    }}
                    className="w-28 min-h-[46px] px-3 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-center text-lg font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                  />

                  <button
                    type="button"
                    aria-label="Increase serving amount"
                    onClick={() => {
                      const step = selectedUnit?.id === 'g' ? 10 : 1;
                      const nextWhole = wholeAmount + step;
                      setWholeAmount(nextWhole);
                      recomputeFromServing(selectedFood, nextWhole, fractionAmount, selectedUnit);
                    }}
                    className="h-11 w-11 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Add Fraction */}
                {selectedUnit?.id !== 'g' && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#475569] dark:text-[#94A3B8]">
                      {t.addFractionLabel}
                    </p>
                    <div className="grid grid-cols-6 gap-1.5">
                      {FRACTION_OPTIONS.map((frac) => {
                        const active = Math.abs(fractionAmount - frac.value) < 0.01;
                        return (
                          <button
                            key={frac.label}
                            type="button"
                            onClick={() => {
                              setFractionAmount(frac.value);
                              const safeWhole = wholeAmount === 0 && frac.value === 0 ? 1 : wholeAmount;
                              if (safeWhole !== wholeAmount) setWholeAmount(safeWhole);
                              recomputeFromServing(selectedFood, safeWhole, frac.value, selectedUnit);
                            }}
                            className={`min-h-[38px] rounded-xl text-xs font-extrabold tabular-nums transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                                : 'bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] text-[#0F172A] dark:text-[#F8FAFC]'
                            }`}
                          >
                            {frac.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Unit Selector */}
                <div className="flex flex-wrap gap-2">
                  {selectedUnitOptions.map((opt) => {
                    const active = opt.id === (selectedUnit?.id ?? 'base');
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setActiveUnitId(opt.id);
                          setWholeAmount(opt.defaultWhole);
                          setFractionAmount(0);
                          recomputeFromServing(selectedFood, opt.defaultWhole, 0, opt);
                        }}
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                          active
                            ? 'border-2 border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                            : 'border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Logging Highlight Summary */}
                <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-ring)]/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--accent-soft-text)]">
                    {t.youAreLoggingLabel}
                  </span>
                  <span className="text-xs font-extrabold text-[var(--accent-soft-text)] tabular-nums">
                    {formatAmountLabel(wholeAmount, fractionAmount)} × {selectedUnit?.label ?? selectedFood.servingLabel}
                  </span>
                </div>
              </section>

              {/* 3. Meal Type Card */}
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.mealTypeCardTitle}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MEAL_SLOT_IDS.map((slot) => {
                    const active = mealType === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setMealType(slot)}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                          active
                            ? 'border-2 border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                            : 'border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1]'
                        }`}
                      >
                        {mealLabel(slot)}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Nutrition Card (2x2 Grid) */}
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.nutritionCardTitle}
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      id: 'calories' as const,
                      label: t.calories,
                      unit: t.cal,
                      iconBg: 'bg-[#FF5722] text-white',
                      Icon: Flame,
                      allowDecimal: true,
                    },
                    {
                      id: 'protein' as const,
                      label: t.protein,
                      unit: 'g',
                      iconBg: 'bg-[#1D4ED8] text-white',
                      Icon: Dumbbell,
                      allowDecimal: true,
                    },
                    {
                      id: 'carbs' as const,
                      label: t.carbs,
                      unit: 'g',
                      iconBg: 'bg-[#15803D] text-white',
                      Icon: Wheat,
                      allowDecimal: true,
                    },
                    {
                      id: 'fat' as const,
                      label: t.fat,
                      unit: 'g',
                      iconBg: 'bg-[#EAB308] text-slate-950',
                      Icon: Droplet,
                      allowDecimal: true,
                    },
                  ].map(({ id, label, unit, iconBg, Icon, allowDecimal }) => (
                    <div
                      key={id}
                      className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] p-3 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <label
                          htmlFor={`detail-nut-${id}`}
                          className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate"
                        >
                          {label}
                        </label>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <NumericInput
                          id={`detail-nut-${id}`}
                          allowDecimal={allowDecimal}
                          min={0}
                          value={Math.round(nutrientsDraft[id] * 10) / 10}
                          onValueChange={(val) =>
                            setNutrientsDraft((prev) => ({
                              ...prev,
                              [id]: Math.max(0, val),
                            }))
                          }
                          className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-base font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                        />
                        <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8] shrink-0">
                          {unit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 5. Advanced Nutrition Card (2x2 + 1 Grid) */}
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.advancedNutritionTitle}
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      id: 'sugar' as const,
                      label: t.sugar,
                      unit: 'g',
                      iconBg: 'bg-[#EC4899] text-white',
                      Icon: Box,
                      fullSpan: false,
                    },
                    {
                      id: 'sodium' as const,
                      label: t.sodium,
                      unit: 'mg',
                      iconBg: 'bg-[#9333EA] text-white',
                      Icon: ShieldAlert,
                      fullSpan: false,
                    },
                    {
                      id: 'fiber' as const,
                      label: t.fiber,
                      unit: 'g',
                      iconBg: 'bg-[#22C55E] text-white',
                      Icon: Sprout,
                      fullSpan: false,
                    },
                    {
                      id: 'saturatedFat' as const,
                      label: t.satFat,
                      unit: 'g',
                      iconBg: 'bg-[#F97316] text-white',
                      Icon: Flame,
                      fullSpan: false,
                    },
                    {
                      id: 'unsaturatedFat' as const,
                      label: t.unsatFat,
                      unit: 'g',
                      iconBg: 'bg-[#0D9488] text-white',
                      Icon: Heart,
                      fullSpan: true,
                    },
                  ].map(({ id, label, unit, iconBg, Icon, fullSpan }) => (
                    <div
                      key={id}
                      className={`rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] p-3 space-y-2 ${
                        fullSpan ? 'col-span-2' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <label
                          htmlFor={`detail-adv-${id}`}
                          className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate"
                        >
                          {label}
                        </label>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <NumericInput
                          id={`detail-adv-${id}`}
                          allowDecimal
                          min={0}
                          value={Math.round(nutrientsDraft[id] * 10) / 10}
                          onValueChange={(val) =>
                            setNutrientsDraft((prev) => ({
                              ...prev,
                              [id]: Math.max(0, val),
                            }))
                          }
                          className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-base font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                        />
                        <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8] shrink-0">
                          {unit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : aiMode === null && (
            <>
              {/* 3-Tab Segmented Control: Search | My Foods | Favorites */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542]">
                {(
                  [
                    { id: 'search', label: t.searchWord },
                    { id: 'my-foods', label: t.myFoods },
                    { id: 'favorites', label: t.favoritesWord },
                  ] as { id: LogTab; label: string }[]
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setSelectedFood(null);
                      }}
                      className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* 4 Unlocked AI Action Tiles: Barcode It | AI Scan It | Package Scan | Say It */}
              {activeTab === 'search' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openAiMode('barcode')}
                    className="min-h-[52px] px-3 py-2.5 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] hover:border-[var(--accent-ring)] flex items-center justify-center gap-2 text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Barcode className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                    <span>{t.barcodeIt}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openAiMode('ai-scan')}
                    className="min-h-[52px] px-3 py-2.5 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] hover:border-[var(--accent-ring)] flex items-center justify-center gap-2 text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ScanLine className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                    <span>{t.aiScanIt}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openAiMode('package-scan')}
                    className="min-h-[52px] px-3 py-2.5 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] hover:border-[var(--accent-ring)] flex items-center justify-center gap-2 text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                    <span>{t.packageScan}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openAiMode('say-it')}
                    className="min-h-[52px] px-3 py-2.5 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] hover:border-[var(--accent-ring)] flex items-center justify-center gap-2 text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Mic className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                    <span>{t.sayIt}</span>
                  </button>
                </div>
              )}

              {/* Search Input */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-[var(--accent-text)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.searchFoodsPlaceholder}
                    className="w-full min-h-[44px] ps-10 pe-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#475569] dark:placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                  />
                </div>
                {activeTab === 'my-foods' && (
                  <button
                    type="button"
                    onClick={() => openAiMode('create-custom')}
                    className="min-h-[44px] px-3.5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>{t.newFood}</span>
                  </button>
                )}
              </div>

              {/* Recent Foods (when Search tab & no search query) */}
                  {activeTab === 'search' && !query.trim() && (
                    <div className="space-y-2.5">
                      <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                        {t.recentFoods}
                      </h3>
                      <div className="space-y-2.5">{recentFoods.map(renderFoodCard)}</div>
                    </div>
                  )}

                  {/* Main Food List */}
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                      {activeTab === 'search'
                        ? query.trim()
                          ? t.searchResults
                          : t.popularFoods
                        : activeTab === 'my-foods'
                        ? t.myCustomFoods
                        : t.favoritedFoods}
                    </h3>

                    {filteredFoods.length === 0 ? (
                      <div className="p-6 rounded-2xl border border-dashed border-[#E2E8F0] dark:border-[#2E3542] text-center space-y-2">
                        <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                          {activeTab === 'favorites' ? t.emptyFavFoods : t.emptySearchFoods}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">{filteredFoods.map(renderFoodCard)}</div>
                    )}
                  </div>
            </>
          )}

          {/* AI SCAN IT & PACKAGE SCAN PANEL */}
          {(aiMode === 'ai-scan' || aiMode === 'package-scan') && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl border border-dashed border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1C2026] text-center space-y-3">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Uploaded food preview"
                    className="w-full max-h-52 object-cover rounded-xl mx-auto"
                  />
                ) : (
                  <div className="py-4 space-y-2">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)]">
                      {aiMode === 'package-scan' ? (
                        <FileText className="w-6 h-6" aria-hidden="true" />
                      ) : (
                        <Camera className="w-6 h-6" aria-hidden="true" />
                      )}
                    </span>
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                      {aiMode === 'package-scan'
                        ? t.uploadNutritionLabel
                        : t.uploadMealPhoto}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                      {aiMode === 'package-scan'
                        ? t.uploadNutritionDesc
                        : t.uploadMealDesc}
                    </p>
                  </div>
                )}

                <label className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>{imagePreview ? t.chooseAnotherPhoto : t.selectCapturePhoto}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) {
                        handleImageAnalysis(file, aiMode === 'package-scan' ? 'package' : 'meal');
                      }
                    }}
                  />
                </label>
              </div>

              {renderAiResults(aiMode === 'package-scan')}
            </div>
          )}

          {/* BARCODE IT PANEL */}
          {aiMode === 'barcode' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] space-y-3">
                <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.enterBarcodeLabel}
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="e.g. 3017620422003"
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => handleBarcodeLookup(barcodeInput)}
                    className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.lookUp}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-[#475569] dark:text-[#94A3B8] font-semibold">{t.tryWord}</span>
                  {[
                    { code: '3017620422003', label: 'Nutella (3017620422003)' },
                    { code: '038000138416', label: 'Pringles (038000138416)' },
                  ].map((sample) => (
                    <button
                      key={sample.code}
                      type="button"
                      onClick={() => {
                        setBarcodeInput(sample.code);
                        handleBarcodeLookup(sample.code);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-200/80 dark:bg-[#252A34] text-[#0F172A] dark:text-[#CBD5E1] font-semibold cursor-pointer"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-dashed border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1C2026] text-center space-y-2.5">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                  {t.orSnapBarcode}
                </p>
                <label className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#252A34] text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer">
                  <Camera className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                  <span>{t.scanBarcodePhoto}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) handleImageAnalysis(file, 'barcode');
                    }}
                  />
                </label>
              </div>

              {renderAiResults(true)}
            </div>
          )}

          {/* SAY IT PANEL (Voice Recording + Natural Language Meal Parser) */}
          {aiMode === 'say-it' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] flex flex-col items-center text-center gap-3">
                <button
                  type="button"
                  onClick={toggleRecording}
                  className={`h-16 w-16 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                    isRecording
                      ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/30'
                      : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]'
                  }`}
                  aria-label={isRecording ? 'Stop voice recording' : 'Start voice recording'}
                >
                  {isRecording ? (
                    <Square className="w-6 h-6 fill-current" aria-hidden="true" />
                  ) : (
                    <Mic className="w-7 h-7" aria-hidden="true" />
                  )}
                </button>
                <div>
                  <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {isRecording ? t.listeningStop : t.tapMicSayMeal}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                    {t.voiceTranscribedDesc}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <label htmlFor="say-it-text" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1]">
                  {t.orDescribeMeal}
                </label>
                <textarea
                  id="say-it-text"
                  rows={3}
                  value={sayText}
                  onChange={(e) => setSayText(e.target.value)}
                  placeholder={t.sayMealPlaceholder}
                  className="w-full p-3 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] text-sm text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSayText('Grilled salmon 160g with 1 cup quinoa and roasted broccoli')
                    }
                    className="text-xs font-semibold text-[var(--accent-text)] underline cursor-pointer"
                  >
                    {t.tryExampleMeal}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSayItParse({ transcript: sayText })}
                    className="min-h-[42px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    {t.analyzeDescription}
                  </button>
                </div>
              </div>

              {renderAiResults(false)}
            </div>
          )}

          {/* CREATE CUSTOM FOOD PANEL */}
          {aiMode === 'create-custom' && (
            <form onSubmit={handleCustomSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cf-name" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    {t.foodNameLabel}
                  </label>
                  <input
                    id="cf-name"
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Turkey Protein Bowl"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="cf-serv" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    {t.servingSizeLabel}
                  </label>
                  <input
                    id="cf-serv"
                    type="text"
                    value={customServing}
                    onChange={(e) => setCustomServing(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="cf-cal" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.calories}</label>
                  <NumericInput id="cf-cal" allowDecimal min={0} emptyWhenZero required value={customNutrients.calories} onValueChange={(num) => updateCustomNutrient('calories', String(num))} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="cf-pro" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.proteinG}</label>
                  <NumericInput id="cf-pro" allowDecimal min={0} emptyWhenZero value={customNutrients.protein} onValueChange={(num) => updateCustomNutrient('protein', String(num))} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="cf-car" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.carbsG}</label>
                  <NumericInput id="cf-car" allowDecimal min={0} emptyWhenZero value={customNutrients.carbs} onValueChange={(num) => updateCustomNutrient('carbs', String(num))} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="cf-fat" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.fatG}</label>
                  <NumericInput id="cf-fat" allowDecimal min={0} emptyWhenZero value={customNutrients.fat} onValueChange={(num) => updateCustomNutrient('fat', String(num))} className={inputClass} />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label htmlFor="cf-sug" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.sugarG}</label>
                  <NumericInput id="cf-sug" allowDecimal min={0} emptyWhenZero value={customNutrients.sugar} onValueChange={(num) => updateCustomNutrient('sugar', String(num))} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="cf-sod" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.sodiumMg}</label>
                  <NumericInput id="cf-sod" allowDecimal min={0} emptyWhenZero value={customNutrients.sodium} onValueChange={(num) => updateCustomNutrient('sodium', String(num))} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="cf-fib" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.fiberG}</label>
                  <NumericInput id="cf-fib" allowDecimal min={0} emptyWhenZero value={customNutrients.fiber} onValueChange={(num) => updateCustomNutrient('fiber', String(num))} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="cf-sat" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.satFatG}</label>
                  <NumericInput id="cf-sat" allowDecimal min={0} emptyWhenZero value={customNutrients.saturatedFat} onValueChange={(num) => updateCustomNutrient('saturatedFat', String(num))} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="cf-uns" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.unsatFatG}</label>
                  <NumericInput id="cf-uns" allowDecimal min={0} emptyWhenZero value={customNutrients.unsaturatedFat} onValueChange={(num) => updateCustomNutrient('unsaturatedFat', String(num))} className={inputClass} />
                </div>
              </div>

              {/* Optional Dish Photo Picker inside Create Custom Food */}
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.dishPhotoOptionalLabel}
                  </span>
                  {customImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomImageUrl(undefined);
                        setCustomPhotoUrlInput('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.removePhotoBtn}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {customImageUrl ? (
                    <img
                      src={customImageUrl}
                      alt={customName || t.dishPhotoOptionalLabel}
                      className="h-14 w-14 shrink-0 rounded-2xl object-cover border border-[#E2E8F0] dark:border-[#2E3542]"
                    />
                  ) : (
                    <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-200 dark:bg-[#252A34] text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD5E1] dark:border-[#334155]">
                      <Camera className="w-5 h-5" aria-hidden="true" />
                    </span>
                  )}

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#252A34] text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                        <span>{customImageUrl ? t.changePhotoLabel : t.uploadPhotoBtn}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) void handleFoodPhotoUpload(file);
                          }}
                        />
                      </label>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={customPhotoUrlInput}
                        onChange={(e) => {
                          setCustomPhotoUrlInput(e.target.value);
                          setCustomPhotoError(null);
                        }}
                        placeholder={t.pasteImageUrlPlaceholder}
                        className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#252A34] text-xs text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const normalized = normalizeManualImageUrl(customPhotoUrlInput);
                          if (!normalized) {
                            setCustomPhotoError(
                              lang === 'ar' ? 'أدخل رابط صورة صالح يبدأ بـ https://' : 'Enter a valid image URL starting with https://'
                            );
                            return;
                          }
                          setCustomPhotoError(null);
                          setCustomImageUrl(normalized);
                        }}
                        className="min-h-[36px] px-3 rounded-xl bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A] text-xs font-extrabold cursor-pointer shrink-0"
                      >
                        {t.applyUrlBtn}
                      </button>
                    </div>
                  </div>
                </div>

                {customPhotoError && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {customPhotoError}
                  </p>
                )}

                <div className="flex items-center gap-2 overflow-x-auto pb-1 ios-scroll">
                  {RECIPE_IMAGE_PRESETS.slice(0, 10).map((preset) => {
                    const selected = customImageUrl === preset.src;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setCustomPhotoError(null);
                          setCustomImageUrl(preset.src);
                        }}
                        title={lang === 'ar' ? preset.labelAr : preset.label}
                        className={`shrink-0 h-11 w-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                          selected
                            ? 'border-[var(--accent-ring)] ring-2 ring-[var(--accent-ring)]/40'
                            : 'border-[#E2E8F0] dark:border-[#2E3542] opacity-85 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={preset.src}
                          alt={lang === 'ar' ? preset.labelAr : preset.label}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold transition-colors cursor-pointer"
              >
                {t.saveToMyFoodsAndLog}
              </button>
            </form>
          )}
        </div>

        {/* Sticky Bottom CTA for Dedicated Log Food Detail View */}
        {aiMode === null && selectedFood && (
          <div className="px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#111317] shrink-0">
            <button
              type="button"
              onClick={handleLogSelectedFood}
              className="w-full min-h-[48px] rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm sm:text-base font-extrabold shadow-sm transition-colors cursor-pointer"
            >
              {t.logFoodBtn} · {Math.round(nutrientsDraft.calories)} {t.cal}
            </button>
          </div>
        )}

        {/* Inline Manual Dish Photo Editor Modal for "My Foods" */}
        {editingFoodPhoto && (
          <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => setEditingFoodPhoto(null)}
            role="dialog"
            aria-modal="true"
            aria-label={t.editFoodPhotoTitle}
          >
            <div
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#111317] border border-[#E2E8F0] dark:border-[#2E3542] p-5 space-y-4 shadow-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--accent-text)]">
                    {t.editFoodPhotoTitle}
                  </p>
                  <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                    {editingFoodPhoto.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingFoodPhoto(null)}
                  aria-label="Close photo editor"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-3.5">
                {!editingFoodPhoto.noImage && editingFoodPhoto.imageUrl && !brokenImageFoodIds[editingFoodPhoto.id] ? (
                  <img
                    src={editingFoodPhoto.imageUrl}
                    alt={editingFoodPhoto.name}
                    onError={() =>
                      setBrokenImageFoodIds((prev) => ({
                        ...prev,
                        [editingFoodPhoto.id]: true,
                      }))
                    }
                    className="h-16 w-16 shrink-0 rounded-2xl object-cover border border-[#E2E8F0] dark:border-[#2E3542]"
                  />
                ) : (
                  <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-200 dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] border border-[#E2E8F0] dark:border-[#2E3542]">
                    <FoodTileIcon type={editingFoodPhoto.iconType} />
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer">
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>{t.uploadPhotoBtn}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void handleFoodPhotoUpload(file, editingFoodPhoto.id);
                      }}
                    />
                  </label>

                  {!editingFoodPhoto.noImage && editingFoodPhoto.imageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        persistFoodPhoto(editingFoodPhoto.id, undefined);
                        setFoodPhotoUrlInput('');
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.removePhotoBtn}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Link2
                      className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <input
                      type="url"
                      value={foodPhotoUrlInput}
                      onChange={(e) => {
                        setFoodPhotoUrlInput(e.target.value);
                        setFoodPhotoError(null);
                      }}
                      placeholder={t.pasteImageUrlPlaceholder}
                      className="w-full min-h-[40px] ps-8 pe-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#1C2026] text-xs text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const normalized = normalizeManualImageUrl(foodPhotoUrlInput);
                      if (!normalized) {
                        setFoodPhotoError(
                          lang === 'ar'
                            ? 'أدخل رابط صورة صالح يبدأ بـ https://'
                            : 'Enter a valid image URL starting with https://'
                        );
                        return;
                      }
                      setFoodPhotoError(null);
                      persistFoodPhoto(editingFoodPhoto.id, normalized);
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A] text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    {t.applyUrlBtn}
                  </button>
                </div>
                {foodPhotoError && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {foodPhotoError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto ios-scroll p-0.5">
                {RECIPE_IMAGE_PRESETS.slice(0, 12).map((preset) => {
                  const selected = editingFoodPhoto.imageUrl === preset.src;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setFoodPhotoError(null);
                        persistFoodPhoto(editingFoodPhoto.id, preset.src);
                      }}
                      title={lang === 'ar' ? preset.labelAr : preset.label}
                      className={`h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--accent-ring)] ring-2 ring-[var(--accent-ring)]/40'
                          : 'border-[#E2E8F0] dark:border-[#2E3542] opacity-85 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.src}
                        alt={lang === 'ar' ? preset.labelAr : preset.label}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
