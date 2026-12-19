import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  ChevronRight,
  Clock,
  Droplet,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Info,
  Minus,
  Moon,
  Pencil,
  Play,
  Plus,
  ShieldAlert,
  Sprout,
  Square,
  Target,
  Timer,
  Trash2,
  Utensils,
  Wheat,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { FastingProtocol, OverviewSubTab } from '../../types/tracker';
import { addDays, formatDurationTimer } from '../../utils/dateUtils';
import { sumMealNutrients } from '../../utils/nutritionUtils';
import { CircularProgress, ConcentricMacrosProgress } from '../common/CircularProgress';
import { NumericInput } from '../common/NumericInput';

export function OverviewScreen() {
  const {
    state,
    selectedDate,
    todayKey,
    openGoalsModal,
    openGoalsScreen,
    openLogMealModal,
    openQuickLogModal,
    openLogWorkoutModal,
    deleteWorkout,
    updateGoals,
    updatePreferences,
    adjustWater,
    adjustSleep,
    startFasting,
    stopFasting,
    setFastingProtocol,
    setActiveTab,
    tabResetCounts,
    preferences,
  } = useApp();
  const { t, fmtDisplayDate } = useT();

  const fastingProtocols: { id: FastingProtocol; label: string; hours: number }[] = [
    { id: '16:8', label: '16:8', hours: 16 },
    { id: '18:6', label: '18:6', hours: 18 },
    { id: '20:4', label: '20:4', hours: 20 },
    { id: 'custom', label: t.customFast, hours: 14 },
  ];

  const [subTab, setSubTab] = useState<OverviewSubTab>('calories');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [customFastHours, setCustomFastHours] = useState(state.fasting.targetHours || 14);

  const isViewingYesterday = selectedDate === addDays(todayKey, -1);

  useEffect(() => {
    if (tabResetCounts.overview > 0) {
      setSubTab('calories');
    }
  }, [tabResetCounts.overview]);

  useEffect(() => {
    if (!state.fasting.active) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [state.fasting.active]);

  const dayMeals = useMemo(
    () => state.meals.filter((m) => m.date === selectedDate),
    [state.meals, selectedDate]
  );

  const dayWorkouts = useMemo(
    () => state.workouts.filter((w) => w.date === selectedDate),
    [state.workouts, selectedDate]
  );

  const totals = useMemo(() => sumMealNutrients(dayMeals), [dayMeals]);

  const includeStepsActivity = preferences.includeStepsActivity ?? true;
  const stepsCount = state.habitLogs[selectedDate]?.['hab-steps'] ?? 0;
  const stepsCalories = includeStepsActivity && stepsCount > 0 ? Math.round(stepsCount * 0.04) : 0;

  const workoutCalories = useMemo(
    () => dayWorkouts.reduce((acc, w) => acc + w.caloriesBurned, 0),
    [dayWorkouts]
  );
  const exerciseBonus = workoutCalories + stepsCalories;
  const totalWorkoutMinutes = useMemo(
    () => dayWorkouts.reduce((acc, w) => acc + w.durationMinutes, 0),
    [dayWorkouts]
  );

  const effectiveCalorieTarget =
    state.goals.calories + (state.goals.addExerciseBonusToBudget ? exerciseBonus : 0);
  const remainingCalories = effectiveCalorieTarget - totals.calories;

  const metrics = state.dailyMetrics[selectedDate] ?? { waterMl: 0, sleepHours: 0 };

  // Fasting timer calculations
  const fastElapsedMs =
    state.fasting.active && state.fasting.startedAt
      ? Math.max(0, nowMs - state.fasting.startedAt)
      : 0;
  const fastTargetMs = state.fasting.targetHours * 3600 * 1000;
  const fastRemainingMs = Math.max(0, fastTargetMs - fastElapsedMs);
  const fastProgressPct = Math.min(100, Math.round((fastElapsedMs / Math.max(1, fastTargetMs)) * 100));
  const elapsedFmt = formatDurationTimer(fastElapsedMs);
  const remainingFmt = formatDurationTimer(fastRemainingMs);

  const fastingStage = useMemo(() => {
    const hrs = fastElapsedMs / 3600000;
    if (!state.fasting.active) return t.fastReady;
    if (hrs < 4) return t.fastDigestive;
    if (hrs < 12) return t.fastMobilization;
    if (hrs < 16) return t.fastKetosis;
    return t.fastAutophagy;
  }, [fastElapsedMs, state.fasting.active, t]);

  const stepsDisplay =
    stepsCount >= 1000 ? `${(stepsCount / 1000).toFixed(1)}k` : String(stepsCount);

  return (
    <div className="space-y-6">
      {/* Header: Daily Summary | Outlined Target Goals Pill > */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            {t.dailySummary}
          </h1>
          <p className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mt-0.5">
            {fmtDisplayDate(selectedDate, todayKey)} · {t.mealsLoggedCount(dayMeals.length)}
          </p>
        </div>

        <button
          type="button"
          onClick={openGoalsScreen}
          className="inline-flex items-center gap-2 min-h-[42px] px-3.5 py-1.5 rounded-full border-2 border-[var(--accent-ring)] bg-[#FFFFFF] dark:bg-[#1C2026] text-xs font-extrabold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{state.goals.goalName}</span>
          <ChevronRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
        </button>
      </header>

      {/* 3-Tab Segmented Control: Calories | Macros | Exercise */}
      <div
        role="tablist"
        aria-label={t.dailySummary}
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-200/80 dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] w-full max-w-md"
      >
        {(
          [
            { id: 'calories', label: t.calories },
            { id: 'macros', label: t.macros },
            { id: 'exercise', label: t.exercise },
          ] as { id: OverviewSubTab; label: string }[]
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[40px] rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#FFFFFF] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                  : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Ring + Quick Cards & Fasting Mode Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Main Circular Progress Card */}
        <div className="lg:col-span-5 rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-6 flex flex-col items-center justify-center gap-4">
          {subTab === 'calories' && (() => {
            const isKj = preferences.energyUnit === 'kj';
            const isHeart = preferences.progressShape === 'heart';
            const fmtEnergy = (kcal: number) =>
              (isKj ? Math.round(kcal * 4.184) : Math.round(kcal)).toLocaleString();
            const unitLabel = isKj ? t.kilojoules : t.calories;
            return (
            <CircularProgress
              value={totals.calories}
              max={effectiveCalorieTarget}
              size={isHeart ? 252 : 240}
              strokeWidth={isHeart ? 14 : 16}
              shape={preferences.progressShape}
              color={remainingCalories < 0 ? '#F43F5E' : 'var(--accent-ring)'}
            >
              {isViewingYesterday && (
                <span className="mb-1 text-[11px] font-extrabold text-[#DC2626] dark:text-[#F87171] leading-none">
                  {t.yesterdaysLogsLabel}
                </span>
              )}
              <span className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] tabular-nums leading-none">
                {fmtEnergy(totals.calories)}
              </span>
              <span className="text-sm mt-1.5 font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {unitLabel}
              </span>
              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums mt-0.5">
                {t.ofWord} {fmtEnergy(effectiveCalorieTarget)}
              </span>

              {/* High-Contrast +BONUS Activity Badge inside ring */}
              <button
                type="button"
                onClick={openLogWorkoutModal}
                className="mt-2.5 min-h-[30px] px-3.5 text-xs inline-flex items-center gap-1.5 py-1 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-extrabold tracking-wide shadow-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="tabular-nums">+{fmtEnergy(exerciseBonus)}</span>
                <span>{t.bonus}</span>
              </button>
            </CircularProgress>
            );
          })()}

          {subTab === 'macros' && (
            <div className="w-full flex flex-col items-center gap-5">
              <ConcentricMacrosProgress
                protein={totals.protein}
                proteinGoal={state.goals.protein}
                carbs={totals.carbs}
                carbsGoal={state.goals.carbs}
                fat={totals.fat}
                fatGoal={state.goals.fat}
                title={t.macros}
                subtitle={isViewingYesterday ? t.yesterdaysLogsLabel : t.dailyProgress}
                subtitleClassName={
                  isViewingYesterday ? 'font-extrabold text-[#DC2626] dark:text-[#F87171]' : undefined
                }
                size={240}
              />

              <div className="w-full grid grid-cols-3 gap-2.5">
                {[
                  {
                    key: 'protein',
                    label: t.protein,
                    val: Math.round(totals.protein),
                    goal: state.goals.protein,
                    badgeBg: 'bg-[#1D9BF0]',
                    labelText: 'text-[#1D9BF0]',
                    icon: Dumbbell,
                  },
                  {
                    key: 'carbs',
                    label: t.carbs,
                    val: Math.round(totals.carbs),
                    goal: state.goals.carbs,
                    badgeBg: 'bg-[#22C55E]',
                    labelText: 'text-[#16A34A] dark:text-[#22C55E]',
                    icon: Wheat,
                  },
                  {
                    key: 'fat',
                    label: t.fat,
                    val: Math.round(totals.fat),
                    goal: state.goals.fat,
                    badgeBg: 'bg-[#F5B700]',
                    labelText: 'text-[#CA8A04] dark:text-[#F5B700]',
                    icon: Droplet,
                  },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => openLogMealModal()}
                      className="text-start rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#222630] hover:border-[var(--accent-ring)] p-3 flex flex-col items-start gap-2 transition-colors cursor-pointer"
                    >
                      <span
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${m.badgeBg} text-white shadow-sm`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span
                        className={`text-[11px] font-extrabold uppercase tracking-wide ${m.labelText} truncate w-full`}
                      >
                        {m.label}
                      </span>
                      <p className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums leading-none">
                        {m.val}
                        <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] ms-1">
                          / {m.goal}g
                        </span>
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {subTab === 'exercise' && (() => {
            const isKj = preferences.energyUnit === 'kj';
            const fmtEnergy = (kcal: number) =>
              (isKj ? Math.round(kcal * 4.184) : Math.round(kcal)).toLocaleString();
            const unitShort = isKj ? t.kj : t.cal;
            const totalWorkoutCount =
              dayWorkouts.length + (includeStepsActivity && stepsCount > 0 ? 1 : 0);

            return (
              <div className="w-full flex flex-col items-center gap-4">
                {/* Hero Orange Flame + Calories Burned */}
                <div className="flex flex-col items-center text-center pt-1">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF5722] text-white shadow-[0_6px_24px_rgba(255,87,34,0.35)]">
                    <Flame className="w-7 h-7 fill-current" aria-hidden="true" />
                  </span>
                  <span className="text-4xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] tabular-nums mt-3 leading-none">
                    {fmtEnergy(exerciseBonus)}
                  </span>
                  <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] mt-1.5">
                    {isKj ? t.kilojoulesBurned : t.caloriesBurned}
                  </span>
                </div>

                {/* 3-Column Summary Card: Workouts | Minutes | Steps */}
                <div className="w-full rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#222630] p-3.5 grid grid-cols-3 divide-x rtl:divide-x-reverse divide-[#E2E8F0] dark:divide-[#2E3542] text-center">
                  <div className="flex flex-col items-center gap-1.5 px-1">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#6366F1] text-white">
                      <Dumbbell className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums leading-none mt-0.5">
                      {totalWorkoutCount}
                    </span>
                    <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {t.workoutsCap}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1.5 px-1">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F59E0B] text-white">
                      <Timer className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums leading-none mt-0.5">
                      {totalWorkoutMinutes}
                    </span>
                    <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {t.minutesCap}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1.5 px-1">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#22C55E] text-white">
                      <Footprints className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums leading-none mt-0.5">
                      {stepsDisplay}
                    </span>
                    <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {t.stepsCap}
                    </span>
                  </div>
                </div>

                {/* Settings Group */}
                <div className="w-full space-y-2">
                  <p className="text-xs font-bold text-[#475569] dark:text-[#CBD5E1] px-0.5">
                    {t.settingsWord}
                  </p>
                  <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#222630] divide-y divide-[#E2E8F0] dark:divide-[#2E3542]">
                    <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {t.countTowardsGoals}
                        </span>
                        <span title={t.countTowardsGoalsHint} className="text-[#64748B] dark:text-[#94A3B8] shrink-0">
                          <Info className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={state.goals.addExerciseBonusToBudget}
                        aria-label={t.countTowardsGoals}
                        dir="ltr"
                        onClick={() =>
                          updateGoals({
                            ...state.goals,
                            addExerciseBonusToBudget: !state.goals.addExerciseBonusToBudget,
                          })
                        }
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer ${
                          state.goals.addExerciseBonusToBudget
                            ? 'bg-[var(--accent)]'
                            : 'bg-slate-300 dark:bg-[#3A4150]'
                        }`}
                      >
                        <span
                          className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                            state.goals.addExerciseBonusToBudget ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {t.includeStepsActivity}
                        </span>
                        <span title={t.includeStepsActivityHint} className="text-[#64748B] dark:text-[#94A3B8] shrink-0">
                          <Info className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={includeStepsActivity}
                        aria-label={t.includeStepsActivity}
                        dir="ltr"
                        onClick={() =>
                          updatePreferences({ includeStepsActivity: !includeStepsActivity })
                        }
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer ${
                          includeStepsActivity
                            ? 'bg-[var(--accent)]'
                            : 'bg-slate-300 dark:bg-[#3A4150]'
                        }`}
                      >
                        <span
                          className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                            includeStepsActivity ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Outlined Log Workout CTA */}
                <button
                  type="button"
                  onClick={openLogWorkoutModal}
                  className="w-full min-h-[44px] rounded-2xl border-2 border-[var(--accent-ring)] text-[var(--accent-text)] hover:bg-[var(--accent-soft)] inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{t.logWorkout}</span>
                </button>

                {/* Today's Workouts List */}
                <div className="w-full space-y-2">
                  <p className="text-xs font-bold text-[#475569] dark:text-[#CBD5E1] px-0.5">
                    {t.todaysWorkouts}
                  </p>
                  <div className="space-y-2">
                    {includeStepsActivity && stepsCount > 0 && (
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#222630] px-3.5 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#22C55E] text-white">
                            <Footprints className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                              {t.stepsEstimated}
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                              {t.stepsCountLabel(stepsCount.toLocaleString())} · 0 {t.min}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums shrink-0">
                          {fmtEnergy(stepsCalories)} {unitShort}
                        </span>
                      </div>
                    )}

                    {dayWorkouts.map((w) => (
                      <div
                        key={w.id}
                        className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#222630] px-3.5 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6366F1] text-white">
                            <Dumbbell className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                              {w.name}
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                              {w.durationMinutes} {t.min}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                            {fmtEnergy(w.caloriesBurned)} {unitShort}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteWorkout(w.id)}
                            aria-label={`${t.deleteWord} ${w.name}`}
                            className="h-7 w-7 flex items-center justify-center rounded-lg text-[#64748B] hover:text-rose-500 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {(!includeStepsActivity || stepsCount === 0) && dayWorkouts.length === 0 && (
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] text-center py-3 rounded-2xl border border-dashed border-[#E2E8F0] dark:border-[#2E3542]">
                        {t.noWorkoutsLogged(fmtDisplayDate(selectedDate, todayKey))}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Right: Consumed / Remaining / Log Actions + Start Fasting Mode */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          {/* Consumed & Remaining Cards (Icon Left + Bold Value) */}
          <div className="grid grid-cols-2 gap-3.5">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-4 sm:p-5 flex items-center gap-3.5">
              <Utensils className="w-6 h-6 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  {t.consumed}
                </span>
                <p className="text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums mt-0.5 truncate">
                  {(preferences.energyUnit === 'kj'
                    ? Math.round(totals.calories * 4.184)
                    : totals.calories
                  ).toLocaleString()}{' '}
                  {preferences.energyUnit === 'kj' ? t.kj : t.cal}
                </p>
              </div>
            </div>

            <div className="relative rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-4 sm:p-5 flex items-center gap-3.5">
              <Clock className="w-6 h-6 text-[#64748B] dark:text-[#94A3B8] shrink-0" aria-hidden="true" />
              <div className="min-w-0 pe-6">
                <span className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  {remainingCalories >= 0 ? t.remaining : t.overTarget}
                </span>
                <p
                  className={`text-xl sm:text-2xl font-extrabold tabular-nums mt-0.5 truncate ${
                    remainingCalories < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-[#0F172A] dark:text-[#F8FAFC]'
                  }`}
                >
                  {(preferences.energyUnit === 'kj'
                    ? Math.round(Math.abs(remainingCalories) * 4.184)
                    : Math.abs(remainingCalories)
                  ).toLocaleString()}{' '}
                  {preferences.energyUnit === 'kj' ? t.kj : t.cal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openGoalsModal()}
                aria-label={t.editWord}
                className="absolute top-2.5 end-2.5 h-8 w-8 flex items-center justify-center rounded-full bg-slate-100 dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white cursor-pointer transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Primary Action Buttons: + Log Meal & Quick Log */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => openLogMealModal()}
              className="inline-flex items-center justify-center gap-2 min-h-[50px] px-4 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{t.logMeal}</span>
            </button>

            <button
              type="button"
              onClick={openQuickLogModal}
              className="inline-flex items-center justify-center gap-2 min-h-[50px] px-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] hover:border-[var(--accent-ring)] text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-4 h-4 text-[#64748B] dark:text-[#CBD5E1]" aria-hidden="true" />
              <span>{t.quickLog}</span>
            </button>
          </div>

          {/* Unlocked Start Fasting Mode Card with coral-orange header stripe */}
          <div className="rounded-3xl border border-[#EA580C]/40 bg-gradient-to-br from-[#161D28] via-[#1B2230] to-[#11151D] text-[#FFFFFF] overflow-hidden shadow-sm">
              <div className="h-2 w-full bg-gradient-to-r from-[#FB7185] via-[#F97316] to-[#FB923C]" />
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#FB923C] border border-white/10">
                      <Timer className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-sm font-extrabold text-[#FFFFFF]">
                        {state.fasting.active ? `${t.fastingActive} · ${state.fasting.protocol}` : t.startFastingMode}
                      </h2>
                      <p className="text-xs text-[#CBD5E1]">{fastingStage}</p>
                    </div>
                  </div>

                  <span className="text-xs font-bold text-[#CBD5E1] tabular-nums">
                    {t.completedFasts(state.fasting.completedCount)}
                  </span>
                </div>

                {/* Protocol Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  {fastingProtocols.map((p) => {
                    const selected = state.fasting.protocol === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          const hrs = p.id === 'custom' ? customFastHours : p.hours;
                          setFastingProtocol(p.id, hrs);
                        }}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                          selected
                            ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                            : 'bg-white/10 text-[#F8FAFC] hover:bg-white/20 border border-white/10'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}

                  {state.fasting.protocol === 'custom' && (
                    <div className="flex items-center gap-1.5 ms-1">
                      <NumericInput
                        min={4}
                        max={72}
                        fallbackOnBlur={14}
                        aria-label={t.customFast}
                        value={customFastHours}
                        onValueChange={(hrs) => {
                          setCustomFastHours(hrs);
                          if (hrs >= 4) setFastingProtocol('custom', hrs);
                        }}
                        className="w-16 min-h-[36px] px-2 rounded-lg bg-[#252A34] border border-[#475569] text-white text-base font-bold tabular-nums"
                      />
                      <span className="text-xs text-[#CBD5E1]">{t.hrs}</span>
                    </div>
                  )}
                </div>

                {/* Live Timer & Control */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="space-y-1">
                    {state.fasting.active ? (
                      <>
                        <div dir="ltr" className="font-mono text-2xl sm:text-3xl font-bold tracking-tight text-[#FFFFFF] tabular-nums">
                          {elapsedFmt.hours}:{elapsedFmt.minutes}:{elapsedFmt.seconds}
                        </div>
                        <p className="text-xs text-[#CBD5E1] tabular-nums">
                          {t.fastRemaining(remainingFmt.hours, remainingFmt.minutes, fastProgressPct, state.fasting.targetHours)}
                        </p>
                      </>
                    ) : (
                      <>
                        <div dir="ltr" className="font-mono text-2xl font-bold tracking-tight text-[#FFFFFF] tabular-nums">
                          {state.fasting.targetHours}:00:00
                        </div>
                        <p className="text-xs text-[#CBD5E1]">
                          {t.targetFastingWindow(state.fasting.protocol)}
                        </p>
                      </>
                    )}
                  </div>

                  {state.fasting.active ? (
                    <button
                      type="button"
                      onClick={stopFasting}
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>{t.endFast}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        startFasting(
                          state.fasting.protocol,
                          state.fasting.protocol === 'custom' ? customFastHours : state.fasting.targetHours
                        )
                      }
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>{t.startFast}</span>
                    </button>
                  )}
                </div>

                {state.fasting.active && (
                  <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                      style={{ width: `${fastProgressPct}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
        </div>
      </section>

      {/* Today's Summary Section (100% Unlocked) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            {t.todaysSummary}
          </h2>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className="text-xs font-bold text-[var(--accent-text)] hover:underline cursor-pointer whitespace-nowrap"
          >
            {t.viewFullDiary} →
          </button>
        </div>

        {/* 4 Primary Nutrient Cards: Calories, Protein (g), Carbs (g), Fat (g) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              label: t.calories,
              value: totals.calories,
              target: effectiveCalorieTarget,
              unit: t.kcal,
              badgeBg: 'bg-[#FF5722]',
              barColor: 'bg-[#FF5722]',
              pctText: 'text-[#C2410C] dark:text-[#FDBA74]',
              miniLogo: '🔥',
              hoverBorder: 'hover:border-[#FF5722]/60',
            },
            {
              label: `${t.protein} (g)`,
              value: totals.protein,
              target: state.goals.protein,
              unit: 'g',
              badgeBg: 'bg-[#2563EB]',
              barColor: 'bg-[#2563EB]',
              pctText: 'text-[#1D4ED8] dark:text-[#60A5FA]',
              miniLogo: '💪',
              hoverBorder: 'hover:border-[#2563EB]/60',
            },
            {
              label: `${t.carbs} (g)`,
              value: totals.carbs,
              target: state.goals.carbs,
              unit: 'g',
              badgeBg: 'bg-[#16A34A]',
              barColor: 'bg-[#16A34A]',
              pctText: 'text-[#15803D] dark:text-[#4ADE80]',
              miniLogo: '🌾',
              hoverBorder: 'hover:border-[#16A34A]/60',
            },
            {
              label: `${t.fat} (g)`,
              value: totals.fat,
              target: state.goals.fat,
              unit: 'g',
              badgeBg: 'bg-[#EAB308]',
              barColor: 'bg-[#EAB308]',
              pctText: 'text-[#A16207] dark:text-[#FACC15]',
              miniLogo: '🥑',
              hoverBorder: 'hover:border-[#EAB308]/60',
            },
          ].map((item) => {
            const pct = Math.min(100, Math.round((item.value / Math.max(1, item.target)) * 100));
            const left = Math.round((item.target - item.value) * 10) / 10;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => openLogMealModal()}
                className={`text-start rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] ${item.hoverBorder} p-4 space-y-3 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${item.badgeBg} text-sm shadow-sm`}
                      aria-hidden="true"
                    >
                      {item.miniLogo}
                    </span>
                    <span className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                      {item.label}
                    </span>
                  </div>
                  <span className={`text-xs font-extrabold tabular-nums shrink-0 ${item.pctText}`}>
                    {pct}%
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {item.value.toLocaleString()}
                  </span>
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                    / {item.target.toLocaleString()} {item.unit}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#252A34] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.barColor} transition-all duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                    {left > 0
                      ? `${left.toLocaleString()} ${item.unit} ${t.leftToday}`
                      : t.targetReached}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Unlocked Advanced Nutrients Grid (NO LOCKS) */}
        <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              {t.advancedNutrients}
            </h3>
            <span className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1]">
              {t.calculatedLive}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              {
                label: t.sugar,
                val: totals.sugar,
                target: state.goals.sugar,
                unit: 'g',
                color: 'bg-[#EC4899]',
                iconBg: 'bg-pink-100 dark:bg-pink-950/70 text-pink-700 dark:text-pink-300',
                icon: Box,
              },
              {
                label: t.sodium,
                val: totals.sodium,
                target: state.goals.sodium,
                unit: 'mg',
                color: 'bg-[#F59E0B]',
                iconBg: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300',
                icon: ShieldAlert,
              },
              {
                label: t.fiber,
                val: totals.fiber,
                target: state.goals.fiber,
                unit: 'g',
                color: 'bg-[#10B981]',
                iconBg: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300',
                icon: Sprout,
              },
              {
                label: t.satFat,
                val: totals.saturatedFat,
                target: state.goals.saturatedFat,
                unit: 'g',
                color: 'bg-[#F97316]',
                iconBg: 'bg-orange-100 dark:bg-orange-950/70 text-orange-800 dark:text-orange-300',
                icon: Flame,
              },
              {
                label: t.unsatFat,
                val: totals.unsaturatedFat,
                target: state.goals.unsaturatedFat,
                unit: 'g',
                color: 'bg-[#0EA5E9]',
                iconBg: 'bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300',
                icon: Heart,
              },
            ].map((nut) => {
              const Icon = nut.icon;
              const pct = Math.min(100, Math.round((nut.val / Math.max(1, nut.target)) * 100));
              return (
                <div
                  key={nut.label}
                  className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${nut.iconBg}`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {nut.label}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1] tabular-nums shrink-0">
                      {pct}%
                    </span>
                  </div>
                  <p className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                    {nut.val}
                    <span className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1] ms-1">
                      / {nut.target} {nut.unit}
                    </span>
                  </p>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#1C2026] overflow-hidden">
                    <div className={`h-full rounded-full ${nut.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Unlocked Interactive Water & Sleep Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Water Card */}
          <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300">
                  <Droplets className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{t.water}</h3>
                  <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                    {metrics.waterMl.toLocaleString()} / {state.goals.waterMl.toLocaleString()} {t.ml}
                  </p>
                </div>
              </div>
              <span className="text-sm font-extrabold text-sky-700 dark:text-sky-300 tabular-nums">
                {Math.min(100, Math.round((metrics.waterMl / Math.max(1, state.goals.waterMl)) * 100))}%
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#252A34] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0EA5E9] transition-all duration-300"
                style={{
                  width: `${Math.min(100, (metrics.waterMl / Math.max(1, state.goals.waterMl)) * 100)}%`,
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustWater(selectedDate, -250)}
                aria-label={`-250 ${t.ml}`}
                className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] hover:border-slate-400 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>250{t.ml}</span>
              </button>
              <button
                type="button"
                onClick={() => adjustWater(selectedDate, 250)}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:hover:bg-[#7DD3FC] dark:text-[#082F49] text-xs font-extrabold cursor-pointer transition-colors"
              >
                +250{t.ml}
              </button>
              <button
                type="button"
                onClick={() => adjustWater(selectedDate, 500)}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:hover:bg-[#7DD3FC] dark:text-[#082F49] text-xs font-extrabold cursor-pointer transition-colors"
              >
                +500{t.ml}
              </button>
            </div>
          </div>

          {/* Sleep Card */}
          <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-950/70 text-violet-700 dark:text-violet-300">
                  <Moon className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{t.sleep}</h3>
                  <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                    {metrics.sleepHours} / {state.goals.sleepHours} {t.hrs}
                  </p>
                </div>
              </div>
              <span className="text-sm font-extrabold text-violet-700 dark:text-violet-300 tabular-nums">
                {Math.min(100, Math.round((metrics.sleepHours / Math.max(1, state.goals.sleepHours)) * 100))}%
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#252A34] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#8B5CF6] transition-all duration-300"
                style={{
                  width: `${Math.min(100, (metrics.sleepHours / Math.max(1, state.goals.sleepHours)) * 100)}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => adjustSleep(selectedDate, -0.5)}
                aria-label={`-0.5 ${t.hr}`}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] hover:border-slate-400 text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
                <span>0.5 {t.hr}</span>
              </button>
              <button
                type="button"
                onClick={() => adjustSleep(selectedDate, 0.5)}
                aria-label={`+0.5 ${t.hr}`}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white dark:bg-[#8B5CF6] dark:hover:bg-[#A78BFA] dark:text-white text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>0.5 {t.hr}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
