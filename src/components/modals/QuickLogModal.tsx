import React, { useEffect, useState } from 'react';
import { X, Zap } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MealType } from '../../types/tracker';
import { useModalScrollLock } from '../../utils/useModalScrollLock';
import { useT } from '../../i18n/translations';
import { NumericInput } from '../common/NumericInput';

const QUICK_PRESETS = [
  { name: 'Black Coffee & Oat Splash', calories: 35, protein: 1, carbs: 4, fat: 1.5, mealType: 'breakfast' as MealType },
  { name: 'Protein Shake (1 Scoop)', calories: 130, protein: 26, carbs: 3, fat: 1.5, mealType: 'snacks' as MealType },
  { name: 'Handful of Mixed Nuts', calories: 170, protein: 5, carbs: 6, fat: 15, mealType: 'snacks' as MealType },
  { name: 'Banana (1 medium)', calories: 105, protein: 1.3, carbs: 27, fat: 0.4, mealType: 'snacks' as MealType },
];

export function QuickLogModal() {
  const { modals, closeQuickLogModal, addMeal, selectedDate } = useApp();
  const { t, mealLabel } = useT();
  const [label, setLabel] = useState('Quick Calorie Entry');
  const [calories, setCalories] = useState(250);
  const [protein, setProtein] = useState(15);
  const [carbs, setCarbs] = useState(25);
  const [fat, setFat] = useState(8);
  const [mealType, setMealType] = useState<MealType>('snacks');

  useEffect(() => {
    if (modals.quickLogOpen) {
      setLabel('Quick Calorie Entry');
      setCalories(250);
      setProtein(15);
      setCarbs(25);
      setFat(8);
      setMealType('snacks');
    }
  }, [modals.quickLogOpen]);

  useModalScrollLock(modals.quickLogOpen);

  if (!modals.quickLogOpen) return null;

  const nowTime = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addMeal({
      date: selectedDate,
      mealType,
      name: label.trim() || 'Quick Entry',
      servingLabel: 'Quick log',
      servings: 1,
      loggedAt: nowTime(),
      nutrients: {
        calories: Math.max(0, calories),
        protein: Math.max(0, protein),
        carbs: Math.max(0, carbs),
        fat: Math.max(0, fat),
        sugar: 0,
        sodium: 0,
        fiber: 0,
        saturatedFat: 0,
        unsaturatedFat: 0,
      },
    });
    closeQuickLogModal();
  };

  const inputClass =
    'w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] text-base font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 sm:p-4 pt-[env(safe-area-inset-top)] ios-modal-backdrop"
      onClick={closeQuickLogModal}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-log-title"
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="quick-log-title" className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              {t.quickLog}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeQuickLogModal}
            aria-label="Close quick log modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 p-6 space-y-5 overflow-y-auto ios-scroll">
          <div>
            <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-2">
              {t.oneTapPresets}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    addMeal({
                      date: selectedDate,
                      mealType: p.mealType,
                      name: p.name,
                      servingLabel: '1 serving',
                      servings: 1,
                      loggedAt: nowTime(),
                      nutrients: {
                        calories: p.calories,
                        protein: p.protein,
                        carbs: p.carbs,
                        fat: p.fat,
                        sugar: 0,
                        sodium: 0,
                        fiber: 0,
                        saturatedFat: 0,
                        unsaturatedFat: 0,
                      },
                    });
                    closeQuickLogModal();
                  }}
                  className="text-start p-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] hover:border-[var(--accent-ring)] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">{p.name}</p>
                  <p className="text-[11px] text-[#475569] dark:text-[#CBD5E1] tabular-nums mt-0.5">
                    {p.calories} {t.kcal} · {p.protein}g {t.protein}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 pt-3 border-t border-[#E2E8F0] dark:border-[#2E3542]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ql-label" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  {t.labelWord}
                </label>
                <input
                  id="ql-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="ql-slot" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  {t.mealSlotLabel}
                </label>
                <select
                  id="ql-slot"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className={inputClass}
                >
                  {(['breakfast', 'lunch', 'dinner', 'snacks'] as MealType[]).map((s) => (
                    <option key={s} value={s}>
                      {mealLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              <div>
                <label htmlFor="ql-cal" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.calories}</label>
                <NumericInput id="ql-cal" allowDecimal min={0} emptyWhenZero value={calories} onValueChange={setCalories} className={inputClass} />
              </div>
              <div>
                <label htmlFor="ql-p" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.proteinG}</label>
                <NumericInput id="ql-p" allowDecimal min={0} emptyWhenZero value={protein} onValueChange={setProtein} className={inputClass} />
              </div>
              <div>
                <label htmlFor="ql-c" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.carbsG}</label>
                <NumericInput id="ql-c" allowDecimal min={0} emptyWhenZero value={carbs} onValueChange={setCarbs} className={inputClass} />
              </div>
              <div>
                <label htmlFor="ql-f" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">{t.fatG}</label>
                <NumericInput id="ql-f" allowDecimal min={0} emptyWhenZero value={fat} onValueChange={setFat} className={inputClass} />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-bold cursor-pointer transition-colors"
            >
              {t.addQuickEntry}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
