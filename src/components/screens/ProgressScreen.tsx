import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Box,
  Check,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Scale,
  TrendingDown,
  TrendingUp,
  Trash2,
  Utensils,
  Wheat,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  calculateLoggingStreak,
  getRecentDateKeys,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from '../../utils/dateUtils';
import { sumMealNutrients } from '../../utils/nutritionUtils';
import { useT } from '../../i18n/translations';
import {
  DEFAULT_STRENGTH_TEMPLATE,
  createDefaultStrengthTable,
  formatStrengthCell,
} from '../../utils/strengthTable';
import { useModalScrollLock } from '../../utils/useModalScrollLock';
import { NumericInput, parseDecimalInput } from '../common/NumericInput';

type ProgressSection = 'body' | 'strength';
type ProgressTab = 'overview' | 'weight' | 'sleep' | 'water';
type GoalPeriod = 'daily' | 'weekly' | 'monthly';

function formatShortStrengthDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function ProgressScreen() {
  const {
    state,
    todayKey,
    preferences,
    logWeight,
    adjustWater,
    adjustSleep,
    setActiveTab,
    openLogMealModal,
    updateStrengthCell,
    addStrengthDate,
    deleteStrengthDate,
    markStrengthColumnRest,
    addStrengthExercise,
    deleteStrengthExercise,
    tabResetCounts,
  } = useApp();
  const { t, fmtShortWeekday } = useT();

  const [sectionView, setSectionView] = useState<ProgressSection>('body');
  const [tab, setTab] = useState<ProgressTab>('overview');
  const [goalPeriod, setGoalPeriod] = useState<GoalPeriod>('daily');
  const [dismissedInsights, setDismissedInsights] = useState<string[]>([]);
  const [showAllInsights, setShowAllInsights] = useState(false);
  const [showAllAchievements, setShowAllAchievements] = useState(false);
  const [weightInput, setWeightInput] = useState<string>(() => {
    const w = state.dailyMetrics[todayKey]?.weightKg;
    return typeof w === 'number' ? String(w) : '';
  });
  const [quickWeightOpen, setQuickWeightOpen] = useState(false);
  const [quickWeightDraft, setQuickWeightDraft] = useState<string>('');
  const [hoveredWeightIdx, setHoveredWeightIdx] = useState<number | null>(null);

  // Strength Table modal state
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    muscleGroup: string;
    exerciseName: string;
    dateKey: string;
  } | null>(null);
  const [cellDraft, setCellDraft] = useState('');
  const [addDateOpen, setAddDateOpen] = useState(false);
  const [newDateValue, setNewDateValue] = useState(todayKey);
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [strengthEditMode, setStrengthEditMode] = useState(false);
  const [pendingDeleteDate, setPendingDeleteDate] = useState<string | null>(null);
  const [exerciseEditTab, setExerciseEditTab] = useState<'add' | 'remove'>('add');
  const [selectedGroup, setSelectedGroup] = useState<string>('Back');
  const [customGroup, setCustomGroup] = useState('');
  const [newExerciseName, setNewExerciseName] = useState('');

  useModalScrollLock(
    Boolean(editingCell) || addDateOpen || addExerciseOpen || Boolean(pendingDeleteDate)
  );

  useEffect(() => {
    if (tabResetCounts.progress > 0) {
      setSectionView('body');
      setTab('overview');
      setGoalPeriod('daily');
      setStrengthEditMode(false);
      setEditingCell(null);
      setAddDateOpen(false);
      setAddExerciseOpen(false);
      setPendingDeleteDate(null);
    }
  }, [tabResetCounts.progress]);

  const strengthTable = useMemo(
    () => state.strengthTable ?? createDefaultStrengthTable([todayKey]),
    [state.strengthTable, todayKey]
  );

  const availableMuscleGroups = useMemo(() => {
    const base = DEFAULT_STRENGTH_TEMPLATE.map((g) => g.muscleGroup);
    const extras = strengthTable.rows
      .map((r) => r.muscleGroup)
      .filter((g) => !base.includes(g));
    return Array.from(new Set([...base, ...extras]));
  }, [strengthTable.rows]);

  const recent7 = useMemo(() => getRecentDateKeys(7, todayKey), [todayKey]);
  const recent30 = useMemo(() => getRecentDateKeys(30, todayKey), [todayKey]);

  // Calculate logging consistency streak (consecutive days with >= 1 meal logged)
  const loggingStreak = useMemo(
    () =>
      calculateLoggingStreak(
        state.meals.map((m) => m.date),
        todayKey
      ),
    [state.meals, todayKey]
  );

  // Bulking & Steps Pulse summary for Progress tab
  const bulkingStepsPulse = useMemo(() => {
    const todayMeals = state.meals.filter((m) => m.date === todayKey);
    const todayTotals = sumMealNutrients(todayMeals);
    const targetCalories = state.goals.calories;
    const consumedCalories = Math.round(todayTotals.calories);
    const remainingCalories = Math.round(targetCalories - todayTotals.calories);
    const caloriesPct = Math.min(
      100,
      Math.round((todayTotals.calories / Math.max(1, targetCalories)) * 100)
    );

    const stepTarget = 10000;
    const currentSteps = Math.max(0, Math.round(state.habitLogs[todayKey]?.['hab-steps'] ?? 0));
    const remainingSteps = Math.max(0, stepTarget - currentSteps);
    const stepsPct = Math.min(100, Math.round((currentSteps / stepTarget) * 100));

    return {
      consumedCalories,
      targetCalories,
      remainingCalories,
      caloriesPct,
      protein: Math.round(todayTotals.protein),
      proteinTarget: Math.round(state.goals.protein),
      carbs: Math.round(todayTotals.carbs),
      carbsTarget: Math.round(state.goals.carbs),
      fat: Math.round(todayTotals.fat),
      fatTarget: Math.round(state.goals.fat),
      currentSteps,
      stepTarget,
      remainingSteps,
      stepsPct,
    };
  }, [state.meals, state.goals, state.habitLogs, todayKey]);

  // Weight Stability & Bulking Trend summary for Progress tab
  const weightPulseData = useMemo(() => {
    const days7 = recent7.map((d) => ({
      date: d,
      weight: state.dailyMetrics[d]?.weightKg,
      dayShort: fmtShortWeekday(d).fullShort,
    }));
    const logged7 = days7.filter(
      (pt): pt is { date: string; weight: number; dayShort: string } =>
        typeof pt.weight === 'number'
    );
    const allLoggedSorted = Object.entries(state.dailyMetrics)
      .filter(([, m]) => typeof m?.weightKg === 'number')
      .map(([date, m]) => ({
        date,
        weight: m.weightKg as number,
        dayShort: fmtShortWeekday(date).fullShort,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const currentWeight =
      state.dailyMetrics[todayKey]?.weightKg ??
      (logged7.length > 0
        ? logged7[logged7.length - 1].weight
        : allLoggedSorted.length > 0
        ? allLoggedSorted[allLoggedSorted.length - 1].weight
        : preferences.weightKg);

    const weeklyBaseline =
      logged7.length >= 2
        ? logged7[0].weight
        : allLoggedSorted.length >= 2
        ? allLoggedSorted[allLoggedSorted.length - 2].weight
        : currentWeight;

    const weeklyDelta =
      typeof currentWeight === 'number' && typeof weeklyBaseline === 'number'
        ? Math.round((currentWeight - weeklyBaseline) * 10) / 10
        : 0;

    // Average weekly weight change extrapolated cleanly from recent logged span
    let avgWeeklyChange = weeklyDelta;
    if (allLoggedSorted.length >= 2) {
      const recentSlice = allLoggedSorted.slice(-7);
      const first = recentSlice[0];
      const last = recentSlice[recentSlice.length - 1];
      const diffMs = new Date(`${last.date}T00:00:00`).getTime() - new Date(`${first.date}T00:00:00`).getTime();
      const diffDays = Math.max(1, Math.round(diffMs / 86400000));
      const rawRate = ((last.weight - first.weight) / diffDays) * 7;
      if (Number.isFinite(rawRate)) {
        avgWeeklyChange = Math.round(Math.max(-5, Math.min(5, rawRate)) * 100) / 100;
      }
    }

    let paceLabel: string = t.steadyWeightPace;
    let paceTone: 'emerald' | 'amber' = 'emerald';
    if (weeklyDelta >= 0.1 && weeklyDelta <= 0.6) {
      paceLabel = t.idealBulkingPaceRange;
      paceTone = 'emerald';
    } else if (weeklyDelta > 0.6) {
      paceLabel = t.fastGainPace;
      paceTone = 'amber';
    } else if (weeklyDelta <= -0.1) {
      paceLabel = t.slightDipPace;
      paceTone = 'amber';
    }

    const targetWeight = state.goals.targetWeightKg;
    const toTarget =
      typeof currentWeight === 'number'
        ? Math.round((targetWeight - currentWeight) * 10) / 10
        : null;

    // Stepped 5-to-7 day dot plot columns matching the reference widget
    const displaySeries =
      logged7.length >= 2
        ? logged7
        : allLoggedSorted.length >= 1
        ? allLoggedSorted.slice(-5)
        : days7.slice(-5);

    const weightsOnly = displaySeries
      .map((d) => d.weight)
      .filter((w): w is number => typeof w === 'number');
    const minW = weightsOnly.length > 0 ? Math.min(...weightsOnly) : 0;
    const maxW = weightsOnly.length > 0 ? Math.max(...weightsOnly) : 1;
    const spanW = Math.max(0.4, maxW - minW);

    const dotColumns = displaySeries.map((d) => {
      const hasLog = typeof d.weight === 'number';
      // Offset from bottom in percentage (12% to 82%) so higher weights step visibly upward
      const liftPct = hasLog
        ? Math.round(12 + (((d.weight as number) - minW) / spanW) * 68)
        : 20;
      return {
        date: d.date,
        dayShort: d.dayShort,
        weight: d.weight,
        hasLog,
        liftPct,
      };
    });

    return {
      currentWeight,
      weeklyDelta,
      avgWeeklyChange,
      paceLabel,
      paceTone,
      targetWeight,
      toTarget,
      dotColumns,
    };
  }, [
    recent7,
    state.dailyMetrics,
    state.goals.targetWeightKg,
    todayKey,
    preferences.weightKg,
    fmtShortWeekday,
    t,
  ]);

  // Period-aggregated goals & consumption for Goal Dashboard
  const goalDashboardData = useMemo(() => {
    const keys =
      goalPeriod === 'daily' ? [todayKey] : goalPeriod === 'weekly' ? recent7 : recent30;
    const multiplier = keys.length;

    const periodMeals = state.meals.filter((m) => keys.includes(m.date));
    const totals = sumMealNutrients(periodMeals);

    const totalWater = keys.reduce(
      (sum, k) => sum + (state.dailyMetrics[k]?.waterMl ?? 0),
      0
    );

    const rows = [
      {
        id: 'calories',
        label: t.calories,
        current: totals.calories,
        target: state.goals.calories * multiplier,
        unit: '',
        formatCurrent: (v: number) => `${Math.round(v)}`,
        formatTarget: (v: number) => `${Math.round(v)}`,
        iconBg: 'bg-[#FF5722]',
        barColor: 'bg-[#FF5722]',
        icon: Flame,
      },
      {
        id: 'protein',
        label: t.protein,
        current: totals.protein,
        target: state.goals.protein * multiplier,
        unit: 'g',
        formatCurrent: (v: number) => `${v.toFixed(1)}g`,
        formatTarget: (v: number) => `${Math.round(v)}g`,
        iconBg: 'bg-[#2563EB]',
        barColor: 'bg-[#2563EB]',
        icon: Dumbbell,
      },
      {
        id: 'carbs',
        label: t.carbs,
        current: totals.carbs,
        target: state.goals.carbs * multiplier,
        unit: 'g',
        formatCurrent: (v: number) => `${v.toFixed(1)}g`,
        formatTarget: (v: number) => `${Math.round(v)}g`,
        iconBg: 'bg-[#22C55E]',
        barColor: 'bg-[#22C55E]',
        icon: Wheat,
      },
      {
        id: 'fat',
        label: t.fat,
        current: totals.fat,
        target: state.goals.fat * multiplier,
        unit: 'g',
        formatCurrent: (v: number) => `${v.toFixed(1)}g`,
        formatTarget: (v: number) => `${Math.round(v)}g`,
        iconBg: 'bg-[#FACC15]',
        iconTextDark: true,
        barColor: 'bg-[#EAB308]',
        icon: Droplets,
      },
      {
        id: 'water',
        label: t.water,
        current: totalWater,
        target: state.goals.waterMl * multiplier,
        unit: t.ml,
        formatCurrent: (v: number) => `${Math.round(v)} ${t.ml}`,
        formatTarget: (v: number) => `${Math.round(v)} ${t.ml}`,
        iconBg: 'bg-[#0EA5E9]',
        barColor: 'bg-[#0EA5E9]',
        icon: Droplets,
      },
      {
        id: 'sugar',
        label: t.sugar,
        current: totals.sugar,
        target: state.goals.sugar * multiplier,
        unit: 'g',
        formatCurrent: (v: number) => `${v.toFixed(1)}g`,
        formatTarget: (v: number) => `${Math.round(v)}g`,
        iconBg: 'bg-[#EC4899]',
        barColor: 'bg-[#EC4899]',
        icon: Box,
      },
    ];

    return rows;
  }, [goalPeriod, todayKey, recent7, recent30, state.meals, state.dailyMetrics, state.goals, t]);

  // Smart Insights computed live from user data
  const insights = useMemo(() => {
    const todayMeals = state.meals.filter((m) => m.date === todayKey);
    const todayTotals = sumMealNutrients(todayMeals);

    const weekCalories = recent7.map((k) =>
      sumMealNutrients(state.meals.filter((m) => m.date === k)).calories
    );
    const avgWeekCal = Math.round(weekCalories.reduce((a, b) => a + b, 0) / 7);
    const calDiff = state.goals.calories - avgWeekCal;

    const weekWaterAvg = Math.round(
      recent7.reduce((s, k) => s + (state.dailyMetrics[k]?.waterMl ?? 0), 0) / 7
    );
    const weekSleepAvg =
      Math.round(
        (recent7.reduce((s, k) => s + (state.dailyMetrics[k]?.sleepHours ?? 0), 0) / 7) * 10
      ) / 10;

    const list = [
      {
        id: 'streak-insight',
        title: t.insightStreakTitle(loggingStreak),
        description: t.insightStreakDesc(loggingStreak),
        iconBg: 'bg-[#A855F7]',
        icon: RotateCcw,
      },
      {
        id: 'calorie-insight',
        title: t.insightCalTitle,
        description: t.insightCalDesc(calDiff, avgWeekCal),
        iconBg: 'bg-[#F59E0B]',
        icon: TrendingDown,
      },
      {
        id: 'protein-insight',
        title: t.insightProtTitle,
        description: t.insightProtDesc(todayTotals.protein, state.goals.protein),
        iconBg: 'bg-[var(--accent)]',
        iconText: 'text-[var(--accent-fg)]',
        icon: HeartPulse,
      },
      {
        id: 'hydration-sleep-insight',
        title: t.insightRecTitle,
        description: t.insightRecDesc(weekWaterAvg, weekSleepAvg),
        iconBg: 'bg-[#0EA5E9]',
        icon: Droplets,
      },
    ];

    return list.filter((item) => !dismissedInsights.includes(item.id));
  }, [state.meals, state.dailyMetrics, state.goals, todayKey, recent7, loggingStreak, dismissedInsights, t]);

  // Achievements computed live
  const achievements = useMemo(() => {
    // Weight Warrior: consecutive days with weight logged (or count in last 7 days)
    let weightStreak7 = 0;
    for (let i = recent7.length - 1; i >= 0; i -= 1) {
      if (typeof state.dailyMetrics[recent7[i]]?.weightKg === 'number') {
        weightStreak7 += 1;
      }
    }

    const todayWater = state.dailyMetrics[todayKey]?.waterMl ?? 0;
    const hitWaterToday = todayWater >= state.goals.waterMl ? 1 : 0;

    let waterGoalDays7 = 0;
    for (const k of recent7) {
      if ((state.dailyMetrics[k]?.waterMl ?? 0) >= state.goals.waterMl) {
        waterGoalDays7 += 1;
      }
    }

    const todayHabitsScheduled = state.habits.filter((h) => isHabitScheduledOnDate(h, todayKey));
    const todayHabitsDone = todayHabitsScheduled.filter((h) =>
      isHabitCompletedOnDate(h, state.habitLogs, todayKey)
    ).length;

    const todayMacros = sumMealNutrients(state.meals.filter((m) => m.date === todayKey));
    const proteinHit = todayMacros.protein >= state.goals.protein ? 1 : 0;

    return [
      {
        id: 'ach-weight',
        title: t.weightWarrior,
        description: t.weightWarriorDesc,
        current: Math.min(7, weightStreak7),
        target: 7,
        icon: Scale,
      },
      {
        id: 'ach-hydration',
        title: t.hydrationHero,
        description: t.hydrationHeroDesc,
        current: hitWaterToday,
        target: 1,
        icon: Droplets,
      },
      {
        id: 'ach-water-7',
        title: t.waterWarrior,
        description: t.waterWarriorDesc,
        current: Math.min(7, waterGoalDays7),
        target: 7,
        icon: Droplets,
      },
      {
        id: 'ach-habits',
        title: t.habitFinisher,
        description: t.habitFinisherDesc,
        current: todayHabitsDone,
        target: Math.max(1, todayHabitsScheduled.length),
        icon: Award,
      },
      {
        id: 'ach-protein',
        title: t.macroAnchor,
        description: t.macroAnchorDesc(state.goals.protein),
        current: proteinHit,
        target: 1,
        icon: Dumbbell,
      },
    ];
  }, [recent7, state.dailyMetrics, state.goals, state.habits, state.habitLogs, state.meals, todayKey, t]);

  // Weight chart series
  const weightSeries = useMemo(() => {
    return recent30
      .map((k) => ({ date: k, weight: state.dailyMetrics[k]?.weightKg }))
      .filter((pt): pt is { date: string; weight: number } => typeof pt.weight === 'number');
  }, [recent30, state.dailyMetrics]);

  const wChart = useMemo(() => {
    const width = 560;
    const height = 185;
    const padX = 24;
    const padY = 20;
    if (weightSeries.length === 0) return null;
    const vals = weightSeries.map((p) => p.weight).concat(state.goals.targetWeightKg);
    const minVal = Math.min(...vals) - 0.8;
    const maxVal = Math.max(...vals) + 0.8;
    const span = Math.max(1, maxVal - minVal);

    const pts = weightSeries.map((p, i) => {
      const x =
        weightSeries.length === 1
          ? width / 2
          : padX + (i / (weightSeries.length - 1)) * (width - padX * 2);
      const y = padY + (1 - (p.weight - minVal) / span) * (height - padY * 2);
      return { ...p, x, y };
    });

    const targetY =
      padY + (1 - (state.goals.targetWeightKg - minVal) / span) * (height - padY * 2);
    const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
    const areaPath =
      pts.length > 1
        ? `M ${pts[0].x},${height - padY} L ${pts.map((p) => `${p.x},${p.y}`).join(' L ')} L ${pts[pts.length - 1].x},${height - padY} Z`
        : '';

    return { width, height, padY, pts, targetY, polyline, areaPath };
  }, [weightSeries, state.goals.targetWeightKg]);

  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseDecimalInput(weightInput);
    if (Number.isFinite(val) && val > 20 && val < 350) {
      logWeight(todayKey, val);
    }
  };

  const milestones = [3, 7, 14, 30];
  const visibleInsights = showAllInsights ? insights : insights.slice(0, 2);
  const visibleAchievements = showAllAchievements ? achievements : achievements.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          {t.progressTitle}
        </h1>

        {/* Top Toggle: Body & Nutrition vs Strength Table */}
        <div
          role="tablist"
          aria-label={t.progressTitle}
          className="inline-flex items-center gap-1 p-1.5 rounded-2xl bg-slate-200/80 dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542]"
        >
          {(
            [
              { id: 'body', label: t.bodyNutritionTab },
              { id: 'strength', label: t.strengthTableTab },
            ] as { id: ProgressSection; label: string }[]
          ).map((sec) => {
            const active = sectionView === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSectionView(sec.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#FFFFFF] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                    : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </div>
      </header>

      {sectionView === 'body' && (
        <>
      {/* 4-Tab Segmented Control: Overview | Weight | Sleep | Water */}
      <div
        role="tablist"
        aria-label={t.bodyNutritionTab}
        className="grid grid-cols-4 gap-1 p-1.5 rounded-2xl bg-slate-200/80 dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542]"
      >
        {(
          [
            { id: 'overview', label: t.overviewWord },
            { id: 'weight', label: t.weightWord },
            { id: 'sleep', label: t.sleep },
            { id: 'water', label: t.water },
          ] as { id: ProgressTab; label: string }[]
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#FFFFFF] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                  : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* 1. Bulking & Steps Pulse Card */}
          <section className="lg:col-span-12 rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4">
            <div className="flex items-center gap-2 min-w-0">
              <Flame className="w-5 h-5 text-[#F97316] fill-[#F97316]/25 shrink-0" aria-hidden="true" />
              <Footprints className="w-5 h-5 text-[#64748B] dark:text-[#94A3B8] shrink-0" aria-hidden="true" />
              <h2 className="text-lg font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] truncate">
                {t.bulkingStepsPulseTitle}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
              {/* Left: Bulking Progress with circular donut ring */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  {t.bulkingProgressLabel}
                </p>

                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5 tabular-nums">
                    <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                      {bulkingStepsPulse.consumedCalories.toLocaleString()}{' '}
                      <span className="text-xs sm:text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
                        / {bulkingStepsPulse.targetCalories.toLocaleString()} {t.kcal}
                      </span>
                    </p>
                    <p
                      className={`text-xs sm:text-sm font-bold ${
                        bulkingStepsPulse.remainingCalories >= 0
                          ? 'text-[#0F172A] dark:text-[#F8FAFC]'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {bulkingStepsPulse.remainingCalories >= 0
                        ? t.kcalRemainingLabel(bulkingStepsPulse.remainingCalories.toLocaleString())
                        : t.kcalOverTargetLabel(
                            Math.abs(bulkingStepsPulse.remainingCalories).toLocaleString()
                          )}
                    </p>
                  </div>

                  {/* Donut Ring */}
                  <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90" aria-hidden="true">
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        strokeWidth="4.5"
                        className="stroke-slate-200 dark:stroke-[#2E3542]"
                      />
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 18}
                        strokeDashoffset={2 * Math.PI * 18 * (1 - bulkingStepsPulse.caloriesPct / 100)}
                        className={`transition-all duration-300 ${
                          bulkingStepsPulse.remainingCalories < 0
                            ? 'stroke-rose-500'
                            : 'stroke-[#1E293B] dark:stroke-[#E2E8F0]'
                        }`}
                      />
                    </svg>
                    <span className="absolute text-[10px] font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                      {bulkingStepsPulse.caloriesPct}%
                    </span>
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-200/80 dark:bg-[#252A34] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      bulkingStepsPulse.remainingCalories < 0
                        ? 'bg-rose-500'
                        : 'bg-[#1E293B] dark:bg-[#E2E8F0]'
                    }`}
                    style={{ width: `${bulkingStepsPulse.caloriesPct}%` }}
                  />
                </div>

                <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {t.kcalGoalBulkingCaption(bulkingStepsPulse.targetCalories.toLocaleString())}
                </p>
              </div>

              {/* Right: Steps Tracker */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  {t.stepsTrackerLabel}
                </p>

                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5 tabular-nums">
                    <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                      {bulkingStepsPulse.currentSteps.toLocaleString()}{' '}
                      <span className="text-xs sm:text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
                        / {bulkingStepsPulse.stepTarget.toLocaleString()} {t.stepsCap.toLowerCase()}
                      </span>
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                      {t.pctCompletedLabel(bulkingStepsPulse.stepsPct)}
                    </p>
                  </div>

                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center text-[#16A34A] dark:text-[#22C55E]">
                    <Footprints className="w-8 h-8" aria-hidden="true" />
                  </span>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-200/80 dark:bg-[#252A34] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#16A34A] dark:bg-[#22C55E] transition-all duration-300"
                    style={{ width: `${bulkingStepsPulse.stepsPct}%` }}
                  />
                </div>

                <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {bulkingStepsPulse.remainingSteps === 0
                    ? t.stepsGoalReached
                    : t.stepsAndLeftCaption(
                        bulkingStepsPulse.currentSteps.toLocaleString(),
                        bulkingStepsPulse.remainingSteps.toLocaleString()
                      )}
                </p>
              </div>
            </div>

            {/* Bottom inline macro totals row */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs sm:text-[13px] font-semibold text-[#334155] dark:text-[#CBD5E1] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] shrink-0" aria-hidden="true" />
                <span>
                  {t.protShort}: {bulkingStepsPulse.protein}g / {bulkingStepsPulse.proteinTarget}g
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] shrink-0" aria-hidden="true" />
                <span>
                  {t.carbs}: {bulkingStepsPulse.carbs}g / {bulkingStepsPulse.carbsTarget}g
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EAB308] shrink-0" aria-hidden="true" />
                <span>
                  {t.fat}: {bulkingStepsPulse.fat}g / {bulkingStepsPulse.fatTarget}g
                </span>
              </span>
            </div>
          </section>

          {/* 2. Weight Stability & Bulking Trend Card */}
          <section className="lg:col-span-12 rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-3.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-lg font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] truncate">
                {t.weightStabilityTitle}
              </h2>
              <Scale className="w-5 h-5 text-[#64748B] dark:text-[#94A3B8] shrink-0" aria-hidden="true" />
            </div>

            {/* Hero Weight & Weekly Delta Badge */}
            <div className="flex flex-wrap items-center gap-2.5 tabular-nums">
              <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                {typeof weightPulseData.currentWeight === 'number'
                  ? `${weightPulseData.currentWeight.toFixed(1)} ${t.kg}`
                  : t.noWeightLoggedYet}
              </p>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                  weightPulseData.paceTone === 'emerald'
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
                }`}
              >
                {weightPulseData.weeklyDelta >= 0 ? '+' : ''}
                {weightPulseData.weeklyDelta.toFixed(1)} {t.kg} {t.thisWeekLabel}
              </span>
            </div>

            {/* Pace Pill */}
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    weightPulseData.paceTone === 'emerald' ? 'bg-[#16A34A]' : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                <span>{weightPulseData.paceLabel}</span>
              </div>
            </div>

            {/* Stepped 5–7 Day Weight Dots + Outlined Log Weight Button */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
              <div className="flex items-end gap-4 sm:gap-6 overflow-x-auto pb-0.5 ios-scroll">
                {weightPulseData.dotColumns.map((col) => (
                  <div
                    key={col.date}
                    className="flex flex-col items-center shrink-0 min-w-[38px]"
                  >
                    <div className="relative h-12 w-full flex justify-center">
                      <div
                        className="absolute flex flex-col items-center gap-1 transition-all duration-300"
                        style={{ bottom: `${Math.round(col.liftPct * 0.42)}px` }}
                      >
                        <span
                          className={`text-xs font-bold tabular-nums leading-none ${
                            col.hasLog
                              ? 'text-[#0F172A] dark:text-[#F8FAFC]'
                              : 'text-[#94A3B8] dark:text-[#64748B]'
                          }`}
                        >
                          {col.hasLog ? (col.weight as number).toFixed(1) : '—'}
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            col.hasLog
                              ? 'bg-[#64748B] dark:bg-[#94A3B8]'
                              : 'bg-slate-200 dark:bg-[#334155]'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                    <span className="mt-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {col.dayShort}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setQuickWeightDraft(
                    typeof weightPulseData.currentWeight === 'number'
                      ? String(weightPulseData.currentWeight)
                      : weightInput || ''
                  );
                  setQuickWeightOpen((o) => !o);
                }}
                className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#252A34] hover:border-[var(--accent-ring)] text-[#0F172A] dark:text-[#F8FAFC] text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-end"
              >
                {t.logWeightPlusBtn}
              </button>
            </div>

            {quickWeightOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = parseDecimalInput(quickWeightDraft);
                  if (Number.isFinite(val) && val > 20 && val < 350) {
                    logWeight(todayKey, val);
                    setWeightInput(String(Math.round(val * 10) / 10));
                    setQuickWeightOpen(false);
                  }
                }}
                className="rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] p-3 flex flex-wrap items-center gap-2"
              >
                <NumericInput
                  allowDecimal
                  min={25}
                  max={350}
                  aria-label={t.weightLabel}
                  placeholder={t.kg}
                  value={quickWeightDraft}
                  onStringChange={setQuickWeightDraft}
                  className="w-24 min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-sm font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                />
                <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">{t.kg}</span>
                <div className="flex items-center gap-1.5 ms-auto">
                  <button
                    type="button"
                    onClick={() => setQuickWeightOpen(false)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] text-xs font-bold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer"
                  >
                    {t.saveWord}
                  </button>
                </div>
              </form>
            )}

            {/* Footer Avg Weight Change & Bulking Target */}
            <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {t.avgWeightChangeLabel(
                `${weightPulseData.avgWeeklyChange >= 0 ? '+' : ''}${weightPulseData.avgWeeklyChange.toFixed(2)}`
              )}{' '}
              • {t.bulkingTargetLabel} {weightPulseData.targetWeight.toFixed(1)} {t.kg}
            </p>
          </section>

          {/* Left Column on Desktop: Streak + Smart Insights + Achievements */}
          <div className="lg:col-span-6 space-y-5">
            {/* 1. Your Progress Streak Card */}
            <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.yourProgressStreak}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 dark:bg-[#2A1C16] border border-orange-200 dark:border-[#7C2D12]/60 text-[#9A3412] dark:text-[#FFEDD5] text-xs font-extrabold tabular-nums">
                  <Flame className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                  {loggingStreak} {loggingStreak === 1 ? t.dayWord : t.daysWord}
                </span>
              </div>

              {/* Hero Streak Callout Box */}
              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] p-5 flex items-center gap-5">
                <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-200/80 dark:bg-[#1C2026] text-[#475569] dark:text-[#CBD5E1]">
                  <Flame
                    className={`w-8 h-8 ${
                      loggingStreak > 0
                        ? 'text-[#F97316] fill-[#F97316]/20'
                        : 'text-[#64748B] dark:text-[#CBD5E1]'
                    }`}
                    aria-hidden="true"
                  />
                </span>
                <div>
                  <p className="text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                    {loggingStreak} {loggingStreak === 1 ? t.dayWord : t.daysWord}
                  </p>
                  <p className="text-xs sm:text-sm font-medium text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                    {loggingStreak > 0 ? t.streakMomentum : t.startNewStreak}
                  </p>
                </div>
              </div>

              {/* Milestone Stepper: 3 - 7 - 14 - 30 Days */}
              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] px-4 py-4">
                <div className="flex items-center justify-between">
                  {milestones.map((m, idx) => {
                    const reached = loggingStreak >= m;
                    return (
                      <React.Fragment key={m}>
                        <div className="flex flex-col items-center gap-1.5 shrink-0">
                          <span
                            className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-xs font-extrabold tabular-nums transition-colors ${
                              reached
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                                : 'bg-[#FFFFFF] dark:bg-[#1C2026] border-slate-300 dark:border-[#475569] text-[#475569] dark:text-[#CBD5E1]'
                            }`}
                          >
                            {reached ? <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" /> : m}
                          </span>
                          <span className="text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                            {t.daysCaps}
                          </span>
                        </div>
                        {idx < milestones.length - 1 && (
                          <div
                            className={`flex-1 h-[2px] mx-2 -mt-5 rounded-full ${
                              loggingStreak >= milestones[idx + 1]
                                ? 'bg-[var(--accent)]'
                                : 'bg-slate-300 dark:bg-[#334155]'
                            }`}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 2. Smart Insights Card */}
            <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.smartInsights}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    if (dismissedInsights.length > 0) {
                      setDismissedInsights([]);
                      setShowAllInsights(true);
                    } else {
                      setShowAllInsights((v) => !v);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-text)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {dismissedInsights.length > 0
                      ? t.restoreAll
                      : showAllInsights
                      ? t.showLess
                      : t.viewAll}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                </button>
              </div>

              {visibleInsights.length === 0 ? (
                <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] text-center">
                  <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                    {t.allInsightsDismissed}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleInsights.map((insight) => {
                    const Icon = insight.icon;
                    return (
                      <div
                        key={insight.id}
                        className="rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] p-4 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <span
                            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              'iconText' in insight && insight.iconText ? insight.iconText : 'text-white'
                            } ${insight.iconBg}`}
                          >
                            <Icon className="w-5 h-5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                              {insight.title}
                            </h3>
                            <p className="text-xs text-[#475569] dark:text-[#CBD5E1] mt-1 leading-relaxed">
                              {insight.description}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDismissedInsights((prev) => [...prev, insight.id])}
                          aria-label={`Dismiss ${insight.title}`}
                          className="h-7 w-7 shrink-0 rounded-full bg-slate-200 dark:bg-[#334155] text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 3. Achievements Card */}
            <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.achievementsTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAllAchievements((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-text)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <span>{showAllAchievements ? t.showLess : t.viewAll}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-3">
                {visibleAchievements.map((ach) => {
                  const Icon = ach.icon;
                  const unlocked = ach.current >= ach.target;
                  const pct = Math.min(100, Math.round((ach.current / Math.max(1, ach.target)) * 100));

                  return (
                    <div
                      key={ach.id}
                      className="rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] p-4 flex items-center gap-3.5"
                    >
                      <span
                        className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                          unlocked
                            ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                            : 'bg-slate-200 dark:bg-[#E2E8F0] text-[#334155]'
                        }`}
                      >
                        <Icon className="w-6 h-6" aria-hidden="true" />
                      </span>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                              {ach.title}
                            </h3>
                            <p className="text-xs text-[#475569] dark:text-[#CBD5E1] truncate">
                              {ach.description}
                            </p>
                          </div>
                          <span
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                              unlocked
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-200 dark:bg-[#E2E8F0] text-slate-700'
                            }`}
                          >
                            <Award className="w-4 h-4" aria-hidden="true" />
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-[#1C2026] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-[#475569] dark:text-[#CBD5E1] tabular-nums shrink-0">
                            {ach.current} / {ach.target}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column on Desktop: Goal Dashboard */}
          <div className="lg:col-span-6 space-y-5">
            <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.goalDashboard}
                </h2>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542]">
                  {(
                    [
                      { id: 'daily', label: t.daily },
                      { id: 'weekly', label: t.weekly },
                      { id: 'monthly', label: t.monthly },
                    ] as { id: GoalPeriod; label: string }[]
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setGoalPeriod(p.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        goalPeriod === p.id
                          ? 'bg-[#FFFFFF] dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                          : 'text-[#475569] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#E2E8F0] dark:divide-[#2E3542]">
                {goalDashboardData.map((row) => {
                  const Icon = row.icon;
                  const pct = Math.min(100, Math.round((row.current / Math.max(1, row.target)) * 100));
                  return (
                    <div key={row.id} className="py-4 first:pt-0 last:pb-0 flex items-center gap-3.5">
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${row.iconBg} ${
                          row.iconTextDark ? 'text-slate-950' : 'text-white'
                        }`}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                            {row.label}
                          </span>
                          <span className="text-xs font-bold text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#252A34] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.barColor} transition-all duration-300`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] tabular-nums">
                          {row.formatCurrent(row.current)} / {row.formatTarget(row.target)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex items-center justify-between gap-3 border-t border-[#E2E8F0] dark:border-[#2E3542]">
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  {goalPeriod === 'daily'
                    ? t.showingTodayGoals
                    : goalPeriod === 'weekly'
                    ? t.showingWeeklyGoals
                    : t.showingMonthlyGoals}
                </p>
                <button
                  type="button"
                  onClick={() => openLogMealModal()}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  <span>{t.logMeal}</span>
                  <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                </button>
              </div>
            </section>

            {/* Quick Habit Consistency Summary Card */}
            <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.habitTrackerSynergy}
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#CBD5E1] mt-0.5 tabular-nums">
                  {t.habitsCheckedToday(
                    state.habits.filter((h) => isHabitCompletedOnDate(h, state.habitLogs, todayKey)).length,
                    state.habits.filter((h) => isHabitScheduledOnDate(h, todayKey)).length
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('habits')}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                {t.openHabits} →
              </button>
            </section>
          </div>
        </div>
      )}

      {/* WEIGHT TAB */}
      {tab === 'weight' && (
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.weightTrend30}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                {t.targetPrefix} {state.goals.targetWeightKg} {t.kg}
                {hoveredWeightIdx !== null && wChart?.pts[hoveredWeightIdx]
                  ? ` · ${wChart.pts[hoveredWeightIdx].date}: ${wChart.pts[hoveredWeightIdx].weight} ${t.kg}`
                  : ''}
              </p>
            </div>

            <form onSubmit={handleWeightSubmit} className="flex items-center gap-2">
              <NumericInput
                allowDecimal
                min={25}
                max={350}
                aria-label={t.weightLabel}
                placeholder={t.kg}
                value={weightInput}
                onStringChange={setWeightInput}
                className="w-24 min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-base font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold transition-colors cursor-pointer"
              >
                {t.logWeightBtn}
              </button>
            </form>
          </div>

          {wChart ? (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${wChart.width} ${wChart.height}`}
                className="w-full h-52 overflow-visible"
                role="img"
                aria-label="Weight trend chart"
              >
                <defs>
                  <linearGradient id="progWeightGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent-ring)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="var(--accent-ring)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <line
                  x1={16}
                  x2={wChart.width - 16}
                  y1={wChart.targetY}
                  y2={wChart.targetY}
                  stroke="#94A3B8"
                  strokeDasharray="5 5"
                  strokeWidth={1.5}
                />
                {wChart.areaPath && <path d={wChart.areaPath} fill="url(#progWeightGrad)" />}
                <polyline
                  fill="none"
                  stroke="var(--accent-ring)"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={wChart.polyline}
                />
                {wChart.pts.map((pt, i) => (
                  <circle
                    key={pt.date}
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredWeightIdx === i ? 6 : 4}
                    className="fill-[var(--accent-ring)] stroke-white dark:stroke-[#1C2026] cursor-pointer"
                    strokeWidth={2}
                    onMouseEnter={() => setHoveredWeightIdx(i)}
                    onMouseLeave={() => setHoveredWeightIdx(null)}
                  />
                ))}
              </svg>
            </div>
          ) : null}

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#2E3542] text-center tabular-nums">
            <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34]">
              <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">{t.starting}</p>
              <p className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5">
                {weightSeries[0]?.weight ?? '—'} {t.kg}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34]">
              <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">{t.latest}</p>
              <p className="text-lg font-extrabold text-[var(--accent-text)] mt-0.5">
                {weightSeries[weightSeries.length - 1]?.weight ?? '—'} {t.kg}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34]">
              <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">{t.goalWord}</p>
              <p className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5">
                {state.goals.targetWeightKg} {t.kg}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* SLEEP TAB */}
      {tab === 'sleep' && (
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-950/70 text-violet-700 dark:text-violet-300">
                <Moon className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.sleepConsistency7}
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                  {t.today}: {state.dailyMetrics[todayKey]?.sleepHours ?? 0} / {state.goals.sleepHours} {t.hrs}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustSleep(todayKey, -0.5)}
                className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
              >
                -0.5 {t.hr}
              </button>
              <button
                type="button"
                onClick={() => adjustSleep(todayKey, 0.5)}
                className="min-h-[40px] px-3 rounded-xl bg-[#7C3AED] text-white dark:bg-[#8B5CF6] text-xs font-bold cursor-pointer"
              >
                +0.5 {t.hr}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 h-48 items-end pt-4 border-b border-[#E2E8F0] dark:border-[#2E3542]">
            {recent7.map((k) => {
              const hrs = state.dailyMetrics[k]?.sleepHours ?? 0;
              const pct = Math.min(100, Math.round((hrs / Math.max(1, state.goals.sleepHours * 1.25)) * 100));
              const hit = hrs >= state.goals.sleepHours;
              return (
                <div key={k} className="h-full flex flex-col items-center justify-end gap-1.5">
                  <span className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                    {hrs}h
                  </span>
                  <div
                    className={`w-full max-w-[36px] rounded-t-xl transition-all ${
                      hit ? 'bg-[#8B5CF6]' : 'bg-violet-300 dark:bg-violet-900/70'
                    }`}
                    style={{ height: `${Math.max(8, pct)}%` }}
                  />
                  <span className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] pb-1 tabular-nums">
                    {k.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* WATER TAB */}
      {tab === 'water' && (
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300">
                <Droplets className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.hydrationHistory7}
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                  {t.today}: {(state.dailyMetrics[todayKey]?.waterMl ?? 0).toLocaleString()} /{' '}
                  {state.goals.waterMl.toLocaleString()} {t.ml}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustWater(todayKey, 250)}
                className="min-h-[40px] px-3 rounded-xl bg-[#0284C7] text-white dark:bg-[#38BDF8] dark:text-[#082F49] text-xs font-extrabold cursor-pointer"
              >
                +250 {t.ml}
              </button>
              <button
                type="button"
                onClick={() => adjustWater(todayKey, 500)}
                className="min-h-[40px] px-3 rounded-xl bg-[#0284C7] text-white dark:bg-[#38BDF8] dark:text-[#082F49] text-xs font-extrabold cursor-pointer"
              >
                +500 {t.ml}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 h-48 items-end pt-4 border-b border-[#E2E8F0] dark:border-[#2E3542]">
            {recent7.map((k) => {
              const ml = state.dailyMetrics[k]?.waterMl ?? 0;
              const pct = Math.min(100, Math.round((ml / Math.max(1, state.goals.waterMl * 1.15)) * 100));
              const hit = ml >= state.goals.waterMl;
              return (
                <div key={k} className="h-full flex flex-col items-center justify-end gap-1.5">
                  <span className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                    {(ml / 1000).toFixed(1)}L
                  </span>
                  <div
                    className={`w-full max-w-[36px] rounded-t-xl transition-all ${
                      hit ? 'bg-[#0EA5E9]' : 'bg-sky-300 dark:bg-sky-900/70'
                    }`}
                    style={{ height: `${Math.max(8, pct)}%` }}
                  />
                  <span className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] pb-1 tabular-nums">
                    {k.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
        </>
      )}

      {/* STRENGTH PROGRESSION TABLE */}
      {sectionView === 'strength' && (
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#161920] text-[#0F172A] dark:text-[#F8FAFC] p-4 sm:p-5 space-y-4 shadow-sm dark:shadow-lg">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)]">
                  <Dumbbell className="w-4 h-4" aria-hidden="true" />
                </span>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-white">
                  {t.strengthTableTitle}
                </h2>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{t.strengthTableDesc}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!strengthEditMode ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setNewDateValue(todayKey);
                      setAddDateOpen(true);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 dark:bg-[#252A34] dark:hover:bg-[#313846] border border-[#E2E8F0] dark:border-[#334155] text-xs font-extrabold text-[#0F172A] dark:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.addDateBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStrengthEditMode(true)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-extrabold text-[var(--accent-fg)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.editWord}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setExerciseEditTab('add');
                      setSelectedGroup(availableMuscleGroups[0] || 'Back');
                      setCustomGroup('');
                      setNewExerciseName('');
                      setAddExerciseOpen(true);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 dark:bg-[#252A34] dark:hover:bg-[#313846] border border-[#E2E8F0] dark:border-[#334155] text-xs font-extrabold text-[#0F172A] dark:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.manageExercisesTitle}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStrengthEditMode(false)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-extrabold text-[var(--accent-fg)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.doneWord}
                  </button>
                </>
              )}
            </div>
          </div>

          <div
            dir="ltr"
            className="overflow-x-auto ios-scroll rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#11141B]"
          >
            <table className="w-full border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#2E3542] bg-[#F1F5F9] dark:bg-[#161A23]">
                  <th
                    scope="col"
                    className="sticky left-0 z-20 w-[86px] min-w-[86px] max-w-[86px] px-2.5 py-3 text-left text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] bg-[#F1F5F9] dark:bg-[#161A23] border-r border-[#E2E8F0] dark:border-[#2E3542]"
                  >
                    {t.muscleGroupCol}
                  </th>
                  <th
                    scope="col"
                    className="sticky left-[86px] z-20 w-[142px] min-w-[142px] max-w-[142px] px-3 py-3 text-left text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] bg-[#F1F5F9] dark:bg-[#161A23] border-r-2 border-[#CBD5E1] dark:border-[#334155] shadow-[4px_0_12px_-4px_rgba(15,23,42,0.12)] dark:shadow-[4px_0_12px_-4px_rgba(0,0,0,0.45)]"
                  >
                    {t.exerciseCol}
                  </th>
                  {strengthTable.dates.length === 0 ? (
                    <th
                      scope="col"
                      className="min-w-[160px] px-3 py-2.5 text-center text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]"
                    >
                      {t.noDatesHint}
                    </th>
                  ) : (
                    strengthTable.dates.map((dateKey) => {
                      const allRest =
                        strengthTable.rows.length > 0 &&
                        strengthTable.rows.every(
                          (r) => (r.cells[dateKey] || '').toLowerCase() === 're'
                        );
                      const shortDate = formatShortStrengthDate(dateKey);
                      return (
                        <th
                          key={dateKey}
                          scope="col"
                          className={`${
                            strengthEditMode ? 'min-w-[122px]' : 'min-w-[104px]'
                          } px-2 py-2.5 text-center border-r border-[#E2E8F0] dark:border-[#252A34] last:border-r-0 align-middle`}
                        >
                          <div className="flex flex-col items-center gap-1.5">
                            <span className="text-[11px] font-extrabold text-[#0F172A] dark:text-white tabular-nums whitespace-nowrap">
                              {shortDate}
                            </span>
                            {strengthEditMode ? (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    markStrengthColumnRest(dateKey);
                                  }}
                                  title={`${t.markRestBtn} (${dateKey})`}
                                  className={`min-h-[34px] px-2.5 rounded-xl text-[10px] font-extrabold transition-colors cursor-pointer touch-manipulation ${
                                    allRest
                                      ? 'bg-amber-500 text-slate-950'
                                      : 'bg-[#FFFFFF] dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1] border border-[#E2E8F0] dark:border-transparent hover:bg-slate-200 dark:hover:bg-[#334155]'
                                  }`}
                                >
                                  {t.restShort}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setPendingDeleteDate(dateKey);
                                  }}
                                  aria-label={t.deleteDateLabel(shortDate)}
                                  title={t.deleteDateLabel(shortDate)}
                                  className="relative z-10 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white shadow-sm transition-colors cursor-pointer touch-manipulation shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => markStrengthColumnRest(dateKey)}
                                title={`${t.markRestBtn} (${dateKey})`}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold transition-colors cursor-pointer ${
                                  allRest
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-[#FFFFFF] dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1] border border-[#E2E8F0] dark:border-transparent hover:bg-slate-200 dark:hover:bg-[#334155]'
                                }`}
                              >
                                {t.restShort}
                              </button>
                            )}
                          </div>
                        </th>
                      );
                    })
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#232833]">
                {strengthTable.rows.map((row, idx) => {
                  const prevRow = idx > 0 ? strengthTable.rows[idx - 1] : null;
                  const isGroupStart = !prevRow || prevRow.muscleGroup !== row.muscleGroup;

                  return (
                    <tr
                      key={row.id}
                      className={`hover:bg-slate-100/70 dark:hover:bg-[#1B202A]/80 transition-colors ${
                        isGroupStart && idx > 0 ? 'border-t-2 border-[#CBD5E1] dark:border-[#2E3542]' : ''
                      }`}
                    >
                      <td className="sticky left-0 z-10 w-[86px] min-w-[86px] max-w-[86px] px-2.5 py-2.5 align-middle bg-[#FFFFFF] dark:bg-[#161A23] border-r border-[#E2E8F0] dark:border-[#2E3542]">
                        {isGroupStart ? (
                          <span className="inline-block px-2 py-0.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-[11px] font-extrabold tracking-wide">
                            {row.muscleGroup}
                          </span>
                        ) : (
                          <span className="sr-only">{row.muscleGroup}</span>
                        )}
                      </td>
                      <td className="sticky left-[86px] z-10 w-[142px] min-w-[142px] max-w-[142px] px-3 py-2.5 align-middle bg-[#FFFFFF] dark:bg-[#161A23] border-r-2 border-[#CBD5E1] dark:border-[#334155] shadow-[4px_0_12px_-4px_rgba(15,23,42,0.12)] dark:shadow-[4px_0_12px_-4px_rgba(0,0,0,0.45)]">
                        <span className="block text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {row.exerciseName}
                        </span>
                      </td>
                      {strengthTable.dates.length === 0 ? (
                        <td className="p-2 text-center text-[11px] text-[#94A3B8] dark:text-[#475569]">
                          -
                        </td>
                      ) : (
                        strengthTable.dates.map((dateKey) => {
                          const rawVal = row.cells[dateKey] || '';
                          const isRest = rawVal.toLowerCase() === 're';
                          return (
                            <td
                              key={dateKey}
                              className="p-1.5 text-center border-r border-[#E2E8F0] dark:border-[#1F242E] last:border-r-0"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCell({
                                    rowId: row.id,
                                    muscleGroup: row.muscleGroup,
                                    exerciseName: row.exerciseName,
                                    dateKey,
                                  });
                                  setCellDraft(rawVal);
                                }}
                                className={`w-full min-h-[38px] px-2 rounded-xl text-xs font-extrabold tabular-nums transition-colors cursor-pointer flex items-center justify-center ${
                                  isRest
                                    ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40'
                                    : rawVal && rawVal !== '-'
                                    ? 'bg-[#FFFFFF] dark:bg-[#202632] text-[#0F172A] dark:text-white border border-[#CBD5E1] dark:border-[#334155] hover:border-[var(--accent-ring)]'
                                    : 'bg-[#FFFFFF]/60 dark:bg-transparent text-[#94A3B8] dark:text-[#475569] border border-dashed border-[#CBD5E1] dark:border-[#272D39] hover:border-[#94A3B8] dark:hover:border-[#475569] hover:text-[#475569] dark:hover:text-[#94A3B8]'
                                }`}
                              >
                                {rawVal || '-'}
                              </button>
                            </td>
                          );
                        })
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Strength Cell Editor Modal */}
      {editingCell && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setEditingCell(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="strength-cell-modal-title"
        >
          <div
            className="w-full sm:max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#161920] text-[#0F172A] dark:text-[#F8FAFC] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
                  {editingCell.muscleGroup} · {formatShortStrengthDate(editingCell.dateKey)}
                </p>
                <h3 id="strength-cell-modal-title" className="text-base font-extrabold text-[#0F172A] dark:text-white">
                  {editingCell.exerciseName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                aria-label="Close weight editor"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateStrengthCell(editingCell.rowId, editingCell.dateKey, cellDraft);
                setEditingCell(null);
              }}
              className="flex-1 min-h-0 overflow-y-auto ios-scroll p-6 space-y-4"
            >
              <div>
                <label
                  htmlFor="strength-cell-input"
                  className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  {t.weightCellLabel}
                </label>
                <input
                  id="strength-cell-input"
                  type="text"
                  autoFocus
                  value={cellDraft}
                  onChange={(e) => setCellDraft(e.target.value)}
                  placeholder="20-25 or 50/55"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#11141B] text-base font-bold text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                />
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  <span>{t.weightCellHint}</span>
                  {cellDraft.trim() && (
                    <span className="font-extrabold text-[var(--accent-text)] tabular-nums">
                      → {formatStrengthCell(cellDraft)}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    updateStrengthCell(editingCell.rowId, editingCell.dateKey, 'Re');
                    setEditingCell(null);
                  }}
                  className="min-h-[42px] px-3 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-extrabold cursor-pointer hover:bg-amber-200 dark:hover:bg-amber-500/25 transition-colors"
                >
                  {t.markRestBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateStrengthCell(editingCell.rowId, editingCell.dateKey, '');
                    setEditingCell(null);
                  }}
                  className="min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1] text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-[#313846] transition-colors"
                >
                  {t.clearCellBtn}
                </button>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-bold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer transition-colors"
                >
                  {t.saveWord}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Date Column Modal */}
      {addDateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setAddDateOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-strength-date-title"
        >
          <div
            className="w-full sm:max-w-sm max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#161920] text-[#0F172A] dark:text-[#F8FAFC] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <h3 id="add-strength-date-title" className="text-base font-extrabold text-[#0F172A] dark:text-white">
                {t.addDateBtn}
              </h3>
              <button
                type="button"
                onClick={() => setAddDateOpen(false)}
                aria-label="Close add date"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newDateValue) {
                  addStrengthDate(newDateValue > todayKey ? todayKey : newDateValue);
                }
                setAddDateOpen(false);
              }}
              className="flex-1 min-h-0 overflow-y-auto ios-scroll p-6 space-y-4"
            >
              <div>
                <label
                  htmlFor="strength-date-picker"
                  className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  {t.dateInputLabel}
                </label>
                <input
                  id="strength-date-picker"
                  type="date"
                  max={todayKey}
                  required
                  value={newDateValue}
                  onChange={(e) =>
                    setNewDateValue(e.target.value > todayKey ? todayKey : e.target.value)
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#11141B] text-base font-bold text-[#0F172A] dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAddDateOpen(false)}
                  className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-bold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer transition-colors"
                >
                  {t.addWord}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Exercises Modal (Add or Remove) */}
      {addExerciseOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setAddExerciseOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-strength-ex-title"
        >
          <div
            className="w-full sm:max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#161920] text-[#0F172A] dark:text-[#F8FAFC] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <h3 id="add-strength-ex-title" className="text-base font-extrabold text-[#0F172A] dark:text-white">
                {t.manageExercisesTitle}
              </h3>
              <button
                type="button"
                onClick={() => setAddExerciseOpen(false)}
                aria-label="Close edit exercises"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="px-6 pt-4 shrink-0">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F1F5F9] dark:bg-[#11141B] border border-[#E2E8F0] dark:border-[#2E3542]">
                <button
                  type="button"
                  onClick={() => setExerciseEditTab('add')}
                  className={`min-h-[38px] rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    exerciseEditTab === 'add'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {t.addExerciseTab}
                </button>
                <button
                  type="button"
                  onClick={() => setExerciseEditTab('remove')}
                  className={`min-h-[38px] rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    exerciseEditTab === 'remove'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {t.removeExerciseTab}
                </button>
              </div>
            </div>

            {exerciseEditTab === 'add' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const group =
                    selectedGroup === '__custom__' ? customGroup.trim() : selectedGroup;
                  if (group && newExerciseName.trim()) {
                    addStrengthExercise(group, newExerciseName.trim());
                    setAddExerciseOpen(false);
                  }
                }}
                className="flex-1 min-h-0 overflow-y-auto ios-scroll p-6 space-y-4"
              >
                <div>
                  <label
                    htmlFor="strength-group-select"
                    className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    {t.muscleGroupInputLabel}
                  </label>
                  <select
                    id="strength-group-select"
                    value={selectedGroup}
                    onChange={(e) => setSelectedGroup(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#11141B] text-base font-bold text-[#0F172A] dark:text-white"
                  >
                    {availableMuscleGroups.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                    <option value="__custom__">{t.customFast}</option>
                  </select>
                </div>

                {selectedGroup === '__custom__' && (
                  <div>
                    <label
                      htmlFor="strength-custom-group"
                      className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                    >
                      {t.muscleGroupCol}
                    </label>
                    <input
                      id="strength-custom-group"
                      type="text"
                      required
                      value={customGroup}
                      onChange={(e) => setCustomGroup(e.target.value)}
                      placeholder={t.customMuscleGroupPlaceholder}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#11141B] text-base font-bold text-[#0F172A] dark:text-white"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="strength-exercise-name"
                    className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    {t.exerciseNameInputLabel}
                  </label>
                  <input
                    id="strength-exercise-name"
                    type="text"
                    required
                    value={newExerciseName}
                    onChange={(e) => setNewExerciseName(e.target.value)}
                    placeholder={t.exerciseNamePlaceholder}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#11141B] text-base font-bold text-[#0F172A] dark:text-white"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setAddExerciseOpen(false)}
                    className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-bold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    {t.addWord}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="flex-1 min-h-0 overflow-y-auto ios-scroll p-6 space-y-2">
                  {strengthTable.rows.length === 0 ? (
                    <p className="py-6 text-center text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t.noExercisesToRemove}
                    </p>
                  ) : (
                    strengthTable.rows.map((row) => (
                      <div
                        key={row.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#11141B]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-block shrink-0 px-2 py-0.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-[11px] font-extrabold">
                            {row.muscleGroup}
                          </span>
                          <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                            {row.exerciseName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteStrengthExercise(row.id)}
                          aria-label={`${t.removeWord} ${row.exerciseName}`}
                          className="min-h-[34px] px-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.removeWord}</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex justify-end px-6 py-4 border-t border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
                  <button
                    type="button"
                    onClick={() => setAddExerciseOpen(false)}
                    className="min-h-[42px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    {t.doneWord}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Date Column Confirmation Modal */}
      {pendingDeleteDate && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setPendingDeleteDate(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-strength-date-title"
        >
          <div
            className="w-full sm:max-w-sm max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#161920] text-[#0F172A] dark:text-[#F8FAFC] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </span>
                <h3
                  id="delete-strength-date-title"
                  className="text-base font-extrabold text-[#0F172A] dark:text-white"
                >
                  {t.deleteDateTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingDeleteDate(null)}
                aria-label="Close delete confirmation"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-sm font-medium text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                {t.deleteDateConfirm(formatShortStrengthDate(pendingDeleteDate))}
              </p>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingDeleteDate(null)}
                  className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-bold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetDate = pendingDeleteDate;
                    deleteStrengthDate(targetDate);
                    if (editingCell?.dateKey === targetDate) {
                      setEditingCell(null);
                    }
                    setPendingDeleteDate(null);
                  }}
                  className="min-h-[42px] px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.deleteWord}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
