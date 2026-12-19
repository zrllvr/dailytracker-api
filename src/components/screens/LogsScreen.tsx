import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Apple,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coffee,
  Droplet,
  Droplets,
  Drumstick,
  Dumbbell,
  Egg,
  Fish,
  Footprints,
  Milk,
  Moon,
  MoreHorizontal,
  Plus,
  PlusCircle,
  RotateCw,
  Trash2,
  Trees,
  Utensils,
  Wheat,
  Zap,
} from 'lucide-react';
import { STORAGE_KEYS, useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { MealType } from '../../types/tracker';
import { addDays } from '../../utils/dateUtils';
import { sumMealNutrients } from '../../utils/nutritionUtils';

const MEAL_SLOTS: {
  id: MealType;
  icon: typeof Apple;
  badgeBg: string;
}[] = [
  { id: 'breakfast', icon: Coffee, badgeBg: 'bg-[#F59E0B]' },
  { id: 'lunch', icon: Apple, badgeBg: 'bg-[#22C55E]' },
  { id: 'dinner', icon: Moon, badgeBg: 'bg-[#6366F1]' },
  { id: 'snacks', icon: Utensils, badgeBg: 'bg-[#F43F5E]' },
];

function inferMealRowIcon(name: string) {
  const lower = name.toLowerCase();
  if (/(chicken|turkey|beef|steak|meat|pork)/.test(lower)) return Drumstick;
  if (/(salmon|tuna|fish|shrimp|cod)/.test(lower)) return Fish;
  if (/(egg|omelet)/.test(lower)) return Egg;
  if (/(broccoli|spinach|salad|greens|avocado|veg|carrot|berry|apple|banana)/.test(lower)) {
    return Trees;
  }
  if (/(oat|rice|quinoa|bread|toast|pasta|wrap|granola|bagel)/.test(lower)) return Wheat;
  if (/(yogurt|milk|cheese|latte|shake|whey)/.test(lower)) return Milk;
  return Utensils;
}

export function LogsScreen() {
  const {
    state,
    selectedDate,
    setSelectedDate,
    todayKey,
    preferences,
    openLogMealModal,
    openQuickLogModal,
    openLogWorkoutModal,
    addMeal,
    deleteMeal,
    deleteWorkout,
    adjustWater,
    adjustSleep,
    tabResetCounts,
  } = useApp();
  const { t, mealLabel, fmtDisplayDate } = useT();

  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const [exerciseOpen, setExerciseOpen] = useState(false);
  const [collapsedMeals, setCollapsedMeals] = useState<Record<string, boolean>>({});
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [logOtherOpen, setLogOtherOpen] = useState(false);
  const [justLoggedKey, setJustLoggedKey] = useState<string | null>(null);
  const [repeatBanner, setRepeatBanner] = useState<string | null>(null);
  const [brokenThumbKeys, setBrokenThumbKeys] = useState<Record<string, boolean>>({});
  const [showQuickRepeat, setShowQuickRepeat] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.logsShowQuickRepeat) !== 'false';
    } catch {
      return true;
    }
  });

  const toggleQuickRepeat = () => {
    setShowQuickRepeat((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEYS.logsShowQuickRepeat, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (tabResetCounts.logs > 0) {
      setExerciseOpen(false);
      setCollapsedMeals({});
      setMoreMenuOpen(false);
      setLogOtherOpen(false);
    }
  }, [tabResetCounts.logs]);

  useEffect(() => {
    if (!justLoggedKey) return;
    const id = window.setTimeout(() => setJustLoggedKey(null), 1600);
    return () => window.clearTimeout(id);
  }, [justLoggedKey]);

  useEffect(() => {
    if (!repeatBanner) return;
    const id = window.setTimeout(() => setRepeatBanner(null), 2600);
    return () => window.clearTimeout(id);
  }, [repeatBanner]);

  const isKj = preferences.energyUnit === 'kj';
  const unitShort = isKj ? t.kj : t.cal;
  const fmtEnergy = (kcal: number) =>
    (isKj ? Math.round(kcal * 4.184) : Math.round(kcal)).toLocaleString();

  const dayMeals = useMemo(
    () => state.meals.filter((m) => m.date === selectedDate),
    [state.meals, selectedDate]
  );

  const dayWorkouts = useMemo(
    () => state.workouts.filter((w) => w.date === selectedDate),
    [state.workouts, selectedDate]
  );

  const metrics = state.dailyMetrics[selectedDate] ?? { waterMl: 0, sleepHours: 0 };
  const includeSteps = preferences.includeStepsActivity ?? true;
  const stepsCount = state.habitLogs[selectedDate]?.['hab-steps'] ?? 0;
  const stepsCalories = includeSteps ? Math.round(stepsCount * 0.04) : 0;
  const workoutCalories = useMemo(
    () => dayWorkouts.reduce((sum, w) => sum + w.caloriesBurned, 0),
    [dayWorkouts]
  );
  const totalBurned = workoutCalories + stepsCalories;

  const nonEmptyMealSlots = useMemo(
    () =>
      MEAL_SLOTS.map((slot) => {
        const items = dayMeals.filter((m) => m.mealType === slot.id);
        return { ...slot, items, totals: sumMealNutrients(items) };
      }).filter((slot) => slot.items.length > 0),
    [dayMeals]
  );

  const toggleSlot = (slotId: string) => {
    setCollapsedMeals((prev) => ({ ...prev, [slotId]: !prev[slotId] }));
  };

  const yesterdayKey = useMemo(() => addDays(todayKey, -1), [todayKey]);
  const yesterdayMeals = useMemo(
    () => state.meals.filter((m) => m.date === yesterdayKey),
    [state.meals, yesterdayKey]
  );
  const yesterdayTotalCalories = useMemo(
    () => sumMealNutrients(yesterdayMeals).calories,
    [yesterdayMeals]
  );

  // Match optional dish photos strictly from user-saved customFoods/recipes while respecting noImage
  const savedPhotoByName = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of state.customFoods) {
      const k = item.name.trim().toLowerCase();
      if (k && !item.noImage && item.imageUrl) {
        map.set(k, item.imageUrl);
      }
    }
    for (const recipe of state.recipes) {
      const k = recipe.name.trim().toLowerCase();
      if (k && !recipe.noImage && recipe.imageUrl && !map.has(k)) {
        map.set(k, recipe.imageUrl);
      }
    }
    return map;
  }, [state.customFoods, state.recipes]);

  const frequentMeals = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        count: number;
        latest: (typeof state.meals)[number];
      }
    >();
    for (const meal of state.meals) {
      const key = meal.name.trim().toLowerCase();
      if (!key) continue;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { key, count: 1, latest: meal });
      } else {
        existing.count += 1;
        const curStamp = `${meal.date} ${meal.loggedAt}`;
        const prevStamp = `${existing.latest.date} ${existing.latest.loggedAt}`;
        if (curStamp > prevStamp) {
          existing.latest = meal;
        }
      }
    }
    return Array.from(map.values())
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return `${b.latest.date} ${b.latest.loggedAt}`.localeCompare(
          `${a.latest.date} ${a.latest.loggedAt}`
        );
      })
      .slice(0, 8);
  }, [state.meals]);

  const getNowTime = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };

  const handleRepeatSingleMeal = (key: string, meal: (typeof state.meals)[number]) => {
    addMeal({
      date: todayKey,
      mealType: meal.mealType,
      name: meal.name,
      servingLabel: meal.servingLabel,
      servings: meal.servings,
      nutrients: { ...meal.nutrients },
      loggedAt: getNowTime(),
    });
    setJustLoggedKey(key);
    if (selectedDate !== todayKey) {
      setSelectedDate(todayKey);
    }
  };

  const handleRepeatAllYesterday = () => {
    if (yesterdayMeals.length === 0) return;
    const nowTime = getNowTime();
    for (const m of [...yesterdayMeals].reverse()) {
      addMeal({
        date: todayKey,
        mealType: m.mealType,
        name: m.name,
        servingLabel: m.servingLabel,
        servings: m.servings,
        nutrients: { ...m.nutrients },
        loggedAt: nowTime,
      });
    }
    setRepeatBanner(t.repeatedYesterdayFeedback(yesterdayMeals.length));
    if (selectedDate !== todayKey) {
      setSelectedDate(todayKey);
    }
  };

  const isAtToday = selectedDate >= todayKey;

  return (
    <div className="space-y-4 pb-8 lg:pb-10">
      {/* Top Date Header matching Attached Image 1: [<]  Today / 📅 Change Date  [>] [...] */}
      <header className="relative flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => setSelectedDate(addDays(selectedDate, -1))}
          aria-label="Previous day"
          className="h-11 w-11 flex items-center justify-center rounded-2xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm hover:border-[var(--accent-ring)] cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center text-center min-w-0">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
            {fmtDisplayDate(selectedDate, todayKey)}
          </h1>
          <button
            type="button"
            onClick={() => {
              if (dateInputRef.current?.showPicker) {
                dateInputRef.current.showPicker();
              } else {
                dateInputRef.current?.click();
              }
            }}
            className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)] hover:opacity-85 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.changeDate}</span>
          </button>
          <input
            ref={dateInputRef}
            type="date"
            max={todayKey}
            aria-label={t.changeDate}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) {
                setSelectedDate(e.target.value > todayKey ? todayKey : e.target.value);
              }
            }}
            className="sr-only"
          />
        </div>

        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            disabled={isAtToday}
            onClick={() => {
              if (!isAtToday) {
                setSelectedDate(addDays(selectedDate, 1));
              }
            }}
            aria-label="Next day"
            className={`h-11 w-11 flex items-center justify-center rounded-2xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm transition-colors ${
              isAtToday
                ? 'opacity-40 cursor-not-allowed'
                : 'hover:border-[var(--accent-ring)] cursor-pointer'
            }`}
          >
            <ChevronRight className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setMoreMenuOpen((o) => !o)}
            aria-label="More log actions"
            aria-expanded={moreMenuOpen}
            className="h-11 w-11 flex items-center justify-center rounded-2xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm hover:border-[var(--accent-ring)] cursor-pointer transition-colors"
          >
            <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
          </button>

          {moreMenuOpen && (
            <div className="absolute end-0 top-13 z-30 w-52 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] shadow-xl p-1.5 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(todayKey);
                  setMoreMenuOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-start text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                {t.jumpToToday}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  openQuickLogModal();
                }}
                className="w-full px-3 py-2 rounded-xl text-start text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                {t.quickLog}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  openLogWorkoutModal();
                }}
                className="w-full px-3 py-2 rounded-xl text-start text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                {t.logWorkout}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Collapsible Quick Log & Repeat Yesterday Card */}
      {(frequentMeals.length > 0 || yesterdayMeals.length > 0) && (
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={toggleQuickRepeat}
            aria-expanded={showQuickRepeat}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-start cursor-pointer"
          >
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] truncate">
              {t.quickLogRepeatYesterdayTitle}
            </h2>
            {showQuickRepeat ? (
              <ChevronUp className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
            )}
          </button>

          {showQuickRepeat && (
            <div className="px-4 pb-4 space-y-3">
              {frequentMeals.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[#0F172A] dark:text-[#F8FAFC]">
                <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  {t.repeatFrequentMealsSubtitle}
                </span>
              </div>

              <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 -mx-1 px-1 ios-scroll">
                {frequentMeals.map(({ key, latest }) => {
                  const justLogged = justLoggedKey === key;
                  const savedPhoto = !brokenThumbKeys[key] ? savedPhotoByName.get(key) : undefined;
                  return (
                    <div
                      key={key}
                      className="shrink-0 w-[144px] sm:w-[158px] rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-3 flex flex-col items-center text-center justify-between gap-2"
                    >
                      <div className="w-full min-w-0 flex flex-col items-center gap-1">
                        <div className="h-11 w-11 rounded-full overflow-hidden bg-[#EEF2F6] dark:bg-[#252A34] flex items-center justify-center shrink-0">
                          {savedPhoto ? (
                            <img
                              src={savedPhoto}
                              alt={latest.name}
                              onError={() =>
                                setBrokenThumbKeys((prev) => ({ ...prev, [key]: true }))
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Utensils
                              className="w-5 h-5 text-[#0F172A] dark:text-[#E2E8F0]"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 w-full text-xs sm:text-[13px] font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {latest.name}
                        </p>
                        <p className="w-full text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums truncate">
                          {mealLabel(latest.mealType)} • {fmtEnergy(latest.nutrients.calories)}{' '}
                          {unitShort}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRepeatSingleMeal(key, latest)}
                        className={`w-full min-h-[34px] px-3 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          justLogged
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                        }`}
                      >
                        {justLogged ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.loggedAgainFeedback}</span>
                          </>
                        ) : (
                          <>
                            <RotateCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.logAgainBtn}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {yesterdayMeals.length > 0 && (
            <div className="flex justify-center pt-0.5">
              <button
                type="button"
                onClick={handleRepeatAllYesterday}
                className="min-h-[36px] px-4 rounded-full border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1C2026] hover:bg-slate-50 dark:hover:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>
                  {t.repeatYesterdayWithCal(fmtEnergy(yesterdayTotalCalories), unitShort)}
                </span>
              </button>
            </div>
          )}

              {repeatBanner && (
                <div className="flex justify-center">
                  <div className="px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-700/40 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{repeatBanner}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Collapsible Exercise Card matching Image 1 */}
      <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setExerciseOpen((o) => !o)}
          aria-expanded={exerciseOpen}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF5722] text-white shadow-sm">
              <Dumbbell className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.exercise}
              </span>
              {exerciseOpen ? (
                <ChevronUp className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
              )}
            </div>
          </div>

          <span className="text-sm font-extrabold text-[#FF5722] dark:text-[#FB923C] tabular-nums shrink-0">
            {t.calBurnedUnit(fmtEnergy(totalBurned), unitShort)}
          </span>
        </button>

        {exerciseOpen && (
          <div className="px-4 pb-4 pt-1 border-t border-[#E2E8F0] dark:border-[#2E3542] space-y-2.5">
            {includeSteps && stepsCount > 0 && (
              <div className="flex items-center justify-between py-2 text-xs">
                <div className="flex items-center gap-2.5">
                  <Footprints className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                  <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.stepsEstimated} ({stepsCount.toLocaleString()})
                  </span>
                </div>
                <span className="font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                  {fmtEnergy(stepsCalories)} {unitShort}
                </span>
              </div>
            )}

            {dayWorkouts.map((wo) => (
              <div
                key={wo.id}
                className="flex items-center justify-between gap-2 py-2 border-t border-[#E2E8F0]/70 dark:border-[#2E3542]/70 first:border-t-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                    {wo.name}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {wo.durationMinutes} {t.min}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-extrabold text-[#FF5722] dark:text-[#FB923C] tabular-nums">
                    {fmtEnergy(wo.caloriesBurned)} {unitShort}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteWorkout(wo.id)}
                    aria-label={`${t.deleteWord} ${wo.name}`}
                    className="h-8 w-8 flex items-center justify-center rounded-lg text-[#64748B] hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={openLogWorkoutModal}
              className="w-full min-h-[38px] rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#2E3542] text-xs font-extrabold text-[#FF5722] dark:text-[#FB923C] hover:border-[#FF5722] cursor-pointer"
            >
              {t.logWorkoutPlus}
            </button>
          </div>
        )}
      </section>

      {/* Meal Slot Accordion Cards matching Image 1 */}
      {nonEmptyMealSlots.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-8 text-center space-y-2">
          <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            {t.noMealsForDate}
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{t.tapLogMealHint}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {nonEmptyMealSlots.map((slot) => {
            const SlotIcon = slot.icon;
            const isCollapsed = Boolean(collapsedMeals[slot.id]);

            return (
              <section
                key={slot.id}
                className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] shadow-sm overflow-hidden"
              >
                {/* Meal Slot Header */}
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleSlot(slot.id)}
                    aria-expanded={!isCollapsed}
                    className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
                  >
                    <span
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${slot.badgeBg} text-white shadow-sm`}
                    >
                      <SlotIcon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {mealLabel(slot.id)}
                      </span>
                      {isCollapsed ? (
                        <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronUp className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-extrabold text-[var(--accent-text)] tabular-nums">
                      {fmtEnergy(slot.totals.calories)} {unitShort}
                    </span>
                    <button
                      type="button"
                      onClick={() => openLogMealModal(slot.id)}
                      aria-label={`${t.addWord} ${mealLabel(slot.id)}`}
                      className="h-7 w-7 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-[#252A34] text-[var(--accent-text)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Expanded Meal Items */}
                {!isCollapsed && (
                  <>
                    <div className="border-t border-[#E2E8F0] dark:border-[#2E3542] divide-y divide-[#E2E8F0]/70 dark:divide-[#2E3542]/70 px-4">
                      {slot.items.map((item) => {
                        const RowIcon = inferMealRowIcon(item.name);
                        return (
                          <div
                            key={item.id}
                            className="py-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#0F172A] dark:text-[#F8FAFC]">
                                <RowIcon className="w-5 h-5" aria-hidden="true" />
                              </span>
                              <div className="min-w-0 space-y-1">
                                <p className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                                  {item.name}
                                </p>
                                <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#252A34] text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] truncate max-w-full">
                                  {item.servingLabel}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <div className="flex flex-col items-end gap-1.5 tabular-nums">
                                <span className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                                  {fmtEnergy(item.nutrients.calories)} {unitShort}
                                </span>
                                <div className="flex items-center gap-1">
                                  <span className="px-2 py-0.5 rounded-full bg-[#0EA5E9] text-white text-[11px] font-extrabold">
                                    {item.nutrients.protein.toFixed(1)}g
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#22C55E] text-white text-[11px] font-extrabold">
                                    {item.nutrients.carbs.toFixed(1)}g
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#F59E0B] text-white text-[11px] font-extrabold">
                                    {item.nutrients.fat.toFixed(1)}g
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => deleteMeal(item.id)}
                                aria-label={`${t.deleteWord} ${item.name}`}
                                className="h-8 w-8 flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Meal Total Footer matching Image 1 */}
                    <div className="px-4 py-3 border-t border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC]/70 dark:bg-[#171A20] flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8] me-1">
                        {t.mealTotalLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0EA5E9] text-white text-xs font-extrabold">
                        <Dumbbell className="w-3 h-3" aria-hidden="true" />
                        {slot.totals.protein.toFixed(1)}g
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#22C55E] text-white text-xs font-extrabold">
                        <Wheat className="w-3 h-3" aria-hidden="true" />
                        {slot.totals.carbs.toFixed(1)}g
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F59E0B] text-white text-xs font-extrabold">
                        <Droplet className="w-3 h-3 fill-current" aria-hidden="true" />
                        {slot.totals.fat.toFixed(1)}g
                      </span>
                    </div>
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Floating Bottom Action Dock matching Image 1: [+ Log Meal] & [⊕ Log Other] */}
      <div className="fixed logs-floating-dock inset-x-0 lg:ps-64 z-30 pointer-events-none px-4">
        <div className="max-w-3xl mx-auto flex flex-col items-end gap-2">
          {logOtherOpen && (
            <div className="pointer-events-auto w-full sm:w-80 rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] shadow-2xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLogOtherOpen(false);
                    openQuickLogModal();
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-100 dark:bg-[#252A34] text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-[#F97316]" aria-hidden="true" />
                  <span>{t.quickLog}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLogOtherOpen(false);
                    openLogWorkoutModal();
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-100 dark:bg-[#252A34] text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Dumbbell className="w-3.5 h-3.5 text-[#FF5722]" aria-hidden="true" />
                  <span>{t.logWorkout}</span>
                </button>
              </div>

              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#2E3542] grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1] flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
                    {t.water}: {metrics.waterMl.toLocaleString()} {t.ml}
                  </p>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => adjustWater(selectedDate, 250)}
                      className="flex-1 min-h-[32px] rounded-lg bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 text-[11px] font-extrabold cursor-pointer"
                    >
                      +250
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustWater(selectedDate, 500)}
                      className="flex-1 min-h-[32px] rounded-lg bg-[#0284C7] text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      +500
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1] flex items-center gap-1">
                    <Moon className="w-3.5 h-3.5 text-[#8B5CF6]" aria-hidden="true" />
                    {t.sleep}: {metrics.sleepHours} {t.hrs}
                  </p>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => adjustSleep(selectedDate, -0.5)}
                      className="flex-1 min-h-[32px] rounded-lg border border-[#E2E8F0] dark:border-[#2E3542] text-[11px] font-bold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                    >
                      -0.5
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustSleep(selectedDate, 0.5)}
                      className="flex-1 min-h-[32px] rounded-lg bg-[#7C3AED] text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      +0.5
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="pointer-events-auto w-full rounded-3xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-lg p-2.5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => openLogMealModal()}
              className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>{t.logMeal}</span>
            </button>

            <button
              type="button"
              onClick={() => setLogOtherOpen((o) => !o)}
              className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] hover:border-[var(--accent-ring)] text-[#0F172A] dark:text-[#F8FAFC] text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 text-[#475569] dark:text-[#CBD5E1]" aria-hidden="true" />
              <span>{t.logOther}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
