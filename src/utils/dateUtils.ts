import { Habit, HabitLogMap } from '../types/tracker';

export function toDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(dateKey: string, offset: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + offset);
  return toDateKey(d);
}

export function getRecentDateKeys(days: number, anchorDateKey: string = toDateKey()): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    keys.push(addDays(anchorDateKey, -i));
  }
  return keys;
}

export function formatDisplayDate(dateKey: string, todayKey: string = toDateKey()): string {
  if (dateKey === todayKey) return 'Today';
  if (dateKey === addDays(todayKey, -1)) return 'Yesterday';
  if (dateKey === addDays(todayKey, 1)) return 'Tomorrow';
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatShortWeekday(dateKey: string): { dayLetter: string; dayNum: string; fullShort: string } {
  const d = parseDateKey(dateKey);
  const weekday = d.toLocaleDateString(undefined, { weekday: 'short' });
  return {
    dayLetter: weekday.slice(0, 1),
    dayNum: String(d.getDate()),
    fullShort: weekday,
  };
}

export function isHabitScheduledOnDate(habit: Habit, dateKey: string): boolean {
  if (habit.schedule === 'daily') return true;
  const day = parseDateKey(dateKey).getDay();
  return habit.daysOfWeek.includes(day);
}

export function isHabitCompletedOnDate(habit: Habit, habitLogs: HabitLogMap, dateKey: string): boolean {
  const val = habitLogs[dateKey]?.[habit.id] ?? 0;
  if (habit.type === 'boolean') return val >= 1;
  return val >= habit.targetValue;
}

export function calculateHabitStreaks(
  habit: Habit,
  habitLogs: HabitLogMap,
  todayKey: string = toDateKey()
): { currentStreak: number; bestStreak: number } {
  // Walk backwards up to 180 days for current streak
  let currentStreak = 0;
  const todayCompleted = isHabitCompletedOnDate(habit, habitLogs, todayKey);
  let cursor = todayCompleted ? todayKey : addDays(todayKey, -1);

  for (let i = 0; i < 180; i += 1) {
    if (!isHabitScheduledOnDate(habit, cursor)) {
      cursor = addDays(cursor, -1);
      continue;
    }
    if (isHabitCompletedOnDate(habit, habitLogs, cursor)) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  // Compute best streak across last 180 days
  let bestStreak = currentStreak;
  let running = 0;
  const historyKeys = getRecentDateKeys(180, todayKey);
  for (const key of historyKeys) {
    if (!isHabitScheduledOnDate(habit, key)) continue;
    if (isHabitCompletedOnDate(habit, habitLogs, key)) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  return { currentStreak, bestStreak };
}

export function formatDurationTimer(ms: number): { hours: string; minutes: string; seconds: string } {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.floor(safeMs / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return {
    hours: String(h).padStart(2, '0'),
    minutes: String(m).padStart(2, '0'),
    seconds: String(s).padStart(2, '0'),
  };
}

export function calculateLoggingStreak(mealDatesList: string[], todayKey: string = toDateKey()): number {
  const mealDates = new Set(mealDatesList);
  let streak = 0;
  let cursor = mealDates.has(todayKey) ? todayKey : addDays(todayKey, -1);
  for (let i = 0; i < 180; i += 1) {
    if (mealDates.has(cursor)) {
      streak += 1;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

