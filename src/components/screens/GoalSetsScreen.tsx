import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Droplets,
  Dumbbell,
  Flame,
  HelpCircle,
  Moon,
  Pencil,
  Plus,
  Scale,
  Sparkles,
  Trash2,
  Wheat,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { GoalSet } from '../../types/tracker';
import { addDays } from '../../utils/dateUtils';
import { calculateDailyTargets } from '../../utils/calorieMacroCalculator';
import { useModalScrollLock } from '../../utils/useModalScrollLock';

function formatTargetDate(dateKey: string): string {
  if (!dateKey) return 'Not set';
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function GoalSetsScreen() {
  const {
    goBackFromGoals,
    goalSets,
    activeGoalSetId,
    setActiveGoalSet,
    deleteGoalSet,
    updateGoalSet,
    openGoalsModal,
    preferences,
    todayKey,
  } = useApp();
  const { t, activityLabel, fmtTargetDate } = useT();

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [recsOpen, setRecsOpen] = useState(false);
  const [recObjective, setRecObjective] = useState<'cut' | 'maintain' | 'gain'>('maintain');

  useModalScrollLock(recsOpen);

  const isImperial = preferences.unitPreference === 'imperial';
  const isKj = preferences.energyUnit === 'kj';

  const fmtWeight = (kg: number) => {
    if (isImperial) {
      return `${(Math.round(kg * 2.20462 * 10) / 10).toFixed(1)} ${t.lbs}`;
    }
    return `${(Math.round(kg * 10) / 10).toFixed(1)} ${t.kg}`;
  };

  const fmtEnergy = (kcal: number) => {
    if (isKj) return `${Math.round(kcal * 4.184).toLocaleString()} ${t.kj}`;
    return `${Math.round(kcal).toLocaleString()} ${t.cal}`;
  };

  // Recommended daily calorie & macro estimate using Mifflin-St Jeor + body stats + daily steps
  const recommendation = useMemo(() => {
    const goalMode =
      recObjective === 'cut'
        ? 'cutting'
        : recObjective === 'gain'
        ? 'bulking'
        : 'maintaining';
    const calc = calculateDailyTargets({
      ...preferences,
      goalMode,
    });

    return {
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
      targetWeightKg: calc.suggestedTargetWeightKg,
    };
  }, [preferences, recObjective]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const applyRecommendationToActive = () => {
    const activeSet = goalSets.find((g) => g.id === activeGoalSetId) ?? goalSets[0];
    if (!activeSet) return;
    const { id, ...rest } = activeSet;
    updateGoalSet(id, {
      ...rest,
      calories: recommendation.calories,
      protein: recommendation.protein,
      carbs: recommendation.carbs,
      fat: recommendation.fat,
      fiber: recommendation.fiber,
      saturatedFat: recommendation.saturatedFat,
      unsaturatedFat: recommendation.unsaturatedFat,
      sodium: recommendation.sodium,
      sugar: recommendation.sugar,
      goalMode: recommendation.goalMode,
      targetWeightKg: recommendation.targetWeightKg,
      targetDate: rest.targetDate || addDays(todayKey, 90),
    });
    setRecsOpen(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-20">
      {/* Top Action Bar: < Go Back | (?) Recommendations */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={goBackFromGoals}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-2 -ms-2 rounded-xl text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
          <span>{t.goBack}</span>
        </button>

        <button
          type="button"
          onClick={() => setRecsOpen(true)}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" aria-hidden="true" />
          <span>{t.recommendations}</span>
        </button>
      </div>

      {/* Screen Title & Subtitle */}
      <header className="space-y-1">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          {t.goalSetsTitle}
        </h1>
        <p className="text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
          {t.goalSetsSubtitle}
        </p>
      </header>

      {/* Goal Set Cards */}
      <div className="space-y-4">
        {goalSets.map((goalSet: GoalSet) => {
          const isActive = goalSet.id === activeGoalSetId;
          const isExpanded = Boolean(expandedIds[goalSet.id]);
          const isConfirmingDelete = confirmDeleteId === goalSet.id;

          return (
            <section
              key={goalSet.id}
              className={`rounded-3xl p-5 space-y-4 transition-colors ${
                isActive
                  ? 'border-2 border-[var(--accent-ring)] bg-[#FFFFFF] dark:bg-[#161B22]'
                  : 'border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026]'
              }`}
            >
              {/* Card Header: Goal Name + Active Indicator / Activate Button */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0] dark:border-[#2E3542]">
                <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                  {goalSet.goalName}
                </h2>

                {isActive ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--accent-text)] shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                    <span>{t.activeBadge}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveGoalSet(goalSet.id)}
                    className="inline-flex items-center gap-1 min-h-[32px] px-3 rounded-full border border-[var(--accent-ring)] text-xs font-bold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.setActive}</span>
                  </button>
                )}
              </div>

              {/* 4 Primary Metric Rows matching reference */}
              <div className="space-y-2.5">
                {/* Weight Goal */}
                <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#222831]">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-white shadow-xs">
                      <Scale className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1] truncate">
                      {t.weightGoal}
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums shrink-0">
                    {fmtWeight(goalSet.targetWeightKg)}
                  </span>
                </div>

                {/* Target Date */}
                <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#222831]">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF5722] text-white shadow-xs">
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1] truncate">
                      {t.targetDate}
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums shrink-0">
                    {fmtTargetDate(goalSet.targetDate)}
                  </span>
                </div>

                {/* Daily Calories */}
                <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#222831]">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F97316] text-white shadow-xs">
                      <Flame className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1] truncate">
                      {t.dailyCalories}
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums shrink-0">
                    {fmtEnergy(goalSet.calories)}
                  </span>
                </div>

                {/* Protein */}
                <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#222831]">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-xs">
                      <Dumbbell className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1] truncate">
                      {t.protein}
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums shrink-0">
                    {goalSet.protein}g
                  </span>
                </div>
              </div>

              {/* Expanded Details when "Show More" is toggled */}
              {isExpanded && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#222831]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] text-white shadow-xs">
                        <Wheat className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1]">
                        {t.carbohydrates}
                      </span>
                    </div>
                    <span className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                      {goalSet.carbs}g
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#222831]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAB308] text-white shadow-xs">
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1]">
                        {t.totalFat}
                      </span>
                    </div>
                    <span className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                      {goalSet.fat}g
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#222831]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0EA5E9] text-white shadow-xs">
                        <Droplets className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1]">
                        {t.dailyWater}
                      </span>
                    </div>
                    <span className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                      {goalSet.waterMl.toLocaleString()} {t.ml}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#222831]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B5CF6] text-white shadow-xs">
                        <Moon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1]">
                        {t.sleepBurnGoal}
                      </span>
                    </div>
                    <span className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                      {goalSet.sleepHours} {t.hrs} · {fmtEnergy(goalSet.exerciseCalories)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-center tabular-nums">
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#222831]">
                      <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">{t.sugar}</p>
                      <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{goalSet.sugar}g</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#222831]">
                      <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">{t.fiber}</p>
                      <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{goalSet.fiber}g</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#222831]">
                      <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">{t.sodium}</p>
                      <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{goalSet.sodium}mg</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Centered Show More / Show Less Toggle */}
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => toggleExpand(goalSet.id)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-5 rounded-full bg-[#F1F5F9] dark:bg-[#222831] hover:bg-slate-200 dark:hover:bg-[#2C333F] text-xs font-bold text-[#475569] dark:text-[#CBD5E1] transition-colors cursor-pointer"
                >
                  <span>{isExpanded ? t.showLess : t.showMore}</span>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Card Footer Divider + Edit / Delete Actions */}
              <div className="pt-3.5 border-t border-[#E2E8F0] dark:border-[#2E3542] flex items-center justify-end gap-2.5">
                {isConfirmingDelete ? (
                  <div className="w-full flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      {t.deleteNamedConfirm(goalSet.goalName)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] px-3 rounded-xl text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                      >
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteGoalSet(goalSet.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[36px] px-3.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                      >
                        {t.confirmDelete}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openGoalsModal(goalSet, false)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-[#F1F5F9] dark:bg-[#222831] hover:bg-slate-200 dark:hover:bg-[#2C333F] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.editWord}</span>
                    </button>

                    <button
                      type="button"
                      disabled={goalSets.length <= 1}
                      onClick={() => setConfirmDeleteId(goalSet.id)}
                      title={
                        goalSets.length <= 1
                          ? goalSet.goalName
                          : `${t.deleteWord} ${goalSet.goalName}`
                      }
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-rose-50 dark:bg-[#2C1518] hover:bg-rose-100 dark:hover:bg-[#3A1B1F] text-xs font-bold text-rose-600 dark:text-rose-400 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.deleteWord}</span>
                    </button>
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Floating + Action Button */}
      <button
        type="button"
        onClick={() => openGoalsModal(null, true)}
        aria-label={t.createNewGoalSet}
        title={t.createNewGoalSet}
        className="fixed bottom-[calc(86px+env(safe-area-inset-bottom))] lg:bottom-8 end-5 lg:end-10 z-30 h-14 w-14 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] shadow-xl flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
      >
        <Plus className="w-6 h-6" aria-hidden="true" />
      </button>

      {/* Nutrition Recommendations Modal */}
      {recsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setRecsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="recs-modal-title"
        >
          <div
            className="w-full sm:max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <div>
                <h2 id="recs-modal-title" className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.goalRecommendations}
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  {t.basedOnSummary(preferences.age, preferences.heightCm, preferences.weightKg, activityLabel(preferences.activityLevel))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecsOpen(false)}
                aria-label="Close recommendations"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto ios-scroll p-6 space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'cut', label: t.loseFat },
                    { id: 'maintain', label: t.maintain },
                    { id: 'gain', label: t.buildMuscle },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRecObjective(opt.id)}
                    className={`min-h-[40px] px-2 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                      recObjective === opt.id
                        ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                        : 'border-[#E2E8F0] dark:border-[#2E3542] text-[#475569] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] p-4 grid grid-cols-2 gap-3 tabular-nums">
                <div>
                  <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">{t.suggestedEnergy}</p>
                  <p className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {fmtEnergy(recommendation.calories)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">{t.weightTarget}</p>
                  <p className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {fmtWeight(recommendation.targetWeightKg)}
                  </p>
                </div>
                <div className="col-span-2 grid grid-cols-3 gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#2E3542] text-center">
                  <div>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{t.protein}</p>
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{recommendation.protein}g</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{t.carbs}</p>
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{recommendation.carbs}g</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{t.fat}</p>
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{recommendation.fat}g</p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={applyRecommendationToActive}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold cursor-pointer transition-colors"
              >
                {t.applyToActiveGoalSet}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
