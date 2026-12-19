import React, { useEffect, useState } from 'react';
import { Flame, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkoutCategory } from '../../types/tracker';
import { useModalScrollLock } from '../../utils/useModalScrollLock';
import { useT } from '../../i18n/translations';
import { NumericInput } from '../common/NumericInput';

const WORKOUT_PRESETS: { name: string; category: WorkoutCategory; durationMinutes: number; caloriesBurned: number }[] = [
  { name: '30m Brisk Walk', category: 'Cardio', durationMinutes: 30, caloriesBurned: 165 },
  { name: '45m Strength Training', category: 'Strength', durationMinutes: 45, caloriesBurned: 270 },
  { name: '25m HIIT Circuit', category: 'HIIT', durationMinutes: 25, caloriesBurned: 310 },
  { name: '30m Yoga & Mobility', category: 'Mobility', durationMinutes: 30, caloriesBurned: 110 },
];

export function LogWorkoutModal() {
  const { modals, closeLogWorkoutModal, addWorkout, selectedDate } = useApp();
  const { t, workoutCatLabel } = useT();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<WorkoutCategory>('Cardio');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [caloriesBurned, setCaloriesBurned] = useState(240);

  useEffect(() => {
    if (modals.logWorkoutOpen) {
      setName('');
      setCategory('Cardio');
      setDurationMinutes(30);
      setCaloriesBurned(240);
    }
  }, [modals.logWorkoutOpen]);

  useModalScrollLock(modals.logWorkoutOpen);

  if (!modals.logWorkoutOpen) return null;

  const nowTime = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addWorkout({
      date: selectedDate,
      name: name.trim() || `${category} Session`,
      category,
      durationMinutes: Math.max(1, durationMinutes),
      caloriesBurned: Math.max(0, caloriesBurned),
      loggedAt: nowTime(),
    });
    closeLogWorkoutModal();
  };

  const inputClass =
    'w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] text-base font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 sm:p-4 pt-[env(safe-area-inset-top)] ios-modal-backdrop"
      onClick={closeLogWorkoutModal}
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-workout-title"
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
            <h2 id="log-workout-title" className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              {t.logExerciseModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeLogWorkoutModal}
            aria-label="Close workout modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 p-6 space-y-5 overflow-y-auto ios-scroll">
          <div>
            <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-2">
              {t.quickWorkouts}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {WORKOUT_PRESETS.map((w) => (
                <button
                  key={w.name}
                  type="button"
                  onClick={() => {
                    addWorkout({
                      date: selectedDate,
                      name: w.name,
                      category: w.category,
                      durationMinutes: w.durationMinutes,
                      caloriesBurned: w.caloriesBurned,
                      loggedAt: nowTime(),
                    });
                    closeLogWorkoutModal();
                  }}
                  className="text-start p-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] hover:border-[var(--accent-ring)] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">{w.name}</p>
                  <p className="text-[11px] text-[var(--accent-text)] font-semibold tabular-nums mt-0.5">
                    {t.kcalBonus(w.caloriesBurned)}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 pt-3 border-t border-[#E2E8F0] dark:border-[#2E3542]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="wo-name" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  {t.activityName}
                </label>
                <input
                  id="wo-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Evening 5K Run"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="wo-cat" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  {t.category}
                </label>
                <select
                  id="wo-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WorkoutCategory)}
                  className={inputClass}
                >
                  {(['Cardio', 'Strength', 'HIIT', 'Mobility', 'Sports'] as WorkoutCategory[]).map((c) => (
                    <option key={c} value={c}>
                      {workoutCatLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="wo-dur" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  {t.durationMin}
                </label>
                <NumericInput
                  id="wo-dur"
                  min={1}
                  emptyWhenZero
                  fallbackOnBlur={1}
                  value={durationMinutes}
                  onValueChange={setDurationMinutes}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="wo-burn" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  {t.activeBurnKcal}
                </label>
                <NumericInput
                  id="wo-burn"
                  min={0}
                  emptyWhenZero
                  value={caloriesBurned}
                  onValueChange={setCaloriesBurned}
                  className={inputClass}
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold cursor-pointer transition-colors"
            >
              {t.addActivityBonus}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
