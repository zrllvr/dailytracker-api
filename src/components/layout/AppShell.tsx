import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckSquare,
  ChefHat,
  Flame,
  LayoutGrid,
  NotebookPen,
  Plus,
  Target,
  TrendingUp,
  UserCircle2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { NavTab } from '../../types/tracker';
import {
  calculateLoggingStreak,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from '../../utils/dateUtils';
import { sumMealNutrients } from '../../utils/nutritionUtils';
import { useModalScrollLock } from '../../utils/useModalScrollLock';
import { initIOSViewportController } from '../../utils/iosViewport';
import { CarrotLogo } from '../common/CarrotLogo';

interface ReminderItem {
  id: string;
  kind: 'streak' | 'water' | 'habits' | 'meals';
  urgent?: boolean;
  title: string;
  detail: string;
  onSelect: () => void;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeTab,
    setActiveTab,
    tabResetCounts,
    state,
    selectedDate,
    todayKey,
    openGoalsScreen,
    openLogMealModal,
    user,
    profile,
    preferences,
  } = useApp();
  const { t } = useT();

  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string; fill?: string; strokeWidth?: number }>;
  }[] = useMemo(
    () => [
      { id: 'overview', label: t.navOverview, icon: LayoutGrid },
      { id: 'logs', label: t.navLogs, icon: NotebookPen },
      { id: 'progress', label: t.navProgress, icon: TrendingUp },
      { id: 'recipes', label: t.navRecipes, icon: ChefHat },
      { id: 'habits', label: t.navHabits, icon: CheckSquare },
      { id: 'profile', label: t.navProfile, icon: UserCircle2 },
    ],
    [t]
  );

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [streakToast, setStreakToast] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useModalScrollLock(alertsOpen, { isDialog: false });

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeTab, tabResetCounts[activeTab]]);

  useEffect(() => {
    return initIOSViewportController();
  }, []);

  const displayName =
    preferences.displayName || profile?.displayName || user?.displayName || t.navProfile;
  const avatarUrl =
    preferences.customPhotoURL || profile?.photoURL || user?.photoURL || '';
  const initials = (displayName || 'D').slice(0, 1).toUpperCase();

  const loggingStreak = useMemo(
    () =>
      calculateLoggingStreak(
        state.meals.map((m) => m.date),
        todayKey
      ),
    [state.meals, todayKey]
  );

  const todayMeals = useMemo(
    () => state.meals.filter((m) => m.date === todayKey),
    [state.meals, todayKey]
  );
  const loggedToday = todayMeals.length > 0;

  // Mirror main Calories progress ring (for selectedDate) on header logo & streak ignition
  const activeDayMeals = useMemo(
    () => state.meals.filter((m) => m.date === selectedDate),
    [state.meals, selectedDate]
  );
  const activeDayWorkouts = useMemo(
    () => state.workouts.filter((w) => w.date === selectedDate),
    [state.workouts, selectedDate]
  );
  const activeDayTotals = useMemo(
    () => sumMealNutrients(activeDayMeals),
    [activeDayMeals]
  );
  const includeStepsActivity = preferences.includeStepsActivity ?? true;
  const activeDaySteps = state.habitLogs[selectedDate]?.['hab-steps'] ?? 0;
  const activeStepsCalories =
    includeStepsActivity && activeDaySteps > 0 ? Math.round(activeDaySteps * 0.04) : 0;
  const activeWorkoutCalories = useMemo(
    () => activeDayWorkouts.reduce((acc, w) => acc + w.caloriesBurned, 0),
    [activeDayWorkouts]
  );
  const activeExerciseBonus = activeWorkoutCalories + activeStepsCalories;
  const effectiveCalorieTarget =
    state.goals.calories + (state.goals.addExerciseBonusToBudget ? activeExerciseBonus : 0);
  const calorieProgress =
    effectiveCalorieTarget > 0
      ? Math.max(0, activeDayTotals.calories / effectiveCalorieTarget)
      : 0;
  const calorieGoalReached =
    effectiveCalorieTarget > 0 && activeDayTotals.calories >= effectiveCalorieTarget;

  const reminders = useMemo<ReminderItem[]>(() => {
    const totals = sumMealNutrients(todayMeals);
    const todayWater = state.dailyMetrics[todayKey]?.waterMl ?? 0;
    const scheduledHabits = state.habits.filter((h) => isHabitScheduledOnDate(h, todayKey));
    const remainingHabits = scheduledHabits.filter(
      (h) => !isHabitCompletedOnDate(h, state.habitLogs, todayKey)
    ).length;

    const items: ReminderItem[] = [];

    if (!loggedToday) {
      items.push({
        id: 'rem-streak',
        kind: 'streak',
        urgent: true,
        title: loggingStreak > 0 ? t.streakKeepAlive(loggingStreak) : t.streakStartToday,
        detail: loggingStreak > 0 ? t.streakLogBeforeMidnight : t.streakLogFirstMeal,
        onSelect: () => openLogMealModal(),
      });
    } else {
      const leftText = `${Math.max(0, state.goals.calories - totals.calories).toLocaleString()} ${t.kcal}`;
      items.push({
        id: 'rem-streak-safe',
        kind: 'streak',
        urgent: false,
        title: t.streakSafeTitle(loggingStreak),
        detail: t.streakSafeDetail(todayMeals.length, leftText),
        onSelect: () => setActiveTab('progress'),
      });
    }

    if (todayWater < state.goals.waterMl) {
      items.push({
        id: 'rem-water',
        kind: 'water',
        title: t.hydrationReminder,
        detail: t.hydrationLeft((state.goals.waterMl - todayWater).toLocaleString()),
        onSelect: () => setActiveTab('overview'),
      });
    }

    if (remainingHabits > 0) {
      items.push({
        id: 'rem-habits',
        kind: 'habits',
        title: t.habitsRemainingTitle(remainingHabits),
        detail: t.habitsRemainingDetail,
        onSelect: () => setActiveTab('habits'),
      });
    }

    return items;
  }, [
    todayMeals,
    loggedToday,
    loggingStreak,
    state.goals,
    state.dailyMetrics,
    state.habits,
    state.habitLogs,
    todayKey,
    openLogMealModal,
    setActiveTab,
    t,
  ]);

  const urgentCount = reminders.filter((r) => r.urgent).length;
  const badgeCount = urgentCount > 0 ? urgentCount : reminders.length;

  const triggerStreakReminder = async () => {
    const title = t.notificationsTitle;
    const body = loggedToday
      ? t.streakSafeTitle(loggingStreak)
      : loggingStreak > 0
      ? t.streakKeepAlive(loggingStreak)
      : t.streakStartToday;

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        if (Notification.permission === 'granted') {
          new Notification(title, { body });
        } else if (Notification.permission === 'default') {
          const perm = await Notification.requestPermission();
          if (perm === 'granted') {
            new Notification(title, { body });
          }
        }
      } catch {
        // Browser iframe may restrict native Notification constructor
      }
    }

    setAlertsOpen(false);
    setStreakToast(body);
    window.setTimeout(() => setStreakToast(null), 4000);
  };

  return (
    <>
      <div className="fixed inset-0 min-h-[100dvh] w-full overflow-hidden overscroll-y-none flex bg-[#F8FAFC] dark:bg-[#111317] text-[#0F172A] dark:text-[#F8FAFC] ios-app-shell">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:start-0 border-e border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] z-30">
        <div className="px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-5 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-2.5 text-start cursor-pointer group"
          >
            <CarrotLogo size={40} className="group-hover:scale-105 transition-transform" />
            <div className="min-w-0">
              <span className="block text-lg font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap leading-none">
                {t.appName}
              </span>
              <span className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] mt-1">
                {t.brandTagline}
              </span>
            </div>
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto app-scroll-container px-3 py-5 space-y-1.5" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#252A34] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#E2E8F0] dark:border-[#2E3542] space-y-3 shrink-0">
          <button
            type="button"
            onClick={() => openLogMealModal()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.logMeal}</span>
          </button>

          <button
            type="button"
            onClick={openGoalsScreen}
            className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34]/60 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Target className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
              <span className="truncate">{state.goals.goalName}</span>
            </span>
            <span className="text-[#475569] dark:text-[#CBD5E1] tabular-nums shrink-0">
              {state.goals.calories} {t.kcal}
            </span>
          </button>
        </div>
      </aside>

      {/* Dedicated Main Scroll Container */}
      <div
        id="app-scroll-container"
        ref={scrollContainerRef}
        className="flex-1 lg:ps-64 flex flex-col min-w-0 min-h-0 h-full overflow-y-auto overflow-x-hidden app-scroll-container"
      >
        {/* Top Utility Bar: Shown only on Overview */}
        {activeTab === 'overview' && (
          <div className="relative w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-[max(1rem,calc(env(safe-area-inset-top)+0.5rem))] pb-2 flex items-center justify-between gap-2 shrink-0">
            {/* Start Cluster: Avatar + Profile pill, Notification Bell, Streak Flame */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                aria-label={t.navProfile}
                className="group inline-flex items-center min-h-[40px] pe-3 ps-0.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542] hover:border-[var(--accent-ring)] transition-colors cursor-pointer shrink-0"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-full object-cover border-2 border-[#FFFFFF] dark:border-[#111317] shrink-0"
                  />
                ) : (
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] border-2 border-[#FFFFFF] dark:border-[#111317] text-xs font-extrabold shrink-0">
                    {user ? initials : <UserCircle2 className="w-5 h-5" aria-hidden="true" />}
                  </span>
                )}
                <span className="ms-2 text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] max-w-[88px] sm:max-w-[140px] truncate whitespace-nowrap">
                  {preferences.displayName || user ? displayName : t.navProfile}
                </span>
              </button>

              {/* Notification Bell with Streak Reminder Badge */}
              <div className="sm:relative">
                <button
                  type="button"
                  onClick={() => setAlertsOpen((o) => !o)}
                  aria-expanded={alertsOpen}
                  aria-label={`${t.notificationsCard} (${badgeCount})`}
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:border-[var(--accent-ring)] transition-colors cursor-pointer shrink-0"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {badgeCount > 0 && (
                    <span
                      className={`absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-xs ${
                        urgentCount > 0
                          ? 'bg-[#F97316] text-white'
                          : 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>

                {alertsOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40 touch-none overscroll-none"
                      onClick={() => setAlertsOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      data-scroll-lock-allow="true"
                      className="absolute inset-x-3 sm:inset-x-auto sm:start-0 top-full -mt-0.5 sm:mt-2 w-auto max-w-[calc(100vw-24px)] sm:w-80 max-h-[75dvh] overflow-y-auto overflow-x-hidden ios-scroll rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] shadow-2xl p-3.5 space-y-2.5 z-50"
                    >
                      <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-[#E2E8F0] dark:border-[#2E3542]">
                        <span className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate min-w-0">
                          {t.notificationsTitle}
                        </span>
                        <span className="text-[11px] font-bold text-[#F97316] tabular-nums shrink-0 whitespace-nowrap">
                          {loggingStreak}{t.dStreak}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {reminders.map((rem) => (
                          <button
                            key={rem.id}
                            type="button"
                            onClick={() => {
                              setAlertsOpen(false);
                              rem.onSelect();
                            }}
                            className={`w-full text-start p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                              rem.kind === 'streak' && rem.urgent
                                ? 'bg-[#FFF7ED] dark:bg-[#2A170D] border-[#FDBA74] dark:border-[#9A3412]'
                                : 'bg-[#F8FAFC] dark:bg-[#252A34]/70 border-transparent hover:border-[#E2E8F0] dark:hover:border-[#334155]'
                            }`}
                          >
                            <span
                              className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                rem.kind === 'streak'
                                  ? 'bg-[#F97316] text-white'
                                  : 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                              }`}
                            >
                              {rem.kind === 'streak' ? (
                                <Flame className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0 flex-1 break-words">
                              <p
                                className={`text-xs font-extrabold ${
                                  rem.kind === 'streak' && rem.urgent
                                    ? 'text-[#9A3412] dark:text-[#FFEDD5]'
                                    : 'text-[#0F172A] dark:text-[#F8FAFC]'
                                }`}
                              >
                                {rem.title}
                              </p>
                              <p
                                className={`text-[11px] mt-0.5 leading-snug ${
                                  rem.kind === 'streak' && rem.urgent
                                    ? 'text-[#C2410C] dark:text-[#FED7AA]'
                                    : 'text-[#475569] dark:text-[#CBD5E1]'
                                }`}
                              >
                                {rem.detail}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => void triggerStreakReminder()}
                        className="w-full min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.sendStreakReminder}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Streak Flame Pill */}
              <button
                type="button"
                onClick={() => setActiveTab('progress')}
                aria-label={`${loggingStreak} ${t.daysWord}`}
                data-streak-ignited={calorieGoalReached ? 'true' : 'false'}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full border text-xs font-extrabold transition-all duration-300 cursor-pointer shrink-0 tabular-nums ${
                  calorieGoalReached
                    ? 'bg-gradient-to-r from-[#FFF7ED] to-[#FFEDD5] dark:from-[#2A170D] dark:to-[#3A1B0E] border-[#F97316] text-[#C2410C] dark:text-[#FDBA74] shadow-[0_0_12px_rgba(249,115,22,0.42)]'
                    : 'bg-[#FFFFFF] dark:bg-[#1C2026] border-[#E2E8F0] dark:border-[#2E3542] hover:border-[#F97316] text-[#0F172A] dark:text-[#F8FAFC]'
                }`}
              >
                <Flame
                  className={`w-4 h-4 transition-all duration-300 ${
                    calorieGoalReached
                      ? 'text-[#F97316] fill-[#F97316] drop-shadow-[0_0_6px_rgba(249,115,22,0.85)] animate-pulse'
                      : loggingStreak > 0
                      ? 'text-[#F97316]/75 fill-[#F97316]/20'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                  aria-hidden="true"
                />
                <span>{loggingStreak}</span>
              </button>
            </div>

            {/* End Corner: Detailed Brand Emblem with Live Calorie Ring & Completion Checkmark */}
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              title={t.appName}
              aria-label={t.appName}
              className="inline-flex shrink-0 items-center justify-center rounded-xl hover:scale-105 transition-transform cursor-pointer"
            >
              <CarrotLogo size={42} progress={calorieProgress} />
            </button>
          </div>
        )}

        {/* Optional In-App Streak Reminder Toast */}
        {activeTab === 'overview' && streakToast && (
          <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-2">
            <div
              role="status"
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FFF7ED] dark:bg-[#2A170D] border border-[#FDBA74] dark:border-[#9A3412] text-[#9A3412] dark:text-[#FFEDD5] text-xs font-bold"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Flame className="w-4 h-4 text-[#F97316] shrink-0" aria-hidden="true" />
                <span className="truncate">{streakToast}</span>
              </div>
              {!loggedToday && (
                <button
                  type="button"
                  onClick={() => {
                    setStreakToast(null);
                    openLogMealModal();
                  }}
                  className="px-3 py-1 rounded-lg bg-[#F97316] text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
                >
                  {t.logMeal}
                </button>
              )}
            </div>
          </div>
        )}

        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 ${
            activeTab === 'overview'
              ? 'pt-2'
              : 'pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.75rem))] sm:pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))]'
          }`}
        >
          {children}
        </main>
        </div>
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-2.5 right-2.5 z-40 touch-none overscroll-none rounded-t-[20px] bg-[#FFFFFF] dark:bg-[#191D24] border-t border-x border-b-0 border-[#E2E8F0] dark:border-[#2A303B] shadow-none backdrop-blur-none [-webkit-backdrop-filter:none] grid grid-cols-5 items-center px-2 mobile-bottom-nav after:content-[''] after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-16 after:bg-[#FFFFFF] dark:after:bg-[#191D24]"
      >
        {navItems.filter((item) => item.id !== 'profile').map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-0 rounded-2xl transition-colors cursor-pointer mobile-bottom-nav-btn ${
                isActive
                  ? 'text-[var(--accent-text)]'
                  : 'text-[#64748B] dark:text-[#8E98A8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <Icon
                className="w-[21px] h-[21px]"
                fill={isActive && item.id === 'overview' ? 'currentColor' : 'none'}
                strokeWidth={isActive ? 2.2 : 1.9}
                aria-hidden="true"
              />
              <span className="text-[11px] font-semibold tracking-tight mt-0.5 whitespace-nowrap leading-[12px]">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
