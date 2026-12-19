import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HabitCategory, HabitColor, HabitIconName } from '../../types/tracker';
import { useModalScrollLock } from '../../utils/useModalScrollLock';
import { HABIT_COLOR_TOKENS, HabitIcon } from '../common/HabitIcon';
import { useT } from '../../i18n/translations';
import { NumericInput } from '../common/NumericInput';

const ICONS: HabitIconName[] = [
  'droplets',
  'footprints',
  'book',
  'brain',
  'dumbbell',
  'apple',
  'moon',
  'sun',
  'heart',
  'coffee',
  'flame',
  'check',
];

const COLORS: HabitColor[] = ['rose', 'emerald', 'orange', 'sky', 'violet', 'amber'];

const CATEGORIES: HabitCategory[] = ['Health', 'Fitness', 'Mindfulness', 'Learning', 'Nutrition'];

const WEEKDAYS = [
  { idx: 0, label: 'S' },
  { idx: 1, label: 'M' },
  { idx: 2, label: 'T' },
  { idx: 3, label: 'W' },
  { idx: 4, label: 'T' },
  { idx: 5, label: 'F' },
  { idx: 6, label: 'S' },
];

export function HabitFormModal() {
  const { modals, closeHabitModal, addHabit, updateHabit, deleteHabit } = useApp();
  const { t, habitCatLabel, habitColorLabel } = useT();
  const editing = modals.editingHabit;

  const [name, setName] = useState('');
  const [icon, setIcon] = useState<HabitIconName>('check');
  const [color, setColor] = useState<HabitColor>('rose');
  const [category, setCategory] = useState<HabitCategory>('Health');
  const [schedule, setSchedule] = useState<'daily' | 'custom'>('daily');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [type, setType] = useState<'boolean' | 'quantitative'>('boolean');
  const [targetValue, setTargetValue] = useState(1);
  const [unit, setUnit] = useState('times');

  useEffect(() => {
    if (modals.habitModalOpen) {
      if (editing) {
        setName(editing.name);
        setIcon(editing.icon);
        setColor(editing.color);
        setCategory(editing.category);
        setSchedule(editing.schedule);
        setDaysOfWeek(editing.daysOfWeek);
        setType(editing.type);
        setTargetValue(editing.targetValue);
        setUnit(editing.unit);
      } else {
        setName('');
        setIcon('check');
        setColor('rose');
        setCategory('Health');
        setSchedule('daily');
        setDaysOfWeek([0, 1, 2, 3, 4, 5, 6]);
        setType('boolean');
        setTargetValue(10);
        setUnit('min');
      }
    }
  }, [modals.habitModalOpen, editing]);

  useModalScrollLock(modals.habitModalOpen);

  if (!modals.habitModalOpen) return null;

  const toggleDay = (idx: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(idx) ? (prev.length > 1 ? prev.filter((d) => d !== idx) : prev) : [...prev, idx]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      icon,
      color,
      category,
      schedule,
      daysOfWeek: schedule === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : daysOfWeek,
      type,
      targetValue: type === 'boolean' ? 1 : Math.max(1, targetValue),
      unit: type === 'boolean' ? 'done' : unit.trim() || 'units',
    };
    if (editing) {
      updateHabit(editing.id, payload);
    } else {
      addHabit(payload);
    }
    closeHabitModal();
  };

  const inputClass =
    'w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 sm:p-4 pt-[env(safe-area-inset-top)] ios-modal-backdrop"
      onClick={closeHabitModal}
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-modal-title"
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
          <h2 id="habit-modal-title" className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            {editing ? t.editHabit : t.createNewHabit}
          </h2>
          <button
            type="button"
            onClick={closeHabitModal}
            aria-label="Close habit modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto ios-scroll p-6 space-y-5">
          <div>
            <label htmlFor="hab-name" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              {t.habitName}
            </label>
            <input
              id="hab-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Morning Mobility Stretch"
              className={inputClass}
            />
          </div>

          {/* Icon Picker */}
          <div>
            <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-2">{t.iconLabel}</p>
            <div className="grid grid-cols-6 gap-2">
              {ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  aria-label={`Select ${ic} icon`}
                  className={`min-h-[44px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                    icon === ic
                      ? 'border-2 border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                      : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  <HabitIcon name={ic} className="w-5 h-5" />
                </button>
              ))}
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-2">{t.accentColorLabel}</p>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => {
                const tok = HABIT_COLOR_TOKENS[c];
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                      color === c
                        ? 'border-[#0F172A] dark:border-[#F8FAFC] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC]'
                        : 'border-[#E2E8F0] dark:border-[#2E3542] text-[#475569] dark:text-[#CBD5E1]'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: tok.hex }} />
                    <span>{habitColorLabel(c)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category & Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="hab-cat" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                {t.category}
              </label>
              <select
                id="hab-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as HabitCategory)}
                className={inputClass}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {habitCatLabel(cat)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">{t.trackingType}</p>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#252A34]">
                <button
                  type="button"
                  onClick={() => setType('boolean')}
                  className={`min-h-[34px] rounded-lg text-xs font-bold cursor-pointer ${
                    type === 'boolean'
                      ? 'bg-[#FFFFFF] dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                      : 'text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  {t.checkOff}
                </button>
                <button
                  type="button"
                  onClick={() => setType('quantitative')}
                  className={`min-h-[34px] rounded-lg text-xs font-bold cursor-pointer ${
                    type === 'quantitative'
                      ? 'bg-[#FFFFFF] dark:bg-[#1C2026] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                      : 'text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  {t.targetGoalType}
                </button>
              </div>
            </div>
          </div>

          {type === 'quantitative' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="hab-target" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  {t.dailyTargetValue}
                </label>
                <NumericInput
                  id="hab-target"
                  min={1}
                  emptyWhenZero
                  fallbackOnBlur={1}
                  value={targetValue}
                  onValueChange={setTargetValue}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="hab-unit" className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  {t.unitHelp}
                </label>
                <input
                  id="hab-unit"
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {/* Schedule */}
          <div>
            <p className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-2">{t.scheduleLabel}</p>
            <div className="flex items-center gap-2 mb-3">
              <button
                type="button"
                onClick={() => setSchedule('daily')}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                  schedule === 'daily'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-slate-100 dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1]'
                }`}
              >
                {t.everyDay}
              </button>
              <button
                type="button"
                onClick={() => setSchedule('custom')}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                  schedule === 'custom'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-slate-100 dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1]'
                }`}
              >
                {t.specificDays}
              </button>
            </div>
            {schedule === 'custom' && (
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((d) => {
                  const selected = daysOfWeek.includes(d.idx);
                  return (
                    <button
                      key={d.idx}
                      type="button"
                      onClick={() => toggleDay(d.idx)}
                      className={`min-h-[40px] rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'bg-slate-100 dark:bg-[#252A34] text-[#475569] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {t.weekdayLetters[d.idx]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#2E3542] flex items-center justify-between gap-3">
            {editing ? (
              <button
                type="button"
                onClick={() => {
                  deleteHabit(editing.id);
                  closeHabitModal();
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>{t.deleteWord}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={closeHabitModal}
                className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold cursor-pointer transition-colors"
              >
                {editing ? t.saveChanges : t.createHabit}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
