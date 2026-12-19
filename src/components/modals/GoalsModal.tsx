import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Droplet,
  Dumbbell,
  Flame,
  RotateCcw,
  Wheat,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { GoalMode, UserGoals } from '../../types/tracker';
import { addDays } from '../../utils/dateUtils';
import { calculateDailyTargets } from '../../utils/calorieMacroCalculator';
import { useModalScrollLock } from '../../utils/useModalScrollLock';
import { useT } from '../../i18n/translations';
import { NumericInput, parseDecimalInput } from '../common/NumericInput';

type QuickPreset = 'custom' | 'fat-loss' | 'maintain' | 'build';

function goalModeToPreset(mode: GoalMode | 'custom' | undefined): QuickPreset {
  if (mode === 'custom') return 'custom';
  if (mode === 'cutting') return 'fat-loss';
  if (mode === 'bulking') return 'build';
  return 'maintain';
}

function presetToGoalMode(preset: QuickPreset): GoalMode | 'custom' {
  if (preset === 'fat-loss') return 'cutting';
  if (preset === 'build') return 'bulking';
  if (preset === 'maintain') return 'maintaining';
  return 'custom';
}

export function GoalsModal() {
  const {
    modals,
    closeGoalsModal,
    state,
    todayKey,
    preferences,
    activeGoalSetId,
    updatePreferences,
    updateGoals,
    addGoalSet,
    updateGoalSet,
    resetSampleData,
  } = useApp();
  const { t } = useT();

  const defaultDate = addDays(todayKey, 90);
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const [preset, setPreset] = useState<QuickPreset>(() =>
    goalModeToPreset(preferences.goalMode)
  );
  const [showExtraTargets, setShowExtraTargets] = useState(false);
  const [form, setForm] = useState<UserGoals>({
    ...state.goals,
    targetDate: state.goals.targetDate || '',
  });
  const [weightInput, setWeightInput] = useState<string>(
    String(state.goals.targetWeightKg || '')
  );
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (modals.goalsOpen) {
      setShowExtraTargets(false);
      setConfirmReset(false);
      if (modals.creatingGoalSet) {
        const calc = calculateDailyTargets(preferences);
        setPreset(goalModeToPreset(calc.goalMode));
        setForm({
          ...state.goals,
          goalName: '',
          targetDate: '',
          calories: calc.calories,
          protein: calc.protein,
          carbs: calc.carbs,
          fat: calc.fat,
          fiber: calc.fiber,
          saturatedFat: calc.saturatedFat,
          unsaturatedFat: calc.unsaturatedFat,
          sodium: calc.sodium,
          sugar: calc.sugar,
          targetWeightKg: calc.suggestedTargetWeightKg,
          goalMode: calc.goalMode,
        });
        setWeightInput(String(calc.suggestedTargetWeightKg));
      } else if (modals.editingGoalSet) {
        const initialMode =
          modals.editingGoalSet.goalMode === 'custom'
            ? 'custom'
            : modals.editingGoalSet.goalMode ?? preferences.goalMode ?? 'maintaining';
        setPreset(goalModeToPreset(initialMode));
        setForm({
          ...modals.editingGoalSet,
          targetDate: modals.editingGoalSet.targetDate || '',
        });
        setWeightInput(
          modals.editingGoalSet.targetWeightKg
            ? String(modals.editingGoalSet.targetWeightKg)
            : ''
        );
      } else {
        const initialMode =
          state.goals.goalMode === 'custom'
            ? 'custom'
            : state.goals.goalMode ?? preferences.goalMode ?? 'maintaining';
        setPreset(goalModeToPreset(initialMode));
        setForm({
          ...state.goals,
          targetDate: state.goals.targetDate || '',
        });
        setWeightInput(state.goals.targetWeightKg ? String(state.goals.targetWeightKg) : '');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modals.goalsOpen, modals.creatingGoalSet, modals.editingGoalSet]);

  useModalScrollLock(modals.goalsOpen);

  if (!modals.goalsOpen) return null;

  const applyQuickStartPreset = (nextPreset: QuickPreset) => {
    setPreset(nextPreset);
    if (nextPreset === 'custom') {
      setForm((prev) => ({ ...prev, goalMode: 'custom' }));
      return;
    }

    const goalMode: GoalMode =
      nextPreset === 'fat-loss'
        ? 'cutting'
        : nextPreset === 'build'
        ? 'bulking'
        : 'maintaining';

    const calc = calculateDailyTargets({
      ...preferences,
      goalMode,
    });

    setForm((prev) => ({
      ...prev,
      calories: calc.calories,
      protein: calc.protein,
      carbs: calc.carbs,
      fat: calc.fat,
      fiber: calc.fiber,
      saturatedFat: calc.saturatedFat,
      unsaturatedFat: calc.unsaturatedFat,
      sodium: calc.sodium,
      sugar: calc.sugar,
      targetWeightKg: calc.suggestedTargetWeightKg,
      goalMode: calc.goalMode,
      goalName:
        prev.goalName.trim() ||
        (nextPreset === 'fat-loss'
          ? t.presetFatLoss
          : nextPreset === 'build'
          ? t.presetBuild
          : t.presetMaintain),
    }));
    setWeightInput(String(calc.suggestedTargetWeightKg));
  };

  const applyProfileAutoCalculate = () => {
    const calc = calculateDailyTargets(preferences);
    setPreset(goalModeToPreset(calc.goalMode));
    setForm((prev) => ({
      ...prev,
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
    }));
  };

  const handleNumberChange = (field: keyof UserGoals, val: string) => {
    const parsed = parseDecimalInput(val);
    setPreset('custom');
    setForm((prev) => ({
      ...prev,
      goalMode: 'custom',
      [field]: Number.isFinite(parsed) ? Math.max(0, parsed) : 0,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedWeight = parseDecimalInput(weightInput);
    const safeCalories =
      Number.isFinite(form.calories) && form.calories > 0
        ? Math.round(form.calories)
        : state.goals.calories || 2200;
    const safeProtein =
      Number.isFinite(form.protein) && form.protein >= 0 ? Math.round(form.protein) : 0;
    const safeCarbs =
      Number.isFinite(form.carbs) && form.carbs >= 0 ? Math.round(form.carbs) : 0;
    const safeFat =
      Number.isFinite(form.fat) && form.fat >= 0 ? Math.round(form.fat) : 0;
    const safeFiber =
      Number.isFinite(form.fiber) && form.fiber >= 0 ? Math.round(form.fiber) : 0;
    const safeSatFat =
      Number.isFinite(form.saturatedFat) && form.saturatedFat >= 0
        ? Math.round(form.saturatedFat)
        : 0;
    const safeUnsatFat =
      Number.isFinite(form.unsaturatedFat) && form.unsaturatedFat >= 0
        ? Math.round(form.unsaturatedFat)
        : 0;
    const safeSodium =
      Number.isFinite(form.sodium) && form.sodium >= 0 ? Math.round(form.sodium) : 0;
    const safeSugar =
      Number.isFinite(form.sugar) && form.sugar >= 0 ? Math.round(form.sugar) : 0;
    const safeWaterMl =
      Number.isFinite(form.waterMl) && form.waterMl >= 0 ? Math.round(form.waterMl) : 0;
    const safeSleepHours =
      Number.isFinite(form.sleepHours) && form.sleepHours >= 0
        ? Math.min(24, Math.round(form.sleepHours * 10) / 10)
        : 0;
    const safeExerciseCalories =
      Number.isFinite(form.exerciseCalories) && form.exerciseCalories >= 0
        ? Math.round(form.exerciseCalories)
        : 0;
    const safeWeight =
      Number.isFinite(parsedWeight) && parsedWeight >= 25
        ? parsedWeight
        : state.goals.targetWeightKg || preferences.weightKg || 70;

    const resolvedGoalMode = presetToGoalMode(preset);

    const cleaned: UserGoals & { targetDate: string } = {
      ...form,
      calories: safeCalories,
      protein: safeProtein,
      carbs: safeCarbs,
      fat: safeFat,
      fiber: safeFiber,
      saturatedFat: safeSatFat,
      unsaturatedFat: safeUnsatFat,
      sodium: safeSodium,
      sugar: safeSugar,
      waterMl: safeWaterMl,
      sleepHours: safeSleepHours,
      exerciseCalories: safeExerciseCalories,
      targetWeightKg: safeWeight,
      goalMode: resolvedGoalMode,
      goalName:
        form.goalName.trim() ||
        (modals.creatingGoalSet ? 'New Goal Set' : 'My First Goals'),
      targetDate: form.targetDate || defaultDate,
    };

    const isEditingActive =
      modals.creatingGoalSet ||
      !modals.editingGoalSet ||
      modals.editingGoalSet.id === activeGoalSetId;
    if (isEditingActive && resolvedGoalMode !== 'custom') {
      updatePreferences({ goalMode: resolvedGoalMode });
    }

    if (modals.creatingGoalSet) {
      addGoalSet(cleaned);
    } else if (modals.editingGoalSet) {
      updateGoalSet(modals.editingGoalSet.id, cleaned);
    } else {
      updateGoals(cleaned);
    }
    closeGoalsModal();
  };

  const formatTargetDisplay = (dateStr: string) => {
    if (!dateStr) return t.selectDateOptional;
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const fieldInputClass =
    'w-full min-h-[48px] px-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]';
  const miniInputClass =
    'w-full min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] text-base font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 sm:p-4 pt-[env(safe-area-inset-top)] ios-modal-backdrop"
      onClick={closeGoalsModal}
      role="dialog"
      aria-modal="true"
      aria-labelledby="goals-modal-title"
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header matching IMG_4073: [X] | Create New Goal Set / Edit Goal Set | [✓ Save] */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
            <button
              type="button"
              onClick={closeGoalsModal}
              aria-label="Close goals modal"
              className="h-10 w-10 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-200 dark:hover:bg-[#2E3542] cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            <h2
              id="goals-modal-title"
              className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] text-center truncate"
            >
              {modals.creatingGoalSet ? t.createNewGoalSet : t.editGoalSet}
            </h2>

            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
              <span>{t.saveWord}</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto ios-scroll px-5 py-5 space-y-5">
            {/* Quick Start Presets */}
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.quickStart}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    {t.quickStartDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={applyProfileAutoCalculate}
                  className="shrink-0 min-h-[32px] px-3 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-[11px] font-extrabold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {t.autoCalculateFromProfile}
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'custom', label: t.presetCustom },
                    { id: 'fat-loss', label: t.presetFatLoss },
                    { id: 'maintain', label: t.presetMaintain },
                    { id: 'build', label: t.presetBuild },
                  ] as { id: QuickPreset; label: string }[]
                ).map((item) => {
                  const active = preset === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applyQuickStartPreset(item.id)}
                      className={`min-h-[40px] px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-2 border-[var(--accent)] text-[var(--accent-text)] bg-[var(--accent-soft)]/35'
                          : 'border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1] hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Goal Set Name */}
            <div>
              <label
                htmlFor="goal-name"
                className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2"
              >
                {t.goalSetName}
              </label>
              <input
                id="goal-name"
                type="text"
                value={form.goalName}
                onChange={(e) => setForm((p) => ({ ...p, goalName: e.target.value }))}
                className={fieldInputClass}
                placeholder={t.goalNamePlaceholder}
              />
            </div>

            {/* Weight Goal (kg) */}
            <div>
              <label
                htmlFor="goal-weight"
                className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2"
              >
                {t.weightGoalKgLabel}
              </label>
              <NumericInput
                id="goal-weight"
                allowDecimal
                min={30}
                max={350}
                value={weightInput}
                onStringChange={(next) => {
                  setPreset('custom');
                  setWeightInput(next);
                  const n = parseDecimalInput(next);
                  if (Number.isFinite(n)) {
                    setForm((p) => ({ ...p, targetWeightKg: Math.max(0, n) }));
                  }
                }}
                placeholder={t.enterTargetWeight}
                className={`${fieldInputClass} tabular-nums`}
              />
            </div>

            {/* Target Date (Optional) */}
            <div>
              <label
                htmlFor="goal-target-date"
                className="block text-sm font-bold text-[#475569] dark:text-[#CBD5E1] mb-2"
              >
                {t.targetDateOptional}
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <div
                    aria-hidden="true"
                    className="w-full min-h-[48px] px-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] flex items-center justify-between text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] pointer-events-none"
                  >
                    <span className={form.targetDate ? '' : 'text-[#475569] dark:text-[#94A3B8]'}>
                      {formatTargetDisplay(form.targetDate || '')}
                    </span>
                    <ChevronDown className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                  </div>
                  <input
                    ref={dateInputRef}
                    id="goal-target-date"
                    type="date"
                    aria-label={t.targetDateOptional}
                    value={form.targetDate || ''}
                    onChange={(e) => setForm((p) => ({ ...p, targetDate: e.target.value }))}
                    onClick={(e) => {
                      if (typeof window !== 'undefined' && !('ontouchstart' in window)) {
                        try {
                          e.currentTarget.showPicker?.();
                        } catch {
                          // fallback to native browser date picker
                        }
                      }
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 appearance-none"
                  />
                </div>
                {form.targetDate && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, targetDate: '' }))}
                    className="min-h-[48px] px-3 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] text-xs font-bold text-[#64748B] hover:text-rose-500 cursor-pointer shrink-0"
                  >
                    {t.clearDate}
                  </button>
                )}
              </div>
            </div>

            {/* Nutrition Goals 2x2 Card Grid matching IMG_4073 */}
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.nutritionGoalsTitle}
              </h3>

              <div className="grid grid-cols-2 gap-3">
                {/* Calories Card */}
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34]/75 p-4 flex flex-col items-center gap-2.5">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF5722] text-white shadow-sm">
                    <Flame className="w-5 h-5 fill-current" aria-hidden="true" />
                  </span>
                  <label
                    htmlFor="goal-cal"
                    className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]"
                  >
                    {t.calories}
                  </label>
                  <div className="w-full flex items-stretch rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] overflow-hidden">
                    <NumericInput
                      id="goal-cal"
                      allowDecimal
                      min={0}
                      max={10000}
                      emptyWhenZero
                      value={form.calories}
                      onValueChange={(num) => handleNumberChange('calories', String(num))}
                      placeholder="2200"
                      className="w-full min-w-0 min-h-[40px] px-2 text-center text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] bg-transparent tabular-nums focus:outline-none"
                    />
                    <span className="px-2.5 flex items-center justify-center bg-slate-100 dark:bg-[#252A34] border-s border-[#E2E8F0] dark:border-[#2E3542] text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">
                      kcal
                    </span>
                  </div>
                </div>

                {/* Protein Card */}
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34]/75 p-4 flex flex-col items-center gap-2.5">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#0EA5E9] text-white shadow-sm">
                    <Dumbbell className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <label
                    htmlFor="goal-prot"
                    className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]"
                  >
                    {t.protein}
                  </label>
                  <div className="w-full flex items-stretch rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] overflow-hidden">
                    <NumericInput
                      id="goal-prot"
                      allowDecimal
                      min={0}
                      emptyWhenZero
                      value={form.protein}
                      onValueChange={(num) => handleNumberChange('protein', String(num))}
                      placeholder="165"
                      className="w-full min-w-0 min-h-[40px] px-2 text-center text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] bg-transparent tabular-nums focus:outline-none"
                    />
                    <span className="px-3 flex items-center justify-center bg-slate-100 dark:bg-[#252A34] border-s border-[#E2E8F0] dark:border-[#2E3542] text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">
                      g
                    </span>
                  </div>
                </div>

                {/* Carbs Card */}
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34]/75 p-4 flex flex-col items-center gap-2.5">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#22C55E] text-white shadow-sm">
                    <Wheat className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <label
                    htmlFor="goal-carbs"
                    className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]"
                  >
                    {t.carbs}
                  </label>
                  <div className="w-full flex items-stretch rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] overflow-hidden">
                    <NumericInput
                      id="goal-carbs"
                      allowDecimal
                      min={0}
                      emptyWhenZero
                      value={form.carbs}
                      onValueChange={(num) => handleNumberChange('carbs', String(num))}
                      placeholder="230"
                      className="w-full min-w-0 min-h-[40px] px-2 text-center text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] bg-transparent tabular-nums focus:outline-none"
                    />
                    <span className="px-3 flex items-center justify-center bg-slate-100 dark:bg-[#252A34] border-s border-[#E2E8F0] dark:border-[#2E3542] text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">
                      g
                    </span>
                  </div>
                </div>

                {/* Fat Card */}
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34]/75 p-4 flex flex-col items-center gap-2.5">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#F59E0B] text-white shadow-sm">
                    <Droplet className="w-5 h-5 fill-current" aria-hidden="true" />
                  </span>
                  <label
                    htmlFor="goal-fat"
                    className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]"
                  >
                    {t.fat}
                  </label>
                  <div className="w-full flex items-stretch rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] overflow-hidden">
                    <NumericInput
                      id="goal-fat"
                      allowDecimal
                      min={0}
                      emptyWhenZero
                      value={form.fat}
                      onValueChange={(num) => handleNumberChange('fat', String(num))}
                      placeholder="70"
                      className="w-full min-w-0 min-h-[40px] px-2 text-center text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] bg-transparent tabular-nums focus:outline-none"
                    />
                    <span className="px-3 flex items-center justify-center bg-slate-100 dark:bg-[#252A34] border-s border-[#E2E8F0] dark:border-[#2E3542] text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">
                      g
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Collapsible Additional Targets, Exercise Bonus & Reset */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowExtraTargets((s) => !s)}
                className="w-full min-h-[42px] px-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34]/60 flex items-center justify-between text-xs font-bold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
              >
                <span>{t.moreOptions}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showExtraTargets ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {showExtraTargets && (
                <div className="mt-4 space-y-5 pt-2">
                  {/* Hydration, Sleep & Exercise */}
                  <div>
                    <h4 className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] mb-2.5">
                      {t.hydrationSleepActivity}
                    </h4>
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label htmlFor="goal-water" className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                          {t.waterMlLabel}
                        </label>
                        <NumericInput
                          id="goal-water"
                          min={0}
                          emptyWhenZero
                          value={form.waterMl}
                          onValueChange={(num) => handleNumberChange('waterMl', String(num))}
                          className={miniInputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="goal-sleep" className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                          {t.sleepHrsLabel}
                        </label>
                        <NumericInput
                          id="goal-sleep"
                          allowDecimal
                          min={0}
                          max={24}
                          emptyWhenZero
                          value={form.sleepHours}
                          onValueChange={(num) => handleNumberChange('sleepHours', String(num))}
                          className={miniInputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="goal-exercise" className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                          {t.burnGoalKcal}
                        </label>
                        <NumericInput
                          id="goal-exercise"
                          min={0}
                          emptyWhenZero
                          value={form.exerciseCalories}
                          onValueChange={(num) => handleNumberChange('exerciseCalories', String(num))}
                          className={miniInputClass}
                        />
                      </div>
                    </div>

                    <label className="mt-3 flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] cursor-pointer">
                      <div>
                        <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {t.addExerciseBonusLabel}
                        </p>
                        <p className="text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                          {t.addExerciseBonusDesc}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={form.addExerciseBonusToBudget}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, addExerciseBonusToBudget: e.target.checked }))
                        }
                        className="h-5 w-5 accent-[var(--accent)] rounded cursor-pointer shrink-0"
                      />
                    </label>
                  </div>

                  {/* Advanced Nutrients */}
                  <div>
                    <h4 className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] mb-2.5">
                      {t.advancedNutrientTargets}
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label htmlFor="goal-sugar" className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                          {t.sugarG}
                        </label>
                        <NumericInput id="goal-sugar" allowDecimal min={0} emptyWhenZero value={form.sugar} onValueChange={(num) => handleNumberChange('sugar', String(num))} className={miniInputClass} />
                      </div>
                      <div>
                        <label htmlFor="goal-sodium" className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                          {t.sodiumMg}
                        </label>
                        <NumericInput id="goal-sodium" allowDecimal min={0} emptyWhenZero value={form.sodium} onValueChange={(num) => handleNumberChange('sodium', String(num))} className={miniInputClass} />
                      </div>
                      <div>
                        <label htmlFor="goal-fiber" className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                          {t.fiberG}
                        </label>
                        <NumericInput id="goal-fiber" allowDecimal min={0} emptyWhenZero value={form.fiber} onValueChange={(num) => handleNumberChange('fiber', String(num))} className={miniInputClass} />
                      </div>
                      <div>
                        <label htmlFor="goal-sat" className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                          {t.satFatG}
                        </label>
                        <NumericInput id="goal-sat" allowDecimal min={0} emptyWhenZero value={form.saturatedFat} onValueChange={(num) => handleNumberChange('saturatedFat', String(num))} className={miniInputClass} />
                      </div>
                      <div>
                        <label htmlFor="goal-uns" className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                          {t.unsatFatG}
                        </label>
                        <NumericInput id="goal-uns" allowDecimal min={0} emptyWhenZero value={form.unsaturatedFat} onValueChange={(num) => handleNumberChange('unsaturatedFat', String(num))} className={miniInputClass} />
                      </div>
                    </div>
                  </div>

                  {/* Reset sample data */}
                  <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#2E3542]">
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] hover:text-rose-600 dark:hover:text-rose-400 min-h-[36px] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.resetSampleData}</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                          {t.restoreDefaults}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            resetSampleData();
                            closeGoalsModal();
                          }}
                          className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          {t.confirmWord}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="px-2 py-1 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                        >
                          {t.cancel}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
