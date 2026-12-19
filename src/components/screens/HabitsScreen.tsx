import { useEffect, useMemo, useState } from 'react';
import { Award, Check, Flame, Minus, Pencil, Plus, Trophy } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HabitCategory } from '../../types/tracker';
import {
  calculateHabitStreaks,
  getRecentDateKeys,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from '../../utils/dateUtils';
import { useT } from '../../i18n/translations';
import { CircularProgress } from '../common/CircularProgress';
import { HABIT_COLOR_TOKENS, HabitIcon } from '../common/HabitIcon';

const CATEGORIES: ('All' | HabitCategory)[] = ['All', 'Health', 'Fitness', 'Mindfulness', 'Learning', 'Nutrition'];

export function HabitsScreen() {
  const {
    state,
    todayKey,
    selectedDate,
    setSelectedDate,
    toggleHabit,
    setHabitValue,
    openHabitModal,
    tabResetCounts,
  } = useApp();
  const { t, habitCatLabel, fmtDisplayDate, fmtShortWeekday } = useT();

  const [categoryFilter, setCategoryFilter] = useState<'All' | HabitCategory>('All');
  const [consistencyView, setConsistencyView] = useState<'weekly' | 'monthly'>('weekly');

  useEffect(() => {
    if (tabResetCounts.habits > 0) {
      setCategoryFilter('All');
      setConsistencyView('weekly');
    }
  }, [tabResetCounts.habits]);

  const recent7Keys = useMemo(() => getRecentDateKeys(7, todayKey), [todayKey]);
  const recent28Keys = useMemo(() => getRecentDateKeys(28, todayKey), [todayKey]);

  const scheduledForDay = useMemo(
    () => state.habits.filter((h) => isHabitScheduledOnDate(h, selectedDate)),
    [state.habits, selectedDate]
  );

  const completedTodayCount = useMemo(
    () => scheduledForDay.filter((h) => isHabitCompletedOnDate(h, state.habitLogs, selectedDate)).length,
    [scheduledForDay, state.habitLogs, selectedDate]
  );

  const completionPct =
    scheduledForDay.length > 0 ? Math.round((completedTodayCount / scheduledForDay.length) * 100) : 0;

  const habitStreaks = useMemo(() => {
    const map = new Map<string, { currentStreak: number; bestStreak: number }>();
    for (const h of state.habits) {
      map.set(h.id, calculateHabitStreaks(h, state.habitLogs, todayKey));
    }
    return map;
  }, [state.habits, state.habitLogs, todayKey]);

  const topCurrentStreak = useMemo(() => {
    let max = 0;
    for (const s of habitStreaks.values()) {
      if (s.currentStreak > max) max = s.currentStreak;
    }
    return max;
  }, [habitStreaks]);

  const allTimeBestStreak = useMemo(() => {
    let max = 0;
    for (const s of habitStreaks.values()) {
      if (s.bestStreak > max) max = s.bestStreak;
    }
    return max;
  }, [habitStreaks]);

  const filteredHabits = useMemo(() => {
    return scheduledForDay.filter((h) => categoryFilter === 'All' || h.category === categoryFilter);
  }, [scheduledForDay, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            {t.dailyHabits}
          </h1>
          <p className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mt-0.5">
            {fmtDisplayDate(selectedDate, todayKey)} · {t.ofCompleted(completedTodayCount, scheduledForDay.length)}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openHabitModal(null)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.newHabit}</span>
          </button>
        </div>
      </header>

      {/* Horizontal 7-Day Date Scroller */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {recent7Keys.map((key) => {
          const { dayLetter, dayNum } = fmtShortWeekday(key);
          const isSelected = key === selectedDate;
          const isToday = key === todayKey;
          const dayScheduled = state.habits.filter((h) => isHabitScheduledOnDate(h, key));
          const dayDone = dayScheduled.filter((h) => isHabitCompletedOnDate(h, state.habitLogs, key)).length;
          const allDone = dayScheduled.length > 0 && dayDone === dayScheduled.length;

          return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDate(key)}
                className={`min-h-[60px] flex flex-col items-center justify-center rounded-2xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent)] border-transparent text-[var(--accent-fg)] shadow-xs'
                    : 'bg-[#FFFFFF] dark:bg-[#1C2026] border-[#E2E8F0] dark:border-[#2E3542] text-[#0F172A] dark:text-[#F8FAFC] hover:border-[var(--accent-ring)]'
                }`}
              >
                <span
                  className={`text-[11px] font-semibold ${
                    isSelected ? 'opacity-90' : 'text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  {isToday ? t.today : dayLetter}
                </span>
                <span className="text-sm font-extrabold tabular-nums mt-0.5">{dayNum}</span>
                <span
                  className={`mt-1 h-1.5 w-4 rounded-full ${
                    allDone
                      ? isSelected
                        ? 'bg-white/90'
                        : 'bg-[#10B981]'
                      : dayDone > 0
                      ? isSelected
                        ? 'bg-white/60'
                        : 'bg-[var(--accent-ring)]'
                      : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Daily Habit Overview Card */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <CircularProgress
                value={completedTodayCount}
                max={Math.max(1, scheduledForDay.length)}
                size={112}
                strokeWidth={11}
                color="var(--accent-ring)"
              >
              <span className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {completionPct}%
              </span>
            </CircularProgress>

            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {completionPct === 100
                  ? t.allHabitsCompleted
                  : t.remainingTodayCount(scheduledForDay.length - completedTodayCount)}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#CBD5E1] mt-1 tabular-nums">
                {t.scheduledCheckedOff(completedTodayCount, scheduledForDay.length)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full sm:w-auto">
            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] min-w-[136px]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                <Flame className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                <span>{t.activeStreak}</span>
              </div>
              <p className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums mt-1">
                {topCurrentStreak}d
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] min-w-[136px]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                <Trophy className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
                <span>{t.bestRecord}</span>
              </div>
              <p className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums mt-1">
                {allTimeBestStreak}d
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] text-[#475569] dark:text-[#CBD5E1] hover:border-[var(--accent-ring)]'
              }`}
            >
              {habitCatLabel(cat)}
            </button>
          );
        })}
      </div>

      {/* Daily Checklist */}
      <section className="space-y-3">
        {filteredHabits.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#475569] dark:text-[#CBD5E1]">
              {t.noHabitsCategory(fmtDisplayDate(selectedDate, todayKey))}
            </p>
            <button
              type="button"
              onClick={() => openHabitModal(null)}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer transition-colors"
            >
              {t.createFirstHabit}
            </button>
          </div>
        ) : (
          filteredHabits.map((habit) => {
            const val = state.habitLogs[selectedDate]?.[habit.id] ?? 0;
            const completed = isHabitCompletedOnDate(habit, state.habitLogs, selectedDate);
            const streaks = habitStreaks.get(habit.id) ?? { currentStreak: 0, bestStreak: 0 };
            const tok = HABIT_COLOR_TOKENS[habit.color];
            const stepSize =
              habit.targetValue >= 1000 ? 1000 : habit.targetValue >= 20 ? 5 : 1;
            const pct = Math.min(100, Math.round((val / Math.max(1, habit.targetValue)) * 100));

            return (
              <div
                key={habit.id}
                className={`rounded-2xl border transition-colors p-4 ${
                  completed
                    ? 'border-[#10B981]/50 dark:border-[#10B981]/40 bg-[#FFFFFF] dark:bg-[#1C2026]'
                    : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleHabit(selectedDate, habit.id)}
                    className="flex items-center gap-3.5 flex-1 text-start min-w-0 cursor-pointer"
                  >
                    <span
                      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        completed ? `${tok.solidBg} ${tok.solidText}` : `${tok.iconBg} ${tok.iconText}`
                      }`}
                    >
                      {completed ? (
                        <Check className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                      ) : (
                        <HabitIcon name={habit.icon} className="w-5 h-5" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-bold truncate ${
                          completed
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-[#0F172A] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {habit.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#475569] dark:text-[#CBD5E1] mt-0.5 tabular-nums">
                        <span>{habitCatLabel(habit.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#C2410C] dark:text-[#FDBA74]">
                          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.dStreakShort(streaks.currentStreak)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Award className="w-3.5 h-3.5 text-[#475569] dark:text-[#94A3B8]" aria-hidden="true" />
                          {t.bestShort(streaks.bestStreak)}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {habit.type === 'quantitative' && (
                      <div className="hidden sm:flex items-center gap-1.5 me-1">
                        <button
                          type="button"
                          onClick={() => setHabitValue(selectedDate, habit.id, Math.max(0, val - stepSize))}
                          aria-label={`Decrease ${habit.name}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="text-xs font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC] min-w-[82px] text-center">
                          {val.toLocaleString()} / {habit.targetValue.toLocaleString()} {habit.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() => setHabitValue(selectedDate, habit.id, val + stepSize)}
                          aria-label={`Increase ${habit.name}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => openHabitModal(habit)}
                      aria-label={`Edit ${habit.name}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Quantitative Progress Bar & Mobile Stepper */}
                {habit.type === 'quantitative' && (
                  <div className="mt-3 pt-3 border-t border-[#E2E8F0] dark:border-[#2E3542] space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                        {t.progressPrefix} {val.toLocaleString()} / {habit.targetValue.toLocaleString()} {habit.unit}
                      </span>
                      <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#252A34] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${tok.progressBar} transition-all duration-300`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex sm:hidden items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setHabitValue(selectedDate, habit.id, Math.max(0, val - stepSize))}
                        className="min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                      >
                        -{stepSize}
                      </button>
                      <button
                        type="button"
                        onClick={() => setHabitValue(selectedDate, habit.id, val + stepSize)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer ${tok.solidBg} ${tok.solidText}`}
                      >
                        +{stepSize} {habit.unit}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Habit Consistency View (Weekly / Monthly) */}
      <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              {t.habitConsistency}
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
              {consistencyView === 'weekly' ? t.weeklyAdherenceDesc : t.monthlyGridDesc}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#252A34]">
            <button
              type="button"
              onClick={() => setConsistencyView('weekly')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                consistencyView === 'weekly'
                  ? 'bg-[#FFFFFF] dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                  : 'text-[#475569] dark:text-[#CBD5E1]'
              }`}
            >
              {t.weeklyWord}
            </button>
            <button
              type="button"
              onClick={() => setConsistencyView('monthly')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                consistencyView === 'monthly'
                  ? 'bg-[#FFFFFF] dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                  : 'text-[#475569] dark:text-[#CBD5E1]'
              }`}
            >
              {t.monthlyWord}
            </button>
          </div>
        </div>

        {consistencyView === 'weekly' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#2E3542]">
                  <th className="py-2 pe-3 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                    {t.habitCol}
                  </th>
                  {recent7Keys.map((k) => {
                    const { dayLetter, dayNum } = fmtShortWeekday(k);
                    return (
                      <th
                        key={k}
                        className="py-2 px-1 text-center text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] tabular-nums"
                      >
                        {dayLetter} {dayNum}
                      </th>
                    );
                  })}
                  <th className="py-2 ps-3 text-end text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                    {t.rateCol}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2E3542]">
                {state.habits.map((habit) => {
                  const tok = HABIT_COLOR_TOKENS[habit.color];
                  const doneCount = recent7Keys.filter((k) =>
                    isHabitCompletedOnDate(habit, state.habitLogs, k)
                  ).length;
                  const rate = Math.round((doneCount / 7) * 100);
                  return (
                    <tr key={habit.id}>
                      <td className="py-3 pe-3 text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] max-w-[180px] truncate">
                        {habit.name}
                      </td>
                      {recent7Keys.map((k) => {
                        const scheduled = isHabitScheduledOnDate(habit, k);
                        const done = isHabitCompletedOnDate(habit, state.habitLogs, k);
                        return (
                          <td key={k} className="py-3 px-1 text-center">
                            <button
                              type="button"
                              disabled={!scheduled}
                              onClick={() => toggleHabit(k, habit.id)}
                              aria-label={`${habit.name} on ${k}: ${done ? t.doneWord : t.tapWord}`}
                              className={`w-7 h-7 mx-auto rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                !scheduled
                                  ? 'opacity-25 bg-slate-200 dark:bg-[#252A34] cursor-default'
                                  : done
                                  ? `${tok.solidBg} ${tok.solidText}`
                                  : 'bg-slate-100 dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542]'
                              }`}
                            >
                              {done && <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-3 ps-3 text-end text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                        {rate}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-4">
            {state.habits.map((habit) => {
              const tok = HABIT_COLOR_TOKENS[habit.color];
              const done28 = recent28Keys.filter((k) =>
                isHabitCompletedOnDate(habit, state.habitLogs, k)
              ).length;
              const pct28 = Math.round((done28 / 28) * 100);

              return (
                <div key={habit.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{habit.name}</span>
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                      {t.days28Count(done28, pct28)}
                    </span>
                  </div>
                  <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
                    {recent28Keys.map((k) => {
                      const done = isHabitCompletedOnDate(habit, state.habitLogs, k);
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => toggleHabit(k, habit.id)}
                          title={`${habit.name} · ${k}`}
                          aria-label={`Toggle ${habit.name} on ${k}`}
                          className={`h-5 rounded-md transition-opacity cursor-pointer ${
                            done
                              ? tok.progressBar
                              : 'bg-slate-200/80 dark:bg-[#252A34]'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
