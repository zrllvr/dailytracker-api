import { apiUrl } from '../../utils/api';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Camera,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  ImageOff,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { STORAGE_KEYS, useApp } from '../../context/AppContext';
import { FOOD_CATALOG } from '../../data/foodCatalog';
import { MealType, Nutrients, Recipe, RecipeCategory, RecipeIngredient } from '../../types/tracker';
import { computeRecipePerServing, emptyNutrients } from '../../utils/nutritionUtils';
import { useT } from '../../i18n/translations';
import { useModalScrollLock } from '../../utils/useModalScrollLock';
import { NumericInput } from '../common/NumericInput';
import {
  compressDataUrlImage,
  compressMealImageFile,
  getFallbackRealDishPhoto,
  getRecipeImage,
  matchExactDishStudioImage,
  RECIPE_CARD_IMAGES,
  RECIPE_IMAGE_PRESETS,
} from '../../utils/recipeCardAssets';
import { matchesSearchQuery } from '../../utils/searchUtils';

type RecipesViewMode = 'hub' | 'my-recipes' | 'community' | 'ai-chef' | 'ai-import';
type SavedRecipeFilter = 'All' | 'Favorites' | RecipeCategory;

const SAVED_RECIPE_FILTERS: SavedRecipeFilter[] = [
  'All',
  'Favorites',
  'High Protein',
  'Algerian',
  'Quick Breakfast',
  'Low Carb',
  'Balanced',
  'Snacks',
];

const COMMUNITY_PICKS: Recipe[] = [
  {
    id: 'comm-1',
    name: 'Mediterranean Herb Chicken Bowl',
    category: 'High Protein',
    prepMinutes: 20,
    servings: 2,
    favorite: false,
    ingredients: [
      {
        id: 'ci-1',
        name: 'Chicken Breast (cooked)',
        amount: '300g',
        nutrients: { calories: 495, protein: 93, carbs: 0, fat: 10.8, sugar: 0, sodium: 222, fiber: 0, saturatedFat: 3, unsaturatedFat: 7.2 },
      },
      {
        id: 'ci-2',
        name: 'Cooked Quinoa',
        amount: '200g',
        nutrients: { calories: 240, protein: 8.8, carbs: 42.6, fat: 3.8, sugar: 1.8, sodium: 14, fiber: 5.6, saturatedFat: 0.4, unsaturatedFat: 3.2 },
      },
      {
        id: 'ci-3',
        name: 'Avocado & Cherry Tomatoes',
        amount: '150g',
        nutrients: { calories: 195, protein: 2.5, carbs: 11, fat: 16, sugar: 3, sodium: 15, fiber: 7, saturatedFat: 2.2, unsaturatedFat: 13 },
      },
    ],
    perServingNutrients: { calories: 465, protein: 52.2, carbs: 26.8, fat: 15.3, sugar: 2.4, sodium: 126, fiber: 6.3, saturatedFat: 2.8, unsaturatedFat: 11.7 },
  },
  {
    id: 'comm-2',
    name: 'Berry Almond Protein Overnight Oats',
    category: 'Quick Breakfast',
    prepMinutes: 5,
    servings: 1,
    favorite: false,
    ingredients: [
      {
        id: 'ci-4',
        name: 'Rolled Oats',
        amount: '60g',
        nutrients: { calories: 230, protein: 8, carbs: 40, fat: 4.2, sugar: 1, sodium: 3, fiber: 6, saturatedFat: 0.8, unsaturatedFat: 3.2 },
      },
      {
        id: 'ci-5',
        name: 'Greek Yogurt & Protein Scoop',
        amount: '180g',
        nutrients: { calories: 210, protein: 35, carbs: 7, fat: 2, sugar: 5, sodium: 140, fiber: 0, saturatedFat: 0.5, unsaturatedFat: 1 },
      },
      {
        id: 'ci-6',
        name: 'Mixed Berries & Chia',
        amount: '90g',
        nutrients: { calories: 85, protein: 2.2, carbs: 13, fat: 2.8, sugar: 5.5, sodium: 4, fiber: 5.5, saturatedFat: 0.3, unsaturatedFat: 2.2 },
      },
    ],
    perServingNutrients: { calories: 525, protein: 45.2, carbs: 60, fat: 9, sugar: 11.5, sodium: 147, fiber: 11.5, saturatedFat: 1.6, unsaturatedFat: 6.4 },
  },
  {
    id: 'comm-3',
    name: 'Garlic Lemon Salmon & Broccoli',
    category: 'Low Carb',
    prepMinutes: 18,
    servings: 2,
    favorite: false,
    ingredients: [
      {
        id: 'ci-7',
        name: 'Atlantic Salmon Fillet',
        amount: '340g',
        nutrients: { calories: 700, protein: 68, carbs: 0, fat: 44, sugar: 0, sodium: 190, fiber: 0, saturatedFat: 10, unsaturatedFat: 32 },
      },
      {
        id: 'ci-8',
        name: 'Roasted Broccoli & Olive Oil',
        amount: '250g',
        nutrients: { calories: 170, protein: 6.5, carbs: 14, fat: 10, sugar: 3.4, sodium: 80, fiber: 6.5, saturatedFat: 1.4, unsaturatedFat: 8.2 },
      },
    ],
    perServingNutrients: { calories: 435, protein: 37.3, carbs: 7, fat: 27, sugar: 1.7, sodium: 135, fiber: 3.3, saturatedFat: 5.7, unsaturatedFat: 20.1 },
  },
  {
    id: 'comm-4',
    name: 'Cinnamon Cottage Cheese Berry Parfait',
    category: 'Snacks',
    prepMinutes: 4,
    servings: 1,
    favorite: false,
    ingredients: [
      {
        id: 'ci-9',
        name: 'Low-Fat Cottage Cheese',
        amount: '200g',
        nutrients: { calories: 164, protein: 24, carbs: 7, fat: 3.5, sugar: 6, sodium: 560, fiber: 0, saturatedFat: 2, unsaturatedFat: 1.1 },
      },
      {
        id: 'ci-10',
        name: 'Blueberries & Walnuts',
        amount: '65g',
        nutrients: { calories: 115, protein: 2.5, carbs: 9, fat: 8.2, sugar: 5, sodium: 2, fiber: 2.5, saturatedFat: 0.8, unsaturatedFat: 7.2 },
      },
    ],
    perServingNutrients: { calories: 279, protein: 26.5, carbs: 16, fat: 11.7, sugar: 11, sodium: 562, fiber: 2.5, saturatedFat: 2.8, unsaturatedFat: 8.3 },
  },
];

interface AssistantMealResult {
  mealName: string;
  englishDishName?: string;
  description?: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  summary: string;
  category: RecipeCategory;
  prepMinutes: number;
  servings: number;
  ingredients?: RecipeIngredient[];
  imageSearchQueries?: string[];
  imageUrl?: string;
  imageStatus?: 'loading' | 'ready' | 'fallback';
  noImage?: boolean;
}

interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meal?: AssistantMealResult;
  error?: boolean;
  logged?: boolean;
  mealSlot?: MealType;
  savedRecipeId?: string;
  savedFoodId?: string;
  prompt?: string;
}

interface ImportedRecipeDraft {
  name: string;
  englishDishName?: string;
  description?: string;
  imageSearchQueries?: string[];
  category: RecipeCategory;
  prepMinutes: number;
  servings: number;
  imageUrl?: string;
  imageStatus?: 'loading' | 'ready' | 'fallback';
  ingredients: RecipeIngredient[];
  perServingNutrients: Nutrients;
}

function loadSavedRecipeChat(): AssistantChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.recipeChat);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AssistantChatMessage[]) : [];
  } catch {
    return [];
  }
}

function saveRecipeChat(messages: AssistantChatMessage[]): void {
  const recent = messages.slice(-40).map((m) =>
    m.meal?.imageStatus === 'loading'
      ? { ...m, meal: { ...m.meal, imageStatus: undefined } }
      : m
  );
  try {
    localStorage.setItem(STORAGE_KEYS.recipeChat, JSON.stringify(recent));
  } catch {
    // If base64 images push chat history near quota, strip imageUrl from older messages first
    try {
      const compact = recent.map((m, idx) =>
        idx < recent.length - 6 && m.meal?.imageUrl?.startsWith('data:')
          ? { ...m, meal: { ...m.meal, imageUrl: undefined } }
          : m
      );
      localStorage.setItem(STORAGE_KEYS.recipeChat, JSON.stringify(compact));
    } catch {
      // ignore storage errors
    }
  }
}

