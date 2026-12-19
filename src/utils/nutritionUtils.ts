import { MealEntry, Nutrients, RecipeIngredient } from '../types/tracker';

export function emptyNutrients(): Nutrients {
  return {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    sugar: 0,
    sodium: 0,
    fiber: 0,
    saturatedFat: 0,
    unsaturatedFat: 0,
  };
}

export function scaleNutrients(base: Nutrients, factor: number): Nutrients {
  const round1 = (n: number) => Math.round(n * factor * 10) / 10;
  return {
    calories: Math.round(base.calories * factor),
    protein: round1(base.protein),
    carbs: round1(base.carbs),
    fat: round1(base.fat),
    sugar: round1(base.sugar),
    sodium: Math.round(base.sodium * factor),
    fiber: round1(base.fiber),
    saturatedFat: round1(base.saturatedFat),
    unsaturatedFat: round1(base.unsaturatedFat),
  };
}

export function sumMealNutrients(meals: MealEntry[]): Nutrients {
  const total = emptyNutrients();
  for (const meal of meals) {
    total.calories += meal.nutrients.calories;
    total.protein += meal.nutrients.protein;
    total.carbs += meal.nutrients.carbs;
    total.fat += meal.nutrients.fat;
    total.sugar += meal.nutrients.sugar;
    total.sodium += meal.nutrients.sodium;
    total.fiber += meal.nutrients.fiber;
    total.saturatedFat += meal.nutrients.saturatedFat;
    total.unsaturatedFat += meal.nutrients.unsaturatedFat;
  }
  return {
    calories: Math.round(total.calories),
    protein: Math.round(total.protein * 10) / 10,
    carbs: Math.round(total.carbs * 10) / 10,
    fat: Math.round(total.fat * 10) / 10,
    sugar: Math.round(total.sugar * 10) / 10,
    sodium: Math.round(total.sodium),
    fiber: Math.round(total.fiber * 10) / 10,
    saturatedFat: Math.round(total.saturatedFat * 10) / 10,
    unsaturatedFat: Math.round(total.unsaturatedFat * 10) / 10,
  };
}

export function computeRecipePerServing(
  ingredients: RecipeIngredient[],
  servings: number
): Nutrients {
  const safeServings = Math.max(1, servings);
  const total = emptyNutrients();
  for (const ing of ingredients) {
    total.calories += ing.nutrients.calories;
    total.protein += ing.nutrients.protein;
    total.carbs += ing.nutrients.carbs;
    total.fat += ing.nutrients.fat;
    total.sugar += ing.nutrients.sugar;
    total.sodium += ing.nutrients.sodium;
    total.fiber += ing.nutrients.fiber;
    total.saturatedFat += ing.nutrients.saturatedFat;
    total.unsaturatedFat += ing.nutrients.unsaturatedFat;
  }
  return scaleNutrients(total, 1 / safeServings);
}