export function RecipesScreen() {
  const {
    state,
    selectedDate,
    todayKey,
    addRecipe,
    updateRecipe,
    addMeal,
    addCustomFood,
    updateCustomFood,
    toggleFavoriteFood,
    toggleRecipeFavorite,
    deleteRecipe,
    logRecipeToMeal,
    tabResetCounts,
  } = useApp();
  const { t, lang, recipeCatLabel, mealLabel } = useT();

  const [viewMode, setViewMode] = useState<RecipesViewMode>('hub');
  const [filter, setFilter] = useState<SavedRecipeFilter>('All');
  const [search, setSearch] = useState('');
  const [logTargetMeal, setLogTargetMeal] = useState<Record<string, MealType>>({});
  const [expandedRecipeIds, setExpandedRecipeIds] = useState<Record<string, boolean>>({});
  const [loggedBanner, setLoggedBanner] = useState<string | null>(null);

  // Recipe Builder / Editor Modal State
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<RecipeCategory>('High Protein');
  const [prepMinutes, setPrepMinutes] = useState(15);
  const [servings, setServings] = useState(2);
  const [servingLabel, setServingLabel] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [stepsText, setStepsText] = useState('');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);

  // Custom ingredient inputs
  const [ingName, setIngName] = useState('');
  const [ingAmount, setIngAmount] = useState('100g');
  const [ingNutrients, setIngNutrients] = useState<Nutrients>(emptyNutrients());

  // Dedicated AI Import State
  const [importSource, setImportSource] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importedDraft, setImportedDraft] = useState<ImportedRecipeDraft | null>(null);
  const [importSlot, setImportSlot] = useState<MealType>('lunch');

  useModalScrollLock(builderOpen);

  useEffect(() => {
    if (tabResetCounts.recipes > 0) {
      setViewMode('hub');
      setBuilderOpen(false);
      setEditingRecipeId(null);
      setExpandedRecipeIds({});
    }
  }, [tabResetCounts.recipes]);

  // Dedicated AI Chef Chat State (persisted immediately to localStorage)
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<AssistantChatMessage[]>(loadSavedRecipeChat);
  const [showChefImages, setShowChefImages] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.myChefShowImages) !== 'false';
    } catch {
      return true;
    }
  });
  const [includePhotoInNextMeal, setIncludePhotoInNextMeal] = useState<boolean>(true);
  const chatMessagesRef = useRef<AssistantChatMessage[]>(chatMessages);
  chatMessagesRef.current = chatMessages;
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const hydratedImageMsgIdsRef = useRef<Set<string>>(new Set());

  const toggleChefImages = () => {
    setShowChefImages((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEYS.myChefShowImages, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const commitChatMessages = (
    updater: (prev: AssistantChatMessage[]) => AssistantChatMessage[]
  ) => {
    const next = updater(chatMessagesRef.current);
    chatMessagesRef.current = next;
    saveRecipeChat(next);
    setChatMessages(next);
  };

  useEffect(() => {
    saveRecipeChat(chatMessages);
  }, [chatMessages]);

  useEffect(() => {
    if (viewMode === 'ai-chef' && chatMessages.length > 0) {
      const timer = window.setTimeout(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [viewMode, chatMessages.length]);

  useEffect(() => {
    const onRestored = () => {
      const restored = loadSavedRecipeChat();
      chatMessagesRef.current = restored;
      setChatMessages(restored);
    };
    window.addEventListener('chowhabit:chat-restored', onRestored);
    return () => window.removeEventListener('chowhabit:chat-restored', onRestored);
  }, []);

  const resolveAccurateDishImage = async (params: {
    mealName: string;
    englishDishName?: string;
    description?: string;
    ingredients?: string[];
    imageSearchQueries?: string[];
  }): Promise<{ imageUrl?: string; status: 'ready' | 'fallback' }> => {
    const strictLocal = matchExactDishStudioImage({
      name: params.mealName,
      englishDishName: params.englishDishName,
      ingredients: params.ingredients,
    });
    if (strictLocal) {
      return { imageUrl: strictLocal, status: 'ready' };
    }

    try {
      const imgRes = await fetch(apiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (!imgRes.ok) {
        return { status: 'fallback' };
      }
      const imgData = (await imgRes.json()) as {
        matched?: boolean;
        imageUrl?: string | null;
      };
      if (imgData.matched && imgData.imageUrl) {
        const compressed = await compressDataUrlImage(imgData.imageUrl, 760, 0.84);
        return { imageUrl: compressed, status: 'ready' };
      }
    } catch {
      // Fall back cleanly if network lookup fails
    }
    return { status: 'fallback' };
  };

  useEffect(() => {
    if (viewMode !== 'ai-chef' || !showChefImages) return;
    const unhydrated = chatMessages.filter(
      (m) =>
        m.role === 'assistant' &&
        m.meal &&
        !m.meal.noImage &&
        !m.meal.imageUrl &&
        m.meal.imageStatus !== 'loading' &&
        !hydratedImageMsgIdsRef.current.has(m.id)
    );
    if (unhydrated.length === 0) return;

    for (const msg of unhydrated.slice(-2)) {
      const meal = msg.meal!;
      hydratedImageMsgIdsRef.current.add(msg.id);
      const ingNames = (meal.ingredients ?? []).map((i) => i.name);
      const strictLocal = matchExactDishStudioImage({
        name: meal.mealName,
        englishDishName: meal.englishDishName,
        ingredients: ingNames,
      });

      if (strictLocal) {
        commitChatMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id && m.meal
              ? { ...m, meal: { ...m.meal, imageUrl: strictLocal, imageStatus: 'ready', noImage: false } }
              : m
          )
        );
        if (msg.savedRecipeId) {
          updateRecipe(msg.savedRecipeId, { imageUrl: strictLocal, noImage: false });
        }
        if (msg.savedFoodId) {
          const linkedFood = state.customFoods.find((f) => f.id === msg.savedFoodId);
          if (linkedFood && !linkedFood.noImage) {
            updateCustomFood(msg.savedFoodId, { imageUrl: strictLocal, noImage: false });
          }
        }
        continue;
      }

      commitChatMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id && m.meal
            ? { ...m, meal: { ...m.meal, imageStatus: 'loading' } }
            : m
        )
      );

      void resolveAccurateDishImage({
        mealName: meal.mealName,
        englishDishName: meal.englishDishName,
        description: meal.description || msg.text,
        ingredients: ingNames.length > 0 ? ingNames : msg.prompt ? [msg.prompt] : [],
        imageSearchQueries: meal.imageSearchQueries,
      }).then(({ imageUrl: resolved, status }) => {
        let linkedSavedId: string | undefined;
        let linkedFoodId: string | undefined;
        commitChatMessages((prev) =>
          prev.map((m) => {
            if (m.id !== msg.id || !m.meal || m.meal.noImage) return m;
            linkedSavedId = m.savedRecipeId;
            linkedFoodId = m.savedFoodId;
            return {
              ...m,
              meal: {
                ...m.meal,
                imageUrl: resolved || m.meal.imageUrl,
                imageStatus: status,
              },
            };
          })
        );
        if (resolved && linkedSavedId) {
          updateRecipe(linkedSavedId, { imageUrl: resolved, noImage: false });
        }
        if (resolved && linkedFoodId) {
          updateCustomFood(linkedFoodId, { imageUrl: resolved, noImage: false });
        }
      });
    }
  }, [viewMode, showChefImages, chatMessages]);

  const savedRecipeNames = useMemo(
    () => new Set(state.recipes.map((r) => r.name.trim().toLowerCase())),
    [state.recipes]
  );

  const filteredSavedRecipes = useMemo(() => {
    return state.recipes.filter((r) => {
      if (filter === 'Favorites' && !r.favorite) return false;
      if (filter !== 'All' && filter !== 'Favorites' && r.category !== filter) return false;
      if (
        search.trim() &&
        !matchesSearchQuery(search, [r.name, r.category, r.servingLabel, r.keywords])
      ) {
        return false;
      }
      return true;
    });
  }, [state.recipes, filter, search]);

  const previewPerServing = useMemo(
    () => computeRecipePerServing(ingredients, servings),
    [ingredients, servings]
  );

  const activeBuilderPreviewImage = useMemo(
    () =>
      imageUrl ||
      getRecipeImage({
        id: editingRecipeId || 'new-recipe',
        name: name || category,
        category,
      }),
    [imageUrl, editingRecipeId, name, category]
  );

  const showBanner = (msg: string) => {
    setLoggedBanner(msg);
    window.setTimeout(() => setLoggedBanner(null), 2600);
  };

  const openCreateBuilder = () => {
    setEditingRecipeId(null);
    setName('');
    setCategory('High Protein');
    setPrepMinutes(15);
    setServings(2);
    setServingLabel('');
    setImageUrl(undefined);
    setStepsText('');
    setIngredients([]);
    setIngName('');
    setIngAmount('100g');
    setIngNutrients(emptyNutrients());
    setBuilderOpen(true);
  };

  const openEditBuilder = (recipe: Recipe) => {
    setEditingRecipeId(recipe.id);
    setName(recipe.name);
    setCategory(recipe.category);
    setPrepMinutes(recipe.prepMinutes);
    setServings(recipe.servings);
    setServingLabel(recipe.servingLabel ?? '');
    setImageUrl(recipe.imageUrl);
    setStepsText((recipe.steps ?? []).join('\n'));
    setIngredients(
      recipe.ingredients.length > 0
        ? recipe.ingredients
        : [
            {
              id: `base-${recipe.id}`,
              name: recipe.name,
              amount: recipe.servingLabel || t.servingsCount(recipe.servings),
              nutrients: {
                calories: recipe.perServingNutrients.calories * recipe.servings,
                protein: Math.round(recipe.perServingNutrients.protein * recipe.servings * 10) / 10,
                carbs: Math.round(recipe.perServingNutrients.carbs * recipe.servings * 10) / 10,
                fat: Math.round(recipe.perServingNutrients.fat * recipe.servings * 10) / 10,
                sugar: Math.round(recipe.perServingNutrients.sugar * recipe.servings * 10) / 10,
                sodium: Math.round(recipe.perServingNutrients.sodium * recipe.servings),
                fiber: Math.round(recipe.perServingNutrients.fiber * recipe.servings * 10) / 10,
                saturatedFat:
                  Math.round(recipe.perServingNutrients.saturatedFat * recipe.servings * 10) / 10,
                unsaturatedFat:
                  Math.round(recipe.perServingNutrients.unsaturatedFat * recipe.servings * 10) / 10,
              },
            },
          ]
    );
    setIngName('');
    setIngAmount('100g');
    setIngNutrients(emptyNutrients());
    setBuilderOpen(true);
  };

  const handlePhotoUpload = async (file: File, target: 'builder' | 'import' = 'builder') => {
    try {
      const compressed = await compressMealImageFile(file);
      if (!compressed) return;
      if (target === 'import') {
        setImportedDraft((prev) => (prev ? { ...prev, imageUrl: compressed } : prev));
      } else {
        setImageUrl(compressed);
      }
    } catch {
      // Ignore invalid photo upload silently
    }
  };

  const handleQuickLogRecipe = (recipe: Recipe) => {
    const slot = logTargetMeal[recipe.id] ?? 'lunch';
    logRecipeToMeal(recipe, selectedDate, slot, 1);
    showBanner(t.loggedRecipeTo(recipe.name, mealLabel(slot)));
  };

  const handleSaveCommunityRecipe = (recipe: Recipe) => {
    const matchedImage = getRecipeImage(recipe);
    addRecipe({
      name: recipe.name,
      category: recipe.category,
      prepMinutes: recipe.prepMinutes,
      servings: recipe.servings,
      imageUrl: recipe.imageUrl || matchedImage,
      favorite: true,
      ingredients: recipe.ingredients,
      perServingNutrients: recipe.perServingNutrients,
    });
    showBanner(`${t.savedToMyRecipes}: ${recipe.name}`);
  };

  const addIngredientFromCatalog = (foodId: string) => {
    const food = FOOD_CATALOG.find((f) => f.id === foodId);
    if (!food) return;
    setIngredients((prev) => [
      ...prev,
      {
        id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: food.name,
        amount: food.servingLabel,
        nutrients: food.nutrients,
      },
    ]);
  };

  const addCustomIngredient = () => {
    if (!ingName.trim()) return;
    setIngredients((prev) => [
      ...prev,
      {
        id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: ingName.trim(),
        amount: ingAmount.trim() || '1 serving',
        nutrients: ingNutrients,
      },
    ]);
    setIngName('');
    setIngAmount('100g');
    setIngNutrients(emptyNutrients());
  };

  const handleSaveOrUpdateRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || ingredients.length === 0) return;

    const parsedSteps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const existingEditingRecipe = editingRecipeId
      ? state.recipes.find((r) => r.id === editingRecipeId)
      : undefined;

    const payload = {
      name: name.trim(),
      category,
      prepMinutes: Math.max(1, prepMinutes),
      servings: Math.max(1, servings),
      servingLabel: servingLabel.trim() || undefined,
      imageUrl: imageUrl || undefined,
      noImage: imageUrl ? false : existingEditingRecipe?.noImage,
      ingredients,
      steps: parsedSteps.length > 0 ? parsedSteps : undefined,
      perServingNutrients: computeRecipePerServing(ingredients, servings),
    };

    if (editingRecipeId) {
      updateRecipe(editingRecipeId, payload);
      showBanner(t.updatedRecipeBanner(payload.name));
    } else {
      addRecipe({
        ...payload,
        favorite: true,
      });
      showBanner(`${t.savedToMyRecipes}: ${payload.name}`);
      setViewMode('my-recipes');
    }

    setBuilderOpen(false);
    setEditingRecipeId(null);
  };

  const handleImportRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importSource.trim()) return;
    setImportLoading(true);
    setImportError(null);
    setImportedDraft(null);
    try {
      const res = await fetch(apiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: importSource.trim() }),
      });
      const text = await res.text();
      let data: {
        error?: string;
        name?: string;
        englishDishName?: string;
        description?: string;
        imageSearchQueries?: string[];
        category?: RecipeCategory;
        prepMinutes?: number;
        servings?: number;
        ingredients?: RecipeIngredient[];
      };
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`Server returned error ${res.status}. Please try again.`);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Could not import recipe.');
      }
      const importedIngs = data.ingredients || [];
      const importedServings = Math.max(1, data.servings || 2);
      const importedName = data.name || 'Imported Recipe';
      const importedCat = data.category || 'Balanced';
      const strictImg = matchExactDishStudioImage({
        name: importedName,
        englishDishName: data.englishDishName,
        ingredients: importedIngs.map((i) => i.name),
      });

      setImportedDraft({
        name: importedName,
        englishDishName: data.englishDishName,
        description: data.description,
        imageSearchQueries: data.imageSearchQueries,
        category: importedCat,
        prepMinutes: Math.max(1, data.prepMinutes || 15),
        servings: importedServings,
        imageUrl: strictImg,
        imageStatus: strictImg ? 'ready' : 'loading',
        ingredients: importedIngs,
        perServingNutrients: computeRecipePerServing(importedIngs, importedServings),
      });

      if (!strictImg) {
        void resolveAccurateDishImage({
          mealName: importedName,
          englishDishName: data.englishDishName,
          description: data.description,
          ingredients: importedIngs.map((i) => i.name),
          imageSearchQueries: data.imageSearchQueries,
        }).then(({ imageUrl: resolved, status }) => {
          setImportedDraft((prev) =>
            prev && prev.name === importedName && !prev.imageUrl
              ? { ...prev, imageUrl: resolved, imageStatus: status }
              : prev
          );
        });
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Recipe import failed.');
    } finally {
      setImportLoading(false);
    }
  };

  const handleConfirmSaveImported = (alsoLog: boolean) => {
    if (!importedDraft || !importedDraft.name.trim()) return;
    const saved = addRecipe({
      name: importedDraft.name.trim(),
      category: importedDraft.category,
      prepMinutes: Math.max(1, importedDraft.prepMinutes),
      servings: Math.max(1, importedDraft.servings),
      imageUrl: importedDraft.imageUrl,
      favorite: true,
      ingredients: importedDraft.ingredients,
      perServingNutrients: importedDraft.perServingNutrients,
    });
    if (alsoLog) {
      logRecipeToMeal(saved, selectedDate, importSlot, 1);
      showBanner(t.loggedRecipeTo(saved.name, mealLabel(importSlot)));
    } else {
      showBanner(`${t.savedToMyRecipes}: ${saved.name}`);
    }
    setImportedDraft(null);
    setImportSource('');
    setViewMode('my-recipes');
  };

  const buildAssistantNutrientsPerServing = (meal: AssistantMealResult): Nutrients => {
    const srv = Math.max(1, Number(meal.servings) || 1);
    return {
      calories: Math.round(meal.calories / srv),
      protein: Math.round((meal.protein / srv) * 10) / 10,
      carbs: Math.round((meal.carbs / srv) * 10) / 10,
      fat: Math.round((meal.fats / srv) * 10) / 10,
      sugar: 0,
      sodium: 0,
      fiber: 0,
      saturatedFat: 0,
      unsaturatedFat: 0,
    };
  };

  const handleSendAssistantMessage = async (overrideText?: string) => {
    const prompt = (overrideText ?? chatInput).trim();
    if (!prompt || chatLoading) return;

    const userMsg: AssistantChatMessage = {
      id: `chat-u-${Date.now()}`,
      role: 'user',
      text: prompt,
    };

    const historyPayload = chatMessagesRef.current.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    commitChatMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setChatInput('');
    setChatLoading(true);
    window.setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);

    try {
      const res = await fetch(apiUrl('/api/ai/recipe-assistant'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt, history: historyPayload }),
      });
      const rawText = await res.text();
      const cleanedText = rawText.replace(/^\uFEFF/, '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
      let data: Partial<AssistantMealResult> & { error?: string };
      try {
        data = JSON.parse(cleanedText);
      } catch {
        const snippet = cleanedText.slice(0, 140).replace(/\s+/g, ' ');
        throw new Error(
          res.ok
            ? `Invalid JSON (${res.status}): ${snippet || 'empty body'}`
            : `Server returned error ${res.status}. ${snippet}`
        );
      }
      if (!res.ok) {
        throw new Error(data.error || `AI request failed (${res.status}).`);
      }

      const mealName = data.mealName || 'Custom AI Meal';
      const ingNames = Array.isArray(data.ingredients)
        ? data.ingredients.map((i) => i.name).filter(Boolean)
        : [];
      const wantsImage = showChefImages && includePhotoInNextMeal;
      const strictStudioImg = wantsImage
        ? matchExactDishStudioImage({
            name: mealName,
            englishDishName: data.englishDishName,
            ingredients: ingNames,
          })
        : undefined;

      const msgId = `chat-a-${Date.now()}`;
      hydratedImageMsgIdsRef.current.add(msgId);

      const mealResult: AssistantMealResult = {
        mealName,
        englishDishName: data.englishDishName,
        description: data.description,
        calories: Number(data.calories) || 0,
        protein: Number(data.protein) || 0,
        carbs: Number(data.carbs) || 0,
        fats: Number(data.fats) || 0,
        summary: data.summary || 'Here is the calculated nutrition breakdown.',
        category: (data.category as RecipeCategory) || 'Balanced',
        prepMinutes: Math.max(1, Number(data.prepMinutes) || 15),
        servings: Math.max(1, Number(data.servings) || 1),
        ingredients: Array.isArray(data.ingredients) ? data.ingredients : undefined,
        imageSearchQueries: Array.isArray(data.imageSearchQueries)
          ? data.imageSearchQueries
          : undefined,
        imageUrl: strictStudioImg,
        imageStatus: !wantsImage ? 'fallback' : strictStudioImg ? 'ready' : 'loading',
        noImage: !includePhotoInNextMeal,
      };

      const assistantMsg: AssistantChatMessage = {
        id: msgId,
        role: 'assistant',
        text: mealResult.summary,
        meal: mealResult,
        logged: false,
        mealSlot: 'lunch',
        prompt: prompt.slice(0, 120),
      };
      commitChatMessages((prev) => [...prev, assistantMsg]);

      if (wantsImage && !strictStudioImg) {
        void resolveAccurateDishImage({
          mealName: mealResult.mealName,
          englishDishName: mealResult.englishDishName,
          description: mealResult.description || mealResult.summary,
          ingredients: ingNames.length > 0 ? ingNames : [prompt],
          imageSearchQueries: mealResult.imageSearchQueries,
        }).then(({ imageUrl: resolved, status }) => {
          let linkedSavedId: string | undefined;
          let linkedFoodId: string | undefined;
          commitChatMessages((prev) =>
            prev.map((m) => {
              if (m.id !== msgId || !m.meal || m.meal.noImage) return m;
              linkedSavedId = m.savedRecipeId;
              linkedFoodId = m.savedFoodId;
              return {
                ...m,
                meal: {
                  ...m.meal,
                  imageUrl: resolved || m.meal.imageUrl,
                  imageStatus: status,
                },
              };
            })
          );
          if (resolved && linkedSavedId) {
            updateRecipe(linkedSavedId, { imageUrl: resolved, noImage: false });
          }
          if (resolved && linkedFoodId) {
            updateCustomFood(linkedFoodId, { imageUrl: resolved, noImage: false });
          }
        });
      }
    } catch (err) {
      const errorText = err instanceof Error ? err.message : 'Unable to reach AI assistant.';
      commitChatMessages((prev) => [
        ...prev,
        {
          id: `chat-err-${Date.now()}`,
          role: 'assistant',
          text: errorText,
          error: true,
        },
      ]);
    } finally {
      setChatLoading(false);
      window.setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
    }
  };

  const handleSetAssistantMealNoImage = (msgId: string) => {
    let linkedSavedId: string | undefined;
    let linkedFoodId: string | undefined;
    commitChatMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || !m.meal) return m;
        linkedSavedId = m.savedRecipeId;
        linkedFoodId = m.savedFoodId;
        return {
          ...m,
          meal: {
            ...m.meal,
            noImage: true,
            imageUrl: undefined,
            imageStatus: 'fallback',
          },
        };
      })
    );
    if (linkedSavedId) {
      updateRecipe(linkedSavedId, { imageUrl: undefined, noImage: true });
    }
    if (linkedFoodId) {
      updateCustomFood(linkedFoodId, { imageUrl: undefined, noImage: true });
    }
  };

  const handleAttachOrFetchAssistantPhoto = async (msgId: string, file?: File) => {
    const target = chatMessagesRef.current.find((m) => m.id === msgId);
    if (!target?.meal) return;

    if (file) {
      try {
        const compressed = await compressMealImageFile(file);
        if (!compressed) return;
        let linkedSavedId: string | undefined;
        let linkedFoodId: string | undefined;
        commitChatMessages((prev) =>
          prev.map((m) => {
            if (m.id !== msgId || !m.meal) return m;
            linkedSavedId = m.savedRecipeId;
            linkedFoodId = m.savedFoodId;
            return {
              ...m,
              meal: {
                ...m.meal,
                noImage: false,
                imageUrl: compressed,
                imageStatus: 'ready',
              },
            };
          })
        );
        if (linkedSavedId) {
          updateRecipe(linkedSavedId, { imageUrl: compressed, noImage: false });
        }
        if (linkedFoodId) {
          updateCustomFood(linkedFoodId, { imageUrl: compressed, noImage: false });
        }
      } catch {
        // Ignore invalid photo upload
      }
      return;
    }

    const meal = target.meal;
    const ingNames = (meal.ingredients ?? []).map((i) => i.name);
    const strictLocal = matchExactDishStudioImage({
      name: meal.mealName,
      englishDishName: meal.englishDishName,
      ingredients: ingNames,
    });

    if (strictLocal) {
      commitChatMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.meal
            ? { ...m, meal: { ...m.meal, noImage: false, imageUrl: strictLocal, imageStatus: 'ready' } }
            : m
        )
      );
      if (target.savedRecipeId) {
        updateRecipe(target.savedRecipeId, { imageUrl: strictLocal, noImage: false });
      }
      if (target.savedFoodId) {
        updateCustomFood(target.savedFoodId, { imageUrl: strictLocal, noImage: false });
      }
      return;
    }

    commitChatMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.meal
          ? { ...m, meal: { ...m.meal, noImage: false, imageStatus: 'loading' } }
          : m
      )
    );

    const { imageUrl: resolved, status } = await resolveAccurateDishImage({
      mealName: meal.mealName,
      englishDishName: meal.englishDishName,
      description: meal.description || target.text,
      ingredients: ingNames.length > 0 ? ingNames : target.prompt ? [target.prompt] : [],
      imageSearchQueries: meal.imageSearchQueries,
    });

    let linkedSavedId: string | undefined;
    let linkedFoodId: string | undefined;
    commitChatMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || !m.meal || m.meal.noImage) return m;
        linkedSavedId = m.savedRecipeId;
        linkedFoodId = m.savedFoodId;
        return {
          ...m,
          meal: {
            ...m.meal,
            imageUrl: resolved || m.meal.imageUrl,
            imageStatus: status,
          },
        };
      })
    );
    if (resolved && linkedSavedId) {
      updateRecipe(linkedSavedId, { imageUrl: resolved, noImage: false });
    }
    if (resolved && linkedFoodId) {
      updateCustomFood(linkedFoodId, { imageUrl: resolved, noImage: false });
    }
  };

  const findMatchedAssistantRecipe = (msg: AssistantChatMessage): Recipe | undefined => {
    if (!msg.meal) return undefined;
    if (msg.savedRecipeId) {
      const byId = state.recipes.find((r) => r.id === msg.savedRecipeId);
      if (byId) return byId;
    }
    const normName = msg.meal.mealName.trim().toLowerCase();
    return state.recipes.find((r) => r.name.trim().toLowerCase() === normName);
  };

  const findMatchedAssistantFood = (msg: AssistantChatMessage) => {
    if (!msg.meal) return undefined;
    if (msg.savedFoodId) {
      const byId = state.customFoods.find((f) => f.id === msg.savedFoodId);
      if (byId) return byId;
    }
    const normName = msg.meal.mealName.trim().toLowerCase();
    return state.customFoods.find((f) => f.name.trim().toLowerCase() === normName);
  };

  const handleSaveAssistantToMyRecipes = (msgId: string, opts?: { withoutImage?: boolean }) => {
    const target = chatMessages.find((m) => m.id === msgId);
    if (!target?.meal) return;
    const existing = findMatchedAssistantRecipe(target);
    if (existing) {
      toggleRecipeFavorite(existing.id);
      return;
    }

    const meal = target.meal;
    const srv = Math.max(1, Number(meal.servings) || 1);
    const saveWithoutImg = Boolean(
      opts?.withoutImage || meal.noImage || (!showChefImages && !meal.imageUrl)
    );
    const ingNames = (meal.ingredients ?? []).map((i) => i.name);
    const resolvedImage = saveWithoutImg
      ? undefined
      : meal.imageUrl ||
        matchExactDishStudioImage({
          name: meal.mealName,
          englishDishName: meal.englishDishName,
          ingredients: ingNames,
        }) ||
        getFallbackRealDishPhoto({
          id: target.id,
          name: meal.mealName,
          category: meal.category || 'Balanced',
          keywords: meal.englishDishName,
        });

    const structuredIngredients: RecipeIngredient[] =
      meal.ingredients && meal.ingredients.length > 0
        ? meal.ingredients
        : [
            {
              id: `ai-ing-${Date.now()}`,
              name: target.prompt || meal.mealName,
              amount: `${srv} ${srv === 1 ? 'serving' : 'servings'}`,
              nutrients: {
                calories: meal.calories,
                protein: meal.protein,
                carbs: meal.carbs,
                fat: meal.fats,
                sugar: 0,
                sodium: 0,
                fiber: 0,
                saturatedFat: 0,
                unsaturatedFat: 0,
              },
            },
          ];

    const created = addRecipe({
      name: meal.mealName,
      category: meal.category || 'Balanced',
      prepMinutes: Math.max(1, Number(meal.prepMinutes) || 15),
      servings: srv,
      keywords: meal.englishDishName,
      imageUrl: resolvedImage,
      noImage: saveWithoutImg ? true : undefined,
      source: 'my-chef',
      favorite: true,
      ingredients: structuredIngredients,
      steps: meal.description ? [meal.description] : undefined,
      perServingNutrients: buildAssistantNutrientsPerServing(meal),
    });

    commitChatMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, savedRecipeId: created.id } : m))
    );
    showBanner(`${t.savedToMyRecipes}: ${meal.mealName}`);
  };

  const handleSaveAssistantFood = (msgId: string) => {
    const target = chatMessages.find((m) => m.id === msgId);
    if (!target?.meal) return;

    const meal = target.meal;
    const srv = Math.max(1, Number(meal.servings) || 1);
    const saveWithoutImg = Boolean(meal.noImage || (!showChefImages && !meal.imageUrl));
    const ingNames = (meal.ingredients ?? []).map((i) => i.name);
    const attachedImage = saveWithoutImg
      ? undefined
      : meal.imageUrl ||
        matchExactDishStudioImage({
          name: meal.mealName,
          englishDishName: meal.englishDishName,
          ingredients: ingNames,
        }) ||
        undefined;

    const existing = findMatchedAssistantFood(target);
    if (existing) {
      if (saveWithoutImg) {
        updateCustomFood(existing.id, { imageUrl: undefined, noImage: true });
      } else if (attachedImage && (!existing.imageUrl || target.savedFoodId === existing.id)) {
        updateCustomFood(existing.id, { imageUrl: attachedImage, noImage: false });
      }
      if (!state.favoriteFoodIds.includes(existing.id)) {
        toggleFavoriteFood(existing.id);
      }
      if (target.savedFoodId !== existing.id) {
        commitChatMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, savedFoodId: existing.id } : m))
        );
      }
      return;
    }

    const createdFood = addCustomFood({
      name: meal.mealName,
      servingLabel: srv > 1 ? `1 serving (${srv} total)` : '1 serving',
      category: 'Meals',
      iconType: 'meal',
      verified: false,
      imageUrl: saveWithoutImg ? undefined : attachedImage,
      noImage: saveWithoutImg ? true : undefined,
      source: 'my-chef',
      nutrients: buildAssistantNutrientsPerServing(meal),
    });
    toggleFavoriteFood(createdFood.id);
    commitChatMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, savedFoodId: createdFood.id } : m))
    );
    showBanner(`${t.savedToMyFoodsBadge}: ${meal.mealName}`);
  };

  const handleLogAssistantMeal = (msgId: string) => {
    const target = chatMessages.find((m) => m.id === msgId);
    if (!target?.meal) return;
    const slot = target.mealSlot || 'lunch';
    const now = new Date();
    const loggedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    addMeal({
      date: todayKey,
      mealType: slot,
      name: target.meal.mealName,
      servingLabel: '1 meal (AI)',
      servings: 1,
      loggedAt,
      nutrients: {
        calories: target.meal.calories,
        protein: target.meal.protein,
        carbs: target.meal.carbs,
        fat: target.meal.fats,
        sugar: 0,
        sodium: 0,
        fiber: 0,
        saturatedFat: 0,
        unsaturatedFat: 0,
      },
    });

    commitChatMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, logged: true } : m))
    );
    showBanner(t.loggedRecipeTo(target.meal.mealName, mealLabel(slot)));
  };

  const inputClass =
    'w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] text-base font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]';

  const renderSavedOrCommunityCard = (recipe: Recipe, isCommunityCard = false) => {
    const isAlreadySaved = savedRecipeNames.has(recipe.name.trim().toLowerCase());
    const n = recipe.perServingNutrients;
    const slot = logTargetMeal[recipe.id] ?? 'lunch';
    const isDetailsOpen = Boolean(expandedRecipeIds[recipe.id]);
    const hasDetails = recipe.ingredients.length > 0 || (recipe.steps && recipe.steps.length > 0);
    const hideCardImage = Boolean(recipe.noImage);
    const imgSrc = hideCardImage ? '' : getRecipeImage(recipe);

    return (
      <article
        key={recipe.id}
        className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] overflow-hidden flex flex-col justify-between transition-colors hover:border-[var(--accent-ring)]"
      >
        <div>
          {/* Dish Photo + Quick Action Controls (omitted cleanly when recipe was saved without an image) */}
          {!hideCardImage && (
            <div className="relative aspect-[4/3] w-full bg-[#1C2026] overflow-hidden">
              <img
                src={imgSrc}
                alt={recipe.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const fallback = getRecipeImage({ ...recipe, imageUrl: undefined });
                  if (e.currentTarget.src !== fallback) {
                    e.currentTarget.src = fallback;
                  }
                }}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/15 pointer-events-none" />

              {!isCommunityCard && (
                <div className="absolute top-2.5 end-2.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditBuilder(recipe)}
                    aria-label={`${t.editWord} ${recipe.name}`}
                    className="h-9 w-9 flex items-center justify-center rounded-full bg-black/55 backdrop-blur-md text-white hover:bg-black/75 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleRecipeFavorite(recipe.id)}
                    aria-label={recipe.favorite ? 'Remove from favorites' : 'Mark as favorite'}
                    className="h-9 w-9 flex items-center justify-center rounded-full bg-black/55 backdrop-blur-md text-white hover:bg-black/75 cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        recipe.favorite ? 'fill-amber-400 text-amber-400' : 'text-white'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRecipe(recipe.id)}
                    aria-label={`Delete ${recipe.name}`}
                    className="h-9 w-9 flex items-center justify-center rounded-full bg-black/55 backdrop-blur-md text-white hover:text-rose-300 hover:bg-black/75 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Meal Title & Essential Info */}
          <div className="p-4 space-y-3">
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] leading-snug line-clamp-2 min-w-0">
                  {recipe.name}
                </h3>
                {hideCardImage && !isCommunityCard && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditBuilder(recipe)}
                      aria-label={`${t.editWord} ${recipe.name}`}
                      className="h-8 w-8 flex items-center justify-center rounded-xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] text-[#475569] dark:text-[#CBD5E1] hover:border-[var(--accent-ring)] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleRecipeFavorite(recipe.id)}
                      aria-label={recipe.favorite ? 'Remove from favorites' : 'Mark as favorite'}
                      className="h-8 w-8 flex items-center justify-center rounded-xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] text-[#475569] dark:text-[#CBD5E1] hover:border-[var(--accent-ring)] cursor-pointer"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          recipe.favorite ? 'fill-amber-400 text-amber-400' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRecipe(recipe.id)}
                      aria-label={`Delete ${recipe.name}`}
                      className="h-8 w-8 flex items-center justify-center rounded-xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] text-[#475569] dark:text-[#CBD5E1] hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#475569] dark:text-[#94A3B8] tabular-nums">
                <span>{recipeCatLabel(recipe.category)}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  {t.minsShort(recipe.prepMinutes)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{recipe.servingLabel || t.servingsCount(recipe.servings)}</span>
              </p>
            </div>

            {/* 4-Column Nutrition Strip */}
            <div className="grid grid-cols-4 gap-1.5 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] text-center tabular-nums">
              <div>
                <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t.kcalShort}
                </span>
                <span className="text-xs font-extrabold text-[var(--accent-text)]">
                  {n.calories}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t.protShort}
                </span>
                <span className="text-xs font-extrabold text-[#1D4ED8] dark:text-[#60A5FA]">
                  {n.protein}g
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t.carbs}
                </span>
                <span className="text-xs font-extrabold text-[#15803D] dark:text-[#4ADE80]">
                  {n.carbs}g
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t.fat}
                </span>
                <span className="text-xs font-extrabold text-[#A16207] dark:text-[#FACC15]">
                  {n.fat}g
                </span>
              </div>
            </div>

            {hasDetails && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedRecipeIds((prev) => ({ ...prev, [recipe.id]: !prev[recipe.id] }))
                  }
                  aria-expanded={isDetailsOpen}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  <span>{t.ingredientsStepsToggle}</span>
                  {isDetailsOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>

                {isDetailsOpen && (
                  <div className="rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#222630] p-3 space-y-2.5 text-xs">
                    <p className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] tabular-nums">
                      {t.macroSummaryLine(n.fiber, n.sugar, n.sodium)}
                    </p>

                    {recipe.ingredients.length > 0 && (
                      <div className="space-y-1">
                        <p className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {t.ingredientsWord}
                        </p>
                        <ul className="space-y-1 text-[#475569] dark:text-[#CBD5E1]">
                          {recipe.ingredients.map((ing) => (
                            <li key={ing.id} className="flex items-center justify-between gap-2">
                              <span className="truncate">
                                {ing.name} ({ing.amount})
                              </span>
                              <span className="shrink-0 font-semibold tabular-nums">
                                {ing.nutrients.calories} {t.kcal}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {recipe.steps && recipe.steps.length > 0 && (
                      <div className="space-y-1 pt-2 border-t border-[#E2E8F0] dark:border-[#2E3542]">
                        <p className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {t.prepStepsTitle}
                        </p>
                        <ol className="space-y-1 list-decimal ps-4 text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                          {recipe.steps.map((step, idx) => (
                            <li key={idx}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Action Footer */}
        <div className="px-4 pb-4 pt-3 flex items-center gap-2 border-t border-[#E2E8F0] dark:border-[#2E3542]">
          <select
            aria-label={`Select meal slot for ${recipe.name}`}
            value={slot}
            onChange={(e) =>
              setLogTargetMeal((prev) => ({
                ...prev,
                [recipe.id]: e.target.value as MealType,
              }))
            }
            className="min-h-[42px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
          >
            <option value="breakfast">{mealLabel('breakfast')}</option>
            <option value="lunch">{mealLabel('lunch')}</option>
            <option value="dinner">{mealLabel('dinner')}</option>
            <option value="snacks">{mealLabel('snacks')}</option>
          </select>

          {isCommunityCard && !isAlreadySaved ? (
            <button
              type="button"
              onClick={() => handleSaveCommunityRecipe(recipe)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.saveToMyRecipes}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleQuickLogRecipe(recipe)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
            >
              <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.logOneServing}</span>
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5 pt-[max(0.25rem,calc(env(safe-area-inset-top)*0.25))] lg:pt-0">
      {/* Safe-area top status-bar shield */}
      <div
        aria-hidden="true"
        className="lg:hidden fixed top-0 inset-x-0 h-[env(safe-area-inset-top)] z-30 pointer-events-none bg-[#F8FAFC]/95 dark:bg-[#111317]/95 backdrop-blur-md"
      />

      {loggedBanner && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-extrabold"
        >
          {loggedBanner}
        </div>
      )}

      {/* Top Header matching reference screenshot */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            {t.navRecipes}
          </h1>
          <p className="text-sm font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            {t.recipesHeroSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {viewMode === 'ai-chef' && (
            <button
              type="button"
              onClick={toggleChefImages}
              aria-pressed={!showChefImages}
              aria-label={showChefImages ? t.hideImagesBtn : t.showImagesBtn}
              title={showChefImages ? t.hideImagesBtn : t.showImagesBtn}
              className={`min-h-[44px] px-3 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                showChefImages
                  ? 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] hover:border-[var(--accent-ring)]'
                  : 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
              }`}
            >
              {showChefImages ? (
                <Eye className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              ) : (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{showChefImages ? t.hideImagesBtn : t.showImagesBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateBuilder}
            aria-label={t.createCustomRecipe}
            title={t.createCustomRecipe}
            className="h-12 w-12 shrink-0 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)] flex items-center justify-center hover:opacity-90 transition-opacity cursor-pointer"
          >
            <ChefHat className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* VIEW 1: ALL ADDED / SAVED RECIPES INSIDE "MY RECIPES" */}
      {viewMode === 'my-recipes' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setViewMode('hub')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:border-[var(--accent-ring)] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                <span>{t.backToHub}</span>
              </button>
              <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.myRecipesTitle}{' '}
                <span className="text-sm font-bold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  ({filteredSavedRecipes.length})
                </span>
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('ai-chef')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:border-[var(--accent-ring)] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                <span>{t.aiChefBtn}</span>
              </button>

              <button
                type="button"
                onClick={openCreateBuilder}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t.createCustomRecipe}</span>
              </button>
            </div>
          </div>

          {/* Search & Category Filter Chips */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-[var(--accent-text)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchRecipesInputPlaceholder}
                className="w-full min-h-[44px] ps-10 pe-10 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-base text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label={t.clearDate}
                  className="h-8 w-8 absolute end-2 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {SAVED_RECIPE_FILTERS.map((cat) => {
                const active = filter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilter(cat)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] text-[#475569] dark:text-[#CBD5E1] hover:border-[var(--accent-ring)]'
                    }`}
                  >
                    {recipeCatLabel(cat)}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredSavedRecipes.length === 0 ? (
            <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1]">
                {state.recipes.length === 0 ? t.noRecipesYetTitle : t.noRecipesMatch}
              </p>
              <button
                type="button"
                onClick={openCreateBuilder}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold transition-colors cursor-pointer"
              >
                {t.createCustomRecipe}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSavedRecipes.map((r) => renderSavedOrCommunityCard(r, false))}
            </div>
          )}
        </section>

      /* VIEW 2: COMMUNITY PICKS */
      ) : viewMode === 'community' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setViewMode('hub')}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:border-[var(--accent-ring)] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span>{t.backToHub}</span>
            </button>
            <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              {t.communityRecipesTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {COMMUNITY_PICKS.map((pick) => renderSavedOrCommunityCard(pick, true))}
          </div>
        </section>

      /* VIEW 3: DEDICATED AI CHEF SCREEN MATCHING MY RECIPES DESIGN SYSTEM */
      ) : viewMode === 'ai-chef' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setViewMode('hub')}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:border-[var(--accent-ring)] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span>{t.backToHub}</span>
            </button>

            <div className="flex items-center gap-2">
              {chatMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => commitChatMessages(() => [])}
                  className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-xs font-bold text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 cursor-pointer"
                >
                  {t.clearChatBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewMode('my-recipes')}
                className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-xs font-extrabold cursor-pointer"
              >
                {t.myRecipesTitle} ({state.recipes.length})
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] overflow-hidden flex flex-col">
            {/* AI Chef Header Strip */}
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542]">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)]">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                  {t.aiAssistantTitle}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                  {t.aiAssistantSubtitle}
                </p>
              </div>
            </div>

            {/* Conversation & Recipe Previews */}
            <div className="p-4 sm:p-5 space-y-4 max-h-[62vh] min-h-[260px] overflow-y-auto ios-scroll">
              {chatMessages.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] p-4 space-y-3">
                  <p className="text-xs sm:text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                    {t.aiAssistantWelcome}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[t.aiAssistantExampleEn, t.aiAssistantExampleAr].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => void handleSendAssistantMessage(sample)}
                        className="text-start px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] hover:border-[var(--accent-ring)] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] transition-colors cursor-pointer"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'user' ? (
                      <div className="max-w-[85%] rounded-2xl rounded-ee-sm px-4 py-2.5 bg-[var(--accent)] text-[var(--accent-fg)] text-xs sm:text-sm font-semibold">
                        {msg.text}
                      </div>
                    ) : msg.error ? (
                      <div className="w-full rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-3.5 flex items-start gap-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{msg.text}</span>
                      </div>
                    ) : (
                      <div className="w-full space-y-3">
                        <p className="text-xs sm:text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed px-1">
                          {msg.text}
                        </p>

                        {msg.meal && (() => {
                          const matchedRecipe = findMatchedAssistantRecipe(msg);
                          const matchedFood = findMatchedAssistantFood(msg);
                          const perServing = buildAssistantNutrientsPerServing(msg.meal);
                          const strictStudioImg = matchExactDishStudioImage({
                            name: msg.meal.mealName,
                            englishDishName: msg.meal.englishDishName,
                            ingredients: (msg.meal.ingredients ?? []).map((i) => i.name),
                          });
                          const shouldShowCardImage = showChefImages && !msg.meal.noImage;
                          const isImgLoading = msg.meal.imageStatus === 'loading' && !msg.meal.imageUrl && !strictStudioImg;
                          const previewImg =
                            msg.meal.imageUrl ||
                            strictStudioImg ||
                            getFallbackRealDishPhoto({
                              id: msg.id,
                              name: msg.meal.mealName,
                              category: msg.meal.category,
                              keywords: msg.meal.englishDishName,
                              imageUrl: matchedRecipe?.imageUrl,
                            });
                          const ingredientsSummary = (msg.meal.ingredients ?? [])
                            .map((i) => `${i.name}${i.amount ? ` (${i.amount})` : ''}`)
                            .join(' · ');

                          return (
                            <article className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] overflow-hidden">
                              {shouldShowCardImage && (
                                <div className="relative aspect-[4/3] max-h-56 w-full bg-[#1C2026] overflow-hidden">
                                  {isImgLoading ? (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#252A34] to-[#1C2026] text-white/75 animate-pulse">
                                      <Loader2 className="w-6 h-6 animate-spin text-[var(--accent)]" aria-hidden="true" />
                                      <span className="text-[11px] font-bold tracking-wide">
                                        {lang === 'ar' ? 'جاري مطابقة صورة الطبق...' : 'Matching dish photo...'}
                                      </span>
                                    </div>
                                  ) : (
                                    <img
                                      src={previewImg}
                                      alt={msg.meal.mealName}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                  {matchedRecipe && (
                                    <span className="absolute top-3 start-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-bold">
                                      <Check className="w-3 h-3" aria-hidden="true" />
                                      <span>{t.savedInMyRecipesBadge}</span>
                                    </span>
                                  )}
                                  <div className="absolute top-3 end-3 flex items-center gap-1.5">
                                    <label
                                      title={t.uploadPhotoBtn}
                                      className="h-8 px-2.5 rounded-full bg-black/55 backdrop-blur-md text-white hover:bg-black/75 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Camera className="w-3 h-3" aria-hidden="true" />
                                      <span className="hidden sm:inline">{t.changePhotoLabel}</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          e.target.value = '';
                                          if (file) void handleAttachOrFetchAssistantPhoto(msg.id, file);
                                        }}
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => handleSetAssistantMealNoImage(msg.id)}
                                      aria-label={t.removePhotoBtn}
                                      title={t.removePhotoBtn}
                                      className="h-8 px-2.5 rounded-full bg-black/55 backdrop-blur-md text-white hover:bg-black/75 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <ImageOff className="w-3 h-3" aria-hidden="true" />
                                      <span className="hidden sm:inline">{t.withoutPhotoLabel}</span>
                                    </button>
                                  </div>
                                </div>
                              )}

                              <div className="p-4 space-y-3">
                                <div className="space-y-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0 space-y-1">
                                      <h3 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                                        {msg.meal.mealName}
                                      </h3>
                                      {!shouldShowCardImage && matchedRecipe && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-[11px] font-bold">
                                          <Check className="w-3 h-3" aria-hidden="true" />
                                          <span>{t.savedInMyRecipesBadge}</span>
                                        </span>
                                      )}
                                    </div>

                                    {showChefImages && msg.meal.noImage && (
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => void handleAttachOrFetchAssistantPhoto(msg.id)}
                                          className="min-h-[32px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] hover:border-[var(--accent-ring)] text-[11px] font-bold text-[#0F172A] dark:text-[#F8FAFC] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                        >
                                          <Sparkles className="w-3 h-3 text-[var(--accent-text)]" aria-hidden="true" />
                                          <span>{t.addPhotoBtn}</span>
                                        </button>
                                        <label
                                          aria-label={t.uploadPhotoBtn}
                                          title={t.uploadPhotoBtn}
                                          className="h-8 w-8 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] hover:border-[var(--accent-ring)] text-[#0F172A] dark:text-[#F8FAFC] inline-flex items-center justify-center cursor-pointer"
                                        >
                                          <Camera className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                                          <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                              const file = e.target.files?.[0];
                                              e.target.value = '';
                                              if (file) void handleAttachOrFetchAssistantPhoto(msg.id, file);
                                            }}
                                          />
                                        </label>
                                      </div>
                                    )}
                                  </div>
                                  <p className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                                    <span>{recipeCatLabel(msg.meal.category)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="w-3 h-3" aria-hidden="true" />
                                      {t.minsShort(msg.meal.prepMinutes)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>{t.servingsCount(msg.meal.servings)}</span>
                                  </p>
                                  {msg.meal.description && (
                                    <p className="text-xs text-[#475569] dark:text-[#CBD5E1] leading-relaxed line-clamp-2 pt-0.5">
                                      {msg.meal.description}
                                    </p>
                                  )}
                                  {ingredientsSummary && (
                                    <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] leading-snug line-clamp-2">
                                      {ingredientsSummary}
                                    </p>
                                  )}
                                </div>

                                <div className="grid grid-cols-4 gap-1.5 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] text-center tabular-nums">
                                  <div>
                                    <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                                      {t.kcalShort}
                                    </span>
                                    <span className="text-xs font-extrabold text-[var(--accent-text)]">
                                      {perServing.calories}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                                      {t.protShort}
                                    </span>
                                    <span className="text-xs font-extrabold text-[#1D4ED8] dark:text-[#60A5FA]">
                                      {perServing.protein}g
                                    </span>
                                  </div>
                                  <div>
                                    <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                                      {t.carbs}
                                    </span>
                                    <span className="text-xs font-extrabold text-[#15803D] dark:text-[#4ADE80]">
                                      {perServing.carbs}g
                                    </span>
                                  </div>
                                  <div>
                                    <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                                      {t.fat}
                                    </span>
                                    <span className="text-xs font-extrabold text-[#A16207] dark:text-[#FACC15]">
                                      {perServing.fat}g
                                    </span>
                                  </div>
                                </div>

                                <div className="space-y-2 pt-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <select
                                      aria-label={`Select meal slot for ${msg.meal.mealName}`}
                                      value={msg.mealSlot || 'lunch'}
                                      disabled={msg.logged}
                                      onChange={(e) => {
                                        const nextSlot = e.target.value as MealType;
                                        commitChatMessages((prev) =>
                                          prev.map((m) =>
                                            m.id === msg.id ? { ...m, mealSlot: nextSlot } : m
                                          )
                                        );
                                      }}
                                      className="min-h-[40px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                                    >
                                      <option value="breakfast">{mealLabel('breakfast')}</option>
                                      <option value="lunch">{mealLabel('lunch')}</option>
                                      <option value="dinner">{mealLabel('dinner')}</option>
                                      <option value="snacks">{mealLabel('snacks')}</option>
                                    </select>

                                    <button
                                      type="button"
                                      disabled={msg.logged}
                                      onClick={() => handleLogAssistantMeal(msg.id)}
                                      className={`flex-1 min-h-[40px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                                        msg.logged
                                          ? 'bg-emerald-600 text-white cursor-default'
                                          : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]'
                                      }`}
                                    >
                                      {msg.logged ? (
                                        <>
                                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>{t.loggedToTodaysLogs}</span>
                                        </>
                                      ) : (
                                        <>
                                          <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>{t.logToTodaysCalories}</span>
                                        </>
                                      )}
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-2 gap-2">
                                    {matchedRecipe ? (
                                      <button
                                        type="button"
                                        onClick={() => setViewMode('my-recipes')}
                                        className="min-h-[38px] px-3 rounded-xl border border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                      >
                                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>{t.openMyRecipesBtn}</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleSaveAssistantToMyRecipes(msg.id)}
                                        className="min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] hover:border-[var(--accent-ring)] text-[#0F172A] dark:text-[#F8FAFC] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                      >
                                        <BookmarkPlus className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                                        <span>{t.saveToMyRecipes}</span>
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => handleSaveAssistantFood(msg.id)}
                                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                                        matchedFood
                                          ? 'border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                          : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] hover:border-[var(--accent-ring)]'
                                      }`}
                                    >
                                      {matchedFood ? (
                                        <>
                                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>{t.savedToMyFoodsBadge}</span>
                                        </>
                                      ) : (
                                        <>
                                          <Plus className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                                          <span>{t.saveToMyFoodsBtn}</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                ))
              )}

              {chatLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] px-4 py-3 inline-flex items-center gap-2 text-xs font-bold text-[var(--accent-text)]">
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{t.analyzingGemini}</span>
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Bottom Prompt Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendAssistantMessage();
              }}
              className="px-4 sm:px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34]/60 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIncludePhotoInNextMeal((v) => !v)}
                  aria-pressed={includePhotoInNextMeal}
                  className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    includePhotoInNextMeal
                      ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                      : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {includePhotoInNextMeal ? (
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ImageOff className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{includePhotoInNextMeal ? t.withPhotoLabel : t.withoutPhotoLabel}</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={t.aiAssistantPlaceholder}
                  className="flex-1 min-h-[46px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-base text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  aria-label="Send meal message"
                  className="min-h-[46px] min-w-[46px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-fg)] font-extrabold inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        </section>

      /* VIEW 4: DEDICATED AI IMPORT SCREEN MATCHING MY RECIPES DESIGN SYSTEM */
      ) : viewMode === 'ai-import' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setViewMode('hub')}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:border-[var(--accent-ring)] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span>{t.backToHub}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('my-recipes')}
              className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-xs font-extrabold cursor-pointer"
            >
              {t.myRecipesTitle} ({state.recipes.length})
            </button>
          </div>

          {/* Import Input Card */}
          <form
            onSubmit={handleImportRecipe}
            className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)]">
                <Link2 className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.importRecipeModalTitle}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {t.importRecipeHint}
                </p>
              </div>
            </div>

            <textarea
              rows={4}
              required
              value={importSource}
              onChange={(e) => setImportSource(e.target.value)}
              placeholder={t.importRecipePlaceholder}
              className="w-full p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-base text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
            />

            {importError && (
              <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-xs font-semibold text-rose-700 dark:text-rose-200">
                {importError}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={importLoading || !importSource.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-[var(--accent-fg)] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                {importLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{t.importingRecipe}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>{t.extractRecipeBtn}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Clean Extracted Recipe Preview Card Matching My Recipes */}
          {importedDraft && (
            <article className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] overflow-hidden">
              <div className="relative aspect-[4/3] max-h-60 w-full bg-[#1C2026] overflow-hidden">
                {importedDraft.imageStatus === 'loading' && !importedDraft.imageUrl ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#252A34] to-[#1C2026] text-white/75 animate-pulse">
                    <Loader2 className="w-6 h-6 animate-spin text-[var(--accent)]" aria-hidden="true" />
                    <span className="text-[11px] font-bold tracking-wide">
                      {lang === 'ar' ? 'جاري مطابقة صورة الطبق...' : 'Matching dish photo...'}
                    </span>
                  </div>
                ) : (
                  <img
                    src={
                      importedDraft.imageUrl ||
                      getFallbackRealDishPhoto({
                        id: 'imported-preview',
                        name: importedDraft.name,
                        category: importedDraft.category,
                        keywords: importedDraft.englishDishName,
                      })
                    }
                    alt={importedDraft.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20 pointer-events-none" />
                <span className="absolute top-3 start-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-bold">
                  {t.recipePreviewTitle}
                </span>

                <label className="absolute bottom-3 end-3 min-h-[36px] px-3 rounded-xl bg-black/60 backdrop-blur-md text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-black/80">
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.uploadPhotoBtn}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handlePhotoUpload(file, 'import');
                    }}
                  />
                </label>
              </div>

              <div className="p-5 space-y-4">
                {/* Preset Photo Picker */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {RECIPE_IMAGE_PRESETS.slice(0, 8).map((preset) => {
                    const selected = importedDraft.imageUrl === preset.src;
                    const label = lang === 'ar' ? preset.labelAr : preset.label;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setImportedDraft((prev) =>
                            prev ? { ...prev, imageUrl: preset.src } : prev
                          )
                        }
                        className={`shrink-0 flex flex-col items-center gap-1 p-1 rounded-xl border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] hover:border-[var(--accent-ring)]'
                        }`}
                      >
                        <img
                          src={preset.src}
                          alt={label}
                          className="w-14 h-10 rounded-lg object-cover"
                        />
                        <span className="text-[10px] font-bold text-[#0F172A] dark:text-[#F8FAFC] max-w-[64px] truncate">
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Editable Name & Category */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="imp-name" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      {t.recipeName}
                    </label>
                    <input
                      id="imp-name"
                      type="text"
                      value={importedDraft.name}
                      onChange={(e) =>
                        setImportedDraft((prev) =>
                          prev ? { ...prev, name: e.target.value } : prev
                        )
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="imp-cat" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      {t.category}
                    </label>
                    <select
                      id="imp-cat"
                      value={importedDraft.category}
                      onChange={(e) =>
                        setImportedDraft((prev) =>
                          prev ? { ...prev, category: e.target.value as RecipeCategory } : prev
                        )
                      }
                      className={inputClass}
                    >
                      <option value="High Protein">{recipeCatLabel('High Protein')}</option>
                      <option value="Algerian">{recipeCatLabel('Algerian')}</option>
                      <option value="Quick Breakfast">{recipeCatLabel('Quick Breakfast')}</option>
                      <option value="Low Carb">{recipeCatLabel('Low Carb')}</option>
                      <option value="Balanced">{recipeCatLabel('Balanced')}</option>
                      <option value="Snacks">{recipeCatLabel('Snacks')}</option>
                    </select>
                  </div>
                </div>

                {/* 4-Column Per-Serving Nutrition Strip */}
                <div className="grid grid-cols-4 gap-2 p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] text-center tabular-nums">
                  <div>
                    <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t.kcalShort}
                    </span>
                    <span className="text-sm font-extrabold text-[var(--accent-text)]">
                      {importedDraft.perServingNutrients.calories}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t.protShort}
                    </span>
                    <span className="text-sm font-extrabold text-[#1D4ED8] dark:text-[#60A5FA]">
                      {importedDraft.perServingNutrients.protein}g
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t.carbs}
                    </span>
                    <span className="text-sm font-extrabold text-[#15803D] dark:text-[#4ADE80]">
                      {importedDraft.perServingNutrients.carbs}g
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t.fat}
                    </span>
                    <span className="text-sm font-extrabold text-[#A16207] dark:text-[#FACC15]">
                      {importedDraft.perServingNutrients.fat}g
                    </span>
                  </div>
                </div>

                {/* Extracted Ingredients */}
                {importedDraft.ingredients.length > 0 && (
                  <div className="rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] p-3 space-y-1.5 text-xs">
                    <p className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                      {t.ingredientsWord} ({importedDraft.ingredients.length})
                    </p>
                    <ul className="space-y-1 text-[#475569] dark:text-[#CBD5E1]">
                      {importedDraft.ingredients.map((ing) => (
                        <li key={ing.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            {ing.name} ({ing.amount})
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums">
                            {ing.nutrients.calories} {t.kcal}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Save & Log Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#2E3542]">
                  <select
                    aria-label="Select meal slot for imported recipe"
                    value={importSlot}
                    onChange={(e) => setImportSlot(e.target.value as MealType)}
                    className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                  >
                    <option value="breakfast">{mealLabel('breakfast')}</option>
                    <option value="lunch">{mealLabel('lunch')}</option>
                    <option value="dinner">{mealLabel('dinner')}</option>
                    <option value="snacks">{mealLabel('snacks')}</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleConfirmSaveImported(false)}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                    <span>{t.saveToMyRecipes}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConfirmSaveImported(true)}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.saveAndLogBtn}</span>
                  </button>
                </div>
              </div>
            </article>
          )}
        </section>

      /* HUB VIEW: MATCHING REFERENCE SCREENSHOT (NO STANDALONE RECIPE CARDS OUTSIDE MY RECIPES) */
      ) : (
        <>
          {/* Full-width Hero Card: My Recipes */}
          <button
            type="button"
            onClick={() => setViewMode('my-recipes')}
            className="group relative w-full h-56 sm:h-64 rounded-3xl overflow-hidden text-start shadow-sm border border-[#E2E8F0] dark:border-[#2E3542] cursor-pointer block"
          >
            <img
              src={RECIPE_CARD_IMAGES.myRecipes}
              alt={t.myRecipesTitle}
              loading="eager"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/25" />

            {/* Top-left Saved Count Pill */}
            <div className="absolute top-4 start-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-white text-xs font-bold tabular-nums">
              <ChefHat className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.savedCountBadge(state.recipes.length)}</span>
            </div>

            {/* Bottom-left Title & Subtitle + Bottom-right Arrow */}
            <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
                  {t.myRecipesTitle}
                </h2>
                <p className="text-xs sm:text-sm font-medium text-white/85 mt-0.5">
                  {t.myRecipesSubtitle}
                </p>
              </div>
              <span className="h-10 w-10 shrink-0 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white group-hover:bg-[var(--accent)] group-hover:border-[var(--accent)] group-hover:text-[var(--accent-fg)] transition-colors">
                <ArrowRight className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
              </span>
            </div>
          </button>

          {/* Two Side-by-Side Cards Below Hero */}
          <div className="grid grid-cols-2 gap-3.5">
            {/* Left Card: DailyTracker Recipes */}
            <button
              type="button"
              onClick={() => setViewMode('community')}
              className="group relative aspect-square sm:aspect-[16/10] w-full rounded-3xl overflow-hidden text-start border border-[#E2E8F0] dark:border-[#2E3542] cursor-pointer"
            >
              <img
                src={RECIPE_CARD_IMAGES.community}
                alt={t.communityRecipesTitle}
                loading="eager"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
              <div className="absolute inset-x-3.5 bottom-3.5">
                <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                  {t.communityRecipesTitle}
                </h3>
                <p className="text-xs font-medium text-white/80 mt-0.5 truncate">
                  {t.communityRecipesSubtitle}
                </p>
              </div>
            </button>

            {/* Right Card: Import Recipe */}
            <button
              type="button"
              onClick={() => {
                setImportError(null);
                setViewMode('ai-import');
              }}
              className="group relative aspect-square sm:aspect-[16/10] w-full rounded-3xl overflow-hidden text-start border border-[#E2E8F0] dark:border-[#2E3542] cursor-pointer"
            >
              <img
                src={RECIPE_CARD_IMAGES.importRecipe}
                alt={t.importRecipeTitle}
                loading="eager"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
              <div className="absolute inset-x-3.5 bottom-3.5">
                <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                  {t.importRecipeTitle}
                </h3>
                <p className="text-xs font-medium text-white/80 mt-0.5 truncate">
                  {t.importRecipeSubtitle}
                </p>
              </div>
            </button>
          </div>

          {/* Dedicated AI Meal & Recipe Assistant Photo Card */}
          <button
            type="button"
            onClick={() => setViewMode('ai-chef')}
            className="group relative w-full h-44 sm:h-48 rounded-3xl overflow-hidden text-start shadow-sm border border-[#E2E8F0] dark:border-[#2E3542] hover:border-[var(--accent-ring)] transition-colors cursor-pointer block"
          >
            <img
              src={RECIPE_CARD_IMAGES.aiAssistant}
              alt={t.aiAssistantTitle}
              loading="eager"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/25" />

            {/* Top-left AI Icon Badge */}
            <span className="absolute top-4 start-4 h-10 w-10 rounded-2xl bg-[var(--accent)] text-[var(--accent-fg)] border border-white/20 flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </span>

            {/* Bottom-left Title & Subtitle + Bottom-right Arrow */}
            <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight leading-snug">
                  {t.aiAssistantTitle}
                </h3>
                <p className="text-xs sm:text-sm font-medium text-white/85 mt-0.5 leading-snug">
                  {t.aiAssistantCardSubtitle}
                </p>
              </div>
              <span className="h-10 w-10 shrink-0 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white group-hover:bg-[var(--accent)] group-hover:border-[var(--accent)] group-hover:text-[var(--accent-fg)] transition-colors">
                <ArrowRight className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
              </span>
            </div>
          </button>
        </>
      )}

      {/* Create / Edit Recipe Modal */}
      {builderOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setBuilderOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="recipe-builder-title"
        >
          <div
            className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <h2 id="recipe-builder-title" className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {editingRecipeId ? t.editRecipeTitle : t.customRecipeBuilder}
              </h2>
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                aria-label="Close recipe builder"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSaveOrUpdateRecipe}
              className="flex-1 min-h-0 overflow-y-auto ios-scroll p-5 sm:p-6 space-y-5"
            >
              {/* Meal Photo Selector & Upload */}
              <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34]/70 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={activeBuilderPreviewImage}
                      alt={name || t.mealPhotoLabel}
                      className="w-16 h-12 rounded-xl object-cover border border-[#E2E8F0] dark:border-[#2E3542] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                        {t.mealPhotoLabel}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                        {t.changePhotoLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() => setImageUrl(undefined)}
                        className="min-h-[38px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-xs font-bold text-[#475569] dark:text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.autoMatchPhoto}</span>
                      </button>
                    )}

                    <label className="min-h-[38px] px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.uploadPhotoBtn}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) void handlePhotoUpload(file, 'builder');
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* Preset Dish Photo Strip */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {RECIPE_IMAGE_PRESETS.map((preset) => {
                    const selected = imageUrl === preset.src;
                    const label = lang === 'ar' ? preset.labelAr : preset.label;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setImageUrl(preset.src)}
                        className={`shrink-0 flex flex-col items-center gap-1 p-1 rounded-xl border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] hover:border-[var(--accent-ring)]'
                        }`}
                      >
                        <img
                          src={preset.src}
                          alt={label}
                          className="w-14 h-10 rounded-lg object-cover"
                        />
                        <span className="text-[10px] font-bold text-[#0F172A] dark:text-[#F8FAFC] max-w-[64px] truncate">
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Core Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rec-name" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    {t.recipeName}
                  </label>
                  <input
                    id="rec-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.recipeName}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="rec-cat" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    {t.category}
                  </label>
                  <select
                    id="rec-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as RecipeCategory)}
                    className={inputClass}
                  >
                    <option value="High Protein">{recipeCatLabel('High Protein')}</option>
                    <option value="Algerian">{recipeCatLabel('Algerian')}</option>
                    <option value="Quick Breakfast">{recipeCatLabel('Quick Breakfast')}</option>
                    <option value="Low Carb">{recipeCatLabel('Low Carb')}</option>
                    <option value="Balanced">{recipeCatLabel('Balanced')}</option>
                    <option value="Snacks">{recipeCatLabel('Snacks')}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="rec-serving-label" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    {t.servingLabelOptional}
                  </label>
                  <input
                    id="rec-serving-label"
                    type="text"
                    value={servingLabel}
                    onChange={(e) => setServingLabel(e.target.value)}
                    placeholder="e.g. 1 bowl (300g)"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="rec-serv" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      {t.servingsLabel}
                    </label>
                    <NumericInput
                      id="rec-serv"
                      min={1}
                      max={20}
                      fallbackOnBlur={1}
                      value={servings}
                      onValueChange={setServings}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="rec-prep" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                      {t.prepMinutesLabel}
                    </label>
                    <NumericInput
                      id="rec-prep"
                      min={1}
                      fallbackOnBlur={5}
                      value={prepMinutes}
                      onValueChange={setPrepMinutes}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* Ingredients Input */}
              <div className="space-y-3">
                <div>
                  <label htmlFor="rec-catalog-select" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    {t.addIngFromCatalog}
                  </label>
                  <select
                    id="rec-catalog-select"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        addIngredientFromCatalog(e.target.value);
                        e.target.value = '';
                      }
                    }}
                    className={inputClass}
                  >
                    <option value="">{t.chooseIngredient}</option>
                    {FOOD_CATALOG.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.servingLabel} · {f.nutrients.calories} {t.kcal})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] space-y-3">
                  <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.orCustomIngredient}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label htmlFor="ing-name-input" className="block text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1">
                        {t.ingredientPlaceholder}
                      </label>
                      <input
                        id="ing-name-input"
                        type="text"
                        placeholder={t.ingredientPlaceholder}
                        value={ingName}
                        onChange={(e) => setIngName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="ing-amount-input" className="block text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1">
                        {t.amountLabel}
                      </label>
                      <input
                        id="ing-amount-input"
                        type="text"
                        placeholder="100g"
                        value={ingAmount}
                        onChange={(e) => setIngAmount(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 items-end">
                    <div>
                      <label htmlFor="ing-kcal" className="block text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1">
                        {t.kcalShort}
                      </label>
                      <NumericInput
                        id="ing-kcal"
                        placeholder="0"
                        min={0}
                        emptyWhenZero
                        value={ingNutrients.calories}
                        onValueChange={(v) => setIngNutrients((p) => ({ ...p, calories: v }))}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="ing-p" className="block text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1">
                        {t.protShort} (g)
                      </label>
                      <NumericInput
                        id="ing-p"
                        allowDecimal
                        placeholder="0"
                        min={0}
                        emptyWhenZero
                        value={ingNutrients.protein}
                        onValueChange={(v) => setIngNutrients((p) => ({ ...p, protein: v }))}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="ing-c" className="block text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1">
                        {t.carbs} (g)
                      </label>
                      <NumericInput
                        id="ing-c"
                        allowDecimal
                        placeholder="0"
                        min={0}
                        emptyWhenZero
                        value={ingNutrients.carbs}
                        onValueChange={(v) => setIngNutrients((p) => ({ ...p, carbs: v }))}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="ing-f" className="block text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1">
                        {t.fat} (g)
                      </label>
                      <NumericInput
                        id="ing-f"
                        allowDecimal
                        placeholder="0"
                        min={0}
                        emptyWhenZero
                        value={ingNutrients.fat}
                        onValueChange={(v) => setIngNutrients((p) => ({ ...p, fat: v }))}
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={addCustomIngredient}
                      disabled={!ingName.trim()}
                      className="col-span-4 sm:col-span-1 min-h-[42px] px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-fg)] text-xs font-extrabold transition-colors cursor-pointer"
                    >
                      + {t.addWord}
                    </button>
                  </div>
                </div>
              </div>

              {/* Current Ingredient List */}
              {ingredients.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.ingredientsWord} ({ingredients.length})
                  </p>
                  <div className="divide-y divide-[#E2E8F0] dark:divide-[#2E3542] border border-[#E2E8F0] dark:border-[#2E3542] rounded-2xl px-4">
                    {ingredients.map((ing) => (
                      <div key={ing.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{ing.name}</span>
                          <span className="text-[#475569] dark:text-[#CBD5E1] ms-2 tabular-nums">
                            {ing.amount} · {ing.nutrients.calories} {t.kcal}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIngredients((p) => p.filter((x) => x.id !== ing.id))}
                          aria-label={`${t.removeWord} ${ing.name}`}
                          className="text-rose-600 dark:text-rose-400 font-bold cursor-pointer shrink-0"
                        >
                          {t.removeWord}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Optional Preparation Steps */}
              <div>
                <label htmlFor="rec-steps" className="block text-xs font-bold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  {t.stepsOptionalLabel}
                </label>
                <textarea
                  id="rec-steps"
                  rows={3}
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  placeholder={t.stepsOptionalPlaceholder}
                  className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-sm text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                />
              </div>

              {/* Automatic Per-Serving Calculation */}
              <div className="p-4 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-ring)]/40">
                <p className="text-xs font-extrabold text-[var(--accent-soft-text)] mb-1.5">
                  {t.calcPerServing(servings)}
                </p>
                <p className="text-xs font-semibold text-[var(--accent-soft-text)] tabular-nums">
                  {previewPerServing.calories} {t.kcal} · {t.protein} {previewPerServing.protein}g · {t.carbs}{' '}
                  {previewPerServing.carbs}g · {t.fat} {previewPerServing.fat}g · {t.fiber} {previewPerServing.fiber}g · {t.sugar}{' '}
                  {previewPerServing.sugar}g · {t.sodium} {previewPerServing.sodium}mg
                </p>
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setBuilderOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={ingredients.length === 0 || !name.trim()}
                  className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-fg)] text-sm font-extrabold transition-colors cursor-pointer"
                >
                  {editingRecipeId ? t.updateRecipeBtn : t.saveRecipe}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
