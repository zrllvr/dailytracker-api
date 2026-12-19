import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Flame,
  Heart,
  HeartPulse,
  Info,
  List,
  LogIn,
  LogOut,
  Mail,
  Palette,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  User,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { STORAGE_KEYS, useApp } from '../../context/AppContext';
import {
  AccentColor,
  ActivityLevel,
  Gender,
  GoalMode,
} from '../../types/tracker';
import { ACCENT_OPTIONS } from '../../utils/accentColors';
import {
  calculateLoggingStreak,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from '../../utils/dateUtils';
import { sumMealNutrients } from '../../utils/nutritionUtils';
import {
  ACTIVITY_LEVELS,
  DEFAULT_DEFICIT_KCAL,
  DEFAULT_SURPLUS_KCAL,
  calculateDailyTargets,
} from '../../utils/calorieMacroCalculator';
import { useT } from '../../i18n/translations';
import { useModalScrollLock } from '../../utils/useModalScrollLock';
import { AccentPicker } from '../common/AccentPicker';
import { NumericInput, parseDecimalInput } from '../common/NumericInput';
import { ThemeToggle } from '../layout/ThemeToggle';

const HERO_GRADIENTS: Record<AccentColor, string> = {
  emerald: 'from-[#10B981] via-[#059669] to-[#047857]',
  carrot: 'from-[#F97316] via-[#EA580C] to-[#C2410C]',
  rose: 'from-[#F43F5E] via-[#E11D48] to-[#BE123C]',
  sky: 'from-[#0EA5E9] via-[#0284C7] to-[#0369A1]',
  violet: 'from-[#8B5CF6] via-[#7C3AED] to-[#5B21B6]',
  green: 'from-[#34A853] via-[#289344] to-[#1D7333]',
  red: 'from-[#EA4335] via-[#D93025] to-[#B31412]',
  pink: 'from-[#F48FB1] via-[#EC407A] to-[#C2185B]',
  blue: 'from-[#1E88E5] via-[#1565C0] to-[#0D47A1]',
  purple: 'from-[#9C27B0] via-[#7B1FA2] to-[#4A148C]',
  orange: 'from-[#FB8C00] via-[#EF6C00] to-[#E65100]',
  teal: 'from-[#009688] via-[#00796B] to-[#004D40]',
  charcoal: 'from-[#3B3B3B] via-[#262626] to-[#171717]',
};

function formatHeight(cm: number, unit: 'metric' | 'imperial') {
  if (unit === 'metric') return { value: String(Math.round(cm)), unit: 'cm' };
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { value: `${feet}'${inches}"`, unit: 'ft·in' };
}

function formatWeight(kg: number, unit: 'metric' | 'imperial') {
  if (unit === 'metric') return { value: String(Math.round(kg * 10) / 10), unit: 'kg' };
  return { value: String(Math.round(kg * 2.20462)), unit: 'lbs' };
}

export function ProfileScreen() {
  const {
    user,
    authLoading,
    authBusy,
    authError,
    profile,
    cloudSynced,
    signInWithGoogle,
    signOutUser,
    updateUserProfile,
    logWeight,
    state,
    todayKey,
    theme,
    accentColor,
    openGoalsScreen,
    setActiveTab,
    preferences,
    updatePreferences,
    updatePreferencesAndSyncGoals,
    syncNow,
    resetNutritionGoals,
    resetSampleData,
    resetDataKeepRecipes,
    clearSpecificData,
    importBackupData,
  } = useApp();
  const { lang, t, activityLabel, accentLabel } = useT();

  // Edit profile modal/drawer state
  const [editOpen, setEditOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [accentModalOpen, setAccentModalOpen] = useState(false);
  const [notifExpanded, setNotifExpanded] = useState(false);
  const [cleanupExpanded, setCleanupExpanded] = useState(false);
  const [activityExpanded, setActivityExpanded] = useState(false);
  const [confirmGoalReset, setConfirmGoalReset] = useState(false);
  const [confirmKeepRecipesReset, setConfirmKeepRecipesReset] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [aboutModal, setAboutModal] = useState<'highlights' | 'community' | null>(null);

  useModalScrollLock(editOpen || legalOpen || Boolean(aboutModal) || accentModalOpen);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const isImperial = preferences.unitPreference === 'imperial';
  const latestLoggedWeight = state.dailyMetrics[todayKey]?.weightKg ?? preferences.weightKg;

  const [displayName, setDisplayName] = useState(
    preferences.displayName || profile?.displayName || user?.displayName || ''
  );
  const [bio, setBio] = useState(preferences.bio ?? profile?.bio ?? '');
  const [draftPhotoUrl, setDraftPhotoUrl] = useState<string | undefined>(preferences.customPhotoURL);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [genderInput, setGenderInput] = useState<Gender>(preferences.gender ?? 'male');
  const [ageInput, setAgeInput] = useState(String(preferences.age));
  const [heightInput, setHeightInput] = useState(
    isImperial ? String(Math.round(preferences.heightCm / 2.54)) : String(preferences.heightCm)
  );
  const [weightInput, setWeightInput] = useState(
    isImperial
      ? String(Math.round(latestLoggedWeight * 2.20462 * 10) / 10)
      : String(Math.round(latestLoggedWeight * 10) / 10)
  );
  const [activityInput, setActivityInput] = useState<ActivityLevel>(preferences.activityLevel);
  const [stepsInput, setStepsInput] = useState(String(preferences.dailySteps ?? 8000));
  const [goalModeInput, setGoalModeInput] = useState<GoalMode>(
    preferences.goalMode ?? 'maintaining'
  );
  const [adjustmentInput, setAdjustmentInput] = useState(
    String(
      preferences.customAdjustmentKcal ??
        (preferences.goalMode === 'cutting' ? DEFAULT_DEFICIT_KCAL : DEFAULT_SURPLUS_KCAL)
    )
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [syncing, setSyncing] = useState(false);
  const [syncBanner, setSyncBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!editOpen) return;
    setDisplayName(preferences.displayName || profile?.displayName || user?.displayName || '');
    setBio(preferences.bio ?? profile?.bio ?? '');
    setDraftPhotoUrl(preferences.customPhotoURL);
    setPhotoError(null);
    setGenderInput(preferences.gender ?? 'male');
    setAgeInput(String(preferences.age));
    setHeightInput(
      isImperial ? String(Math.round(preferences.heightCm / 2.54)) : String(preferences.heightCm)
    );
    setWeightInput(
      isImperial
        ? String(Math.round(latestLoggedWeight * 2.20462 * 10) / 10)
        : String(Math.round(latestLoggedWeight * 10) / 10)
    );
    setActivityInput(preferences.activityLevel);
    setStepsInput(String(preferences.dailySteps ?? 8000));
    const mode = preferences.goalMode ?? 'maintaining';
    setGoalModeInput(mode);
    setAdjustmentInput(
      String(
        preferences.customAdjustmentKcal ??
          (mode === 'cutting' ? DEFAULT_DEFICIT_KCAL : DEFAULT_SURPLUS_KCAL)
      )
    );
  }, [
    editOpen,
    preferences.displayName,
    preferences.bio,
    preferences.customPhotoURL,
    preferences.gender,
    preferences.age,
    preferences.heightCm,
    preferences.activityLevel,
    preferences.dailySteps,
    preferences.goalMode,
    preferences.customAdjustmentKcal,
    profile?.displayName,
    profile?.bio,
    user?.displayName,
    isImperial,
    latestLoggedWeight,
  ]);

  const profileCalcPreview = useMemo(() => {
    const rawAge = ageInput.trim() === '' ? preferences.age : parseDecimalInput(ageInput);
    const rawHeight = heightInput.trim() === '' ? NaN : parseDecimalInput(heightInput);
    const parsedHeightCm = Number.isFinite(rawHeight) && rawHeight > 0
      ? isImperial
        ? rawHeight * 2.54
        : rawHeight
      : preferences.heightCm;
    const rawWeight = weightInput.trim() === '' ? NaN : parseDecimalInput(weightInput);
    const parsedWeightKg = Number.isFinite(rawWeight) && rawWeight > 0
      ? isImperial
        ? rawWeight / 2.20462
        : rawWeight
      : latestLoggedWeight;
    const parsedSteps =
      stepsInput.trim() === '' ? 0 : Math.max(0, parseDecimalInput(stepsInput) || 0);
    const parsedAdj =
      adjustmentInput.trim() === '' ? undefined : parseDecimalInput(adjustmentInput);

    return calculateDailyTargets({
      gender: genderInput,
      age: Number.isFinite(rawAge) && rawAge > 0 ? rawAge : preferences.age,
      heightCm: parsedHeightCm,
      weightKg: parsedWeightKg,
      activityLevel: activityInput,
      dailySteps: parsedSteps,
      goalMode: goalModeInput,
      customAdjustmentKcal: parsedAdj,
    });
  }, [
    genderInput,
    ageInput,
    heightInput,
    weightInput,
    activityInput,
    stepsInput,
    goalModeInput,
    adjustmentInput,
    isImperial,
    preferences.age,
    preferences.heightCm,
    latestLoggedWeight,
  ]);

  const loggingStreak = useMemo(
    () =>
      calculateLoggingStreak(
        state.meals.map((m) => m.date),
        todayKey
      ),
    [state.meals, todayKey]
  );

  const heightDisplay = formatHeight(preferences.heightCm, preferences.unitPreference);
  const weightDisplay = formatWeight(latestLoggedWeight, preferences.unitPreference);
  const localizedHeightUnit = heightDisplay.unit === 'cm' ? t.cm : heightDisplay.unit;
  const localizedWeightUnit = weightDisplay.unit === 'kg' ? t.kg : t.lbs;

  const activeAccentMeta =
    ACCENT_OPTIONS.find((a) => a.id === accentColor) ?? ACCENT_OPTIONS[0];

  const achievementsPreview = useMemo(() => {
    const todayMeals = state.meals.filter((m) => m.date === todayKey);
    const todayNutrients = sumMealNutrients(todayMeals);
    const todayWater = state.dailyMetrics[todayKey]?.waterMl ?? 0;
    const habitsDone = state.habits.filter((h) =>
      isHabitCompletedOnDate(h, state.habitLogs, todayKey)
    ).length;
    const habitsScheduled = state.habits.filter((h) =>
      isHabitScheduledOnDate(h, todayKey)
    ).length;

    return [
      {
        title: t.streakStarter,
        detail: t.streakStarterDetail(loggingStreak),
        done: loggingStreak >= 3,
      },
      {
        title: t.hydrationHero,
        detail: `${todayWater.toLocaleString()} / ${state.goals.waterMl.toLocaleString()} ${t.ml}`,
        done: todayWater >= state.goals.waterMl,
      },
      {
        title: t.macroAnchor,
        detail: `${todayNutrients.protein}g / ${state.goals.protein}g ${t.protein}`,
        done: todayNutrients.protein >= state.goals.protein,
      },
      {
        title: t.habitFinisher,
        detail: t.habitsTodayDetail(habitsDone, Math.max(1, habitsScheduled)),
        done: habitsScheduled > 0 && habitsDone >= habitsScheduled,
      },
    ];
  }, [state.meals, state.dailyMetrics, state.goals, state.habits, state.habitLogs, todayKey, loggingStreak, t]);

  const avatarUrl =
    preferences.customPhotoURL || profile?.photoURL || user?.photoURL || '';
  const shownName =
    preferences.displayName || profile?.displayName || user?.displayName || t.appName;
  const shownBio = preferences.bio ?? profile?.bio ?? '';
  const shownEmail = profile?.email || user?.email || '';
  const maskedEmail = shownEmail
    ? shownEmail.replace(/(.{2}).*(@.*)/, '$1••••$2')
    : t.guestAccount;

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose an image file (JPG, PNG, or WebP).');
      return;
    }
    setPhotoError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setPhotoError('Unable to process image in this browser.');
          return;
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setDraftPhotoUrl(dataUrl);
      };
      img.onerror = () => setPhotoError('Could not load that image.');
      img.src = String(reader.result || '');
    };
    reader.onerror = () => setPhotoError('Failed to read selected image.');
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const nextAge = Math.max(10, Math.min(120, Math.round(parseDecimalInput(ageInput) || preferences.age)));

      const rawHeight = parseDecimalInput(heightInput);
      const heightInCm = isImperial ? rawHeight * 2.54 : rawHeight;
      const nextHeight = Math.max(
        90,
        Math.min(250, Math.round(Number.isFinite(heightInCm) && heightInCm > 0 ? heightInCm : preferences.heightCm))
      );

      const rawWeight = parseDecimalInput(weightInput);
      const weightInKg = isImperial ? rawWeight / 2.20462 : rawWeight;
      const nextWeight = Math.max(
        25,
        Math.min(
          350,
          Math.round(
            (Number.isFinite(weightInKg) && weightInKg > 0 ? weightInKg : latestLoggedWeight) * 10
          ) / 10
        )
      );

      const rawSteps = stepsInput.trim() === '' ? 0 : parseDecimalInput(stepsInput);
      const nextSteps = Math.max(
        0,
        Math.min(100000, Math.round(Number.isFinite(rawSteps) ? rawSteps : preferences.dailySteps ?? 8000))
      );

      const rawAdj = parseDecimalInput(adjustmentInput);
      const nextCustomAdjustment =
        goalModeInput === 'maintaining'
          ? undefined
          : Number.isFinite(rawAdj) && rawAdj > 0
          ? Math.min(1500, Math.max(50, Math.round(rawAdj)))
          : undefined;

      updatePreferencesAndSyncGoals({
        gender: genderInput,
        age: nextAge,
        heightCm: nextHeight,
        weightKg: nextWeight,
        activityLevel: activityInput,
        dailySteps: nextSteps,
        goalMode: goalModeInput,
        customAdjustmentKcal: nextCustomAdjustment,
        customPhotoURL: draftPhotoUrl,
      });
      logWeight(todayKey, nextWeight);

      await updateUserProfile({ displayName, bio });
      setSyncBanner(t.profileUpdated);
      window.setTimeout(() => setSyncBanner(null), 2500);
      setEditOpen(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSyncData = async () => {
    setSyncing(true);
    setSyncBanner(null);
    try {
      await syncNow();
      setSyncBanner(t.cloudSynced);
      window.setTimeout(() => setSyncBanner(null), 2500);
    } finally {
      setSyncing(false);
    }
  };

  const handleExportJson = () => {
    setBackupError(null);
    let recipeChat: unknown[] = [];
    try {
      const rawChat = localStorage.getItem(STORAGE_KEYS.recipeChat);
      if (rawChat) {
        const parsedChat = JSON.parse(rawChat);
        if (Array.isArray(parsedChat)) recipeChat = parsedChat;
      }
    } catch {
      // ignore
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'ChowHabit',
      version: 1,
      theme,
      accentColor,
      ...state,
      recipeChat,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chowhabit-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSyncBanner(t.backupExported);
    window.setTimeout(() => setSyncBanner(null), 2500);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupError(null);
    try {
      const text = await file.text();
      const result = importBackupData(text);
      if (!result.ok) {
        setBackupError(result.error || t.importInvalidFile);
        return;
      }
      setSyncBanner(t.backupImported);
      window.setTimeout(() => setSyncBanner(null), 3000);
    } catch {
      setBackupError(t.importInvalidFile);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* HERO PROFILE CARD (Matches reference layout, responsive to active Accent Color) */}
      <section
        className={`relative rounded-3xl bg-gradient-to-br ${HERO_GRADIENTS[accentColor]} text-white p-5 sm:p-6 shadow-lg overflow-hidden`}
      >
        {/* Top-End Privacy Mode Toggle */}
        <button
          type="button"
          onClick={() => updatePreferences({ privacyMode: !preferences.privacyMode })}
          aria-label={preferences.privacyMode ? 'Show personal details' : 'Hide personal details'}
          title={preferences.privacyMode ? 'Privacy mode on' : 'Privacy mode off'}
          className="absolute top-4 end-4 h-10 w-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm flex items-center justify-center text-white transition-colors cursor-pointer"
        >
          {preferences.privacyMode ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        {/* Avatar + Name + Streak Flame */}
        <div className="flex items-center gap-4 pe-12">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              aria-label={t.profilePicture}
              className="block rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={shownName}
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 rounded-full object-cover border-2 border-white/80 shadow-md"
                />
              ) : (
                <span className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-white/20 border-2 border-white/70 text-2xl font-extrabold text-white shadow-md">
                  {shownName ? shownName.slice(0, 1).toUpperCase() : <UserCircle2 className="w-10 h-10" />}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              aria-label={t.editProfile}
              className="absolute -bottom-1 -end-1 h-8 w-8 rounded-full bg-[#0F172A] border-2 border-white flex items-center justify-center text-white hover:scale-105 transition-transform cursor-pointer shadow-sm"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="min-w-0 space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white truncate">
              {shownName}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('progress')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-xs text-xs font-extrabold text-white tabular-nums transition-colors cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 text-[#FDBA74] fill-[#F97316]" aria-hidden="true" />
                <span>{loggingStreak}</span>
              </button>
              {shownBio && !preferences.privacyMode && (
                <span className="text-xs font-medium text-white/85 truncate max-w-[220px]">
                  {shownBio}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Frosted 3-Metric Strip: Age | Height | Weight */}
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          aria-label={t.editProfileModalTitle}
          className="mt-5 w-full rounded-2xl bg-white/15 hover:bg-white/20 backdrop-blur-xs border border-white/15 grid grid-cols-3 divide-x rtl:divide-x-reverse divide-white/20 py-3.5 text-center tabular-nums transition-colors cursor-pointer"
        >
          <div className="px-2">
            <p className="text-lg sm:text-xl font-extrabold text-white">
              {preferences.privacyMode ? '••' : preferences.age}
            </p>
            <p className="text-[11px] font-semibold text-white/85 mt-0.5">{t.years}</p>
          </div>
          <div className="px-2">
            <p className="text-lg sm:text-xl font-extrabold text-white">
              {preferences.privacyMode ? '•••' : heightDisplay.value}
            </p>
            <p className="text-[11px] font-semibold text-white/85 mt-0.5">{localizedHeightUnit}</p>
          </div>
          <div className="px-2">
            <p className="text-lg sm:text-xl font-extrabold text-white">
              {preferences.privacyMode ? '••' : weightDisplay.value}
            </p>
            <p className="text-[11px] font-semibold text-white/85 mt-0.5">{localizedWeightUnit}</p>
          </div>
        </button>

        {/* White Action Buttons: Edit Profile | Achievements */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-2xl bg-white text-[#0F172A] hover:bg-slate-50 text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{t.editProfile}</span>
          </button>

          <button
            type="button"
            onClick={() => setAchievementsOpen((v) => !v)}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-2xl bg-white text-[#0F172A] hover:bg-slate-50 text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{t.achievementsTitle}</span>
          </button>
        </div>
      </section>

      {/* Expandable Achievements Showcase Panel */}
      {achievementsOpen && (
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                <Award className="w-5 h-5" aria-hidden="true" />
              </span>
              <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.milestonesBadges}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('progress')}
              className="text-xs font-bold text-[var(--accent-text)] hover:underline cursor-pointer"
            >
              {t.fullProgress} →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {achievementsPreview.map((item) => (
              <div
                key={item.title}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {item.title}
                  </p>
                  <p className="text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1] tabular-nums mt-0.5">
                    {item.detail}
                  </p>
                </div>
                <span
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                    item.done
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'bg-slate-200 dark:bg-[#1C2026] text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {item.done ? <Check className="w-4 h-4" /> : <Trophy className="w-3.5 h-3.5" />}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ACCOUNT CARD */}
      <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)]">
              <User className="w-5 h-5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{t.accountTitle}</h2>
          </div>

          {syncBanner && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-text)]">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{syncBanner}</span>
            </span>
          )}
        </div>

        {authLoading ? (
          <p className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1] py-2">
            {t.checkingSession}
          </p>
        ) : user ? (
          <>
            <div className="flex items-center gap-3 px-4 min-h-[46px] rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542]">
              <Mail className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] shrink-0" aria-hidden="true" />
              <span dir="ltr" className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate flex-1 text-start">
                {preferences.privacyMode ? maskedEmail : shownEmail}
              </span>
              {cloudSynced && (
                <span className="text-[11px] font-bold text-[var(--accent-text)] shrink-0">
                  {t.syncedLabel}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSyncData()}
                className="col-span-2 inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{syncing ? t.syncingLabel : t.syncData}</span>
              </button>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signOutUser()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-3 rounded-2xl border border-rose-300/70 dark:border-rose-900/60 bg-rose-50 dark:bg-[#2C1518] text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-[#3A1B1F] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>{t.logout}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {authError && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-xs font-semibold text-rose-800 dark:text-rose-200"
              >
                {authError}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542]">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.signInGoogle}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                  {t.backupAcrossDevices}
                </p>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{authBusy ? t.signingIn : t.continueGoogle}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* PERSONALIZATION CARD (Accent Color, Night Mode Toggle Preserved, Language, Units, Energy, Progress Shape) */}
      <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-2">
        <div className="flex items-center gap-3 pb-2">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)]">
            <Palette className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            {t.personalization}
          </h2>
        </div>

        <div className="divide-y divide-[#E2E8F0] dark:divide-[#2E3542]">
          {/* Accent Color */}
          <div className="py-3.5">
            <button
              type="button"
              onClick={() => setAccentModalOpen(true)}
              className="w-full flex items-center justify-between gap-3 text-start cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.accentColorTitle}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  {t.accentColorDesc}
                </p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] shrink-0">
                <span
                  className="h-4 w-4 rounded-full shadow-xs border border-black/10 dark:border-white/15"
                  style={{ backgroundColor: activeAccentMeta.ringHex }}
                  aria-hidden="true"
                />
                <span>{accentLabel(activeAccentMeta.id)}</span>
                <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
              </span>
            </button>
          </div>

          {/* Appearance: Keep Night Mode Toggle The Same */}
          <div className="py-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.appearanceTitle}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {t.appearanceDesc}
              </p>
            </div>
            <ThemeToggle />
          </div>

          {/* Language Toggle */}
          <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.languageTitle}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {t.languageDesc}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(
                [
                  { id: 'en', label: t.langEnglish },
                  { id: 'ar', label: t.langArabic },
                ] as const
              ).map((opt) => {
                const active = lang === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePreferences({ language: opt.id })}
                    className={`min-h-[36px] px-3.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                        : 'border-[#E2E8F0] dark:border-[#2E3542] bg-transparent text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unit Preference */}
          <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.unitPreference}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {t.unitPreferenceDesc}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(['metric', 'imperial'] as const).map((unit) => {
                const active = preferences.unitPreference === unit;
                return (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => updatePreferences({ unitPreference: unit })}
                    className={`min-h-[36px] px-3.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                        : 'border-[#E2E8F0] dark:border-[#2E3542] bg-transparent text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {unit === 'metric' ? t.metric : t.imperial}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Energy Units */}
          <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.energyUnits}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{t.energyUnitsDesc}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(
                [
                  { id: 'kcal', label: t.caloriesKcal },
                  { id: 'kj', label: t.kilojoulesKj },
                ] as const
              ).map((opt) => {
                const active = preferences.energyUnit === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePreferences({ energyUnit: opt.id })}
                    className={`min-h-[36px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                        : 'border-[#E2E8F0] dark:border-[#2E3542] bg-transparent text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Progress Shape */}
          <div className="pt-3.5 pb-1 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.progressShape}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {t.progressShapeDesc}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(
                [
                  { id: 'circle', label: t.circleShape },
                  { id: 'heart', label: t.heartShape },
                ] as const
              ).map((shape) => {
                const active = preferences.progressShape === shape.id;
                return (
                  <button
                    key={shape.id}
                    type="button"
                    onClick={() => updatePreferences({ progressShape: shape.id })}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                        : 'border-[#E2E8F0] dark:border-[#2E3542] bg-transparent text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {shape.id === 'heart' && <Heart className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{shape.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* NOTIFICATIONS CARD */}
      <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-2">
        <div className="flex items-center gap-3 pb-1">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
            <Bell className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            {t.notificationsCard}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setNotifExpanded((v) => !v)}
          className="w-full py-2.5 flex items-center justify-between gap-3 text-start cursor-pointer"
        >
          <div>
            <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              {t.notificationSettings}
            </p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {t.notificationSettingsDesc}
            </p>
          </div>
          {notifExpanded ? (
            <ChevronDown className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
          )}
        </button>

        {notifExpanded && (
          <div className="pt-2 space-y-2.5 border-t border-[#E2E8F0] dark:border-[#2E3542]">
            <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.dailyStreakReminders}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                  {t.dailyStreakRemindersDesc}
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.streakNotifications}
                onChange={(e) => updatePreferences({ streakNotifications: e.target.checked })}
                className="h-5 w-5 accent-[var(--accent)] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.hydrationHabitNudges}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                  {t.hydrationHabitNudgesDesc}
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.hydrationNotifications}
                onChange={(e) => updatePreferences({ hydrationNotifications: e.target.checked })}
                className="h-5 w-5 accent-[var(--accent)] rounded cursor-pointer"
              />
            </label>
          </div>
        )}
      </section>

      {/* GOALS & NUTRITION CARD */}
      <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-2">
        <div className="flex items-center gap-3 pb-1">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
            <HeartPulse className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            {t.goalsNutritionCard}
          </h2>
        </div>

        <div className="divide-y divide-[#E2E8F0] dark:divide-[#2E3542]">
          <button
            type="button"
            onClick={openGoalsScreen}
            className="w-full py-3.5 flex items-center justify-between gap-3 text-start cursor-pointer"
          >
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">{t.activeGoalLabel}</p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
                {state.goals.goalName} ·{' '}
                {preferences.energyUnit === 'kj'
                  ? `${Math.round(state.goals.calories * 4.184).toLocaleString()} ${t.kj}${t.perDay}`
                  : `${state.goals.calories.toLocaleString()} ${t.kcal}${t.perDay}`}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
          </button>

          <div className="py-3.5 space-y-2.5">
            <button
              type="button"
              onClick={() => setActivityExpanded((v) => !v)}
              className="w-full flex items-center justify-between gap-3 text-start cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.activityLevelLabel}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  {activityLabel(preferences.activityLevel)}
                </p>
              </div>
              {activityExpanded ? (
                <ChevronDown className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
              )}
            </button>

            {activityExpanded && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {ACTIVITY_LEVELS.map((lvl) => {
                  const active = preferences.activityLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updatePreferencesAndSyncGoals({ activityLevel: lvl })}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold text-start flex items-center justify-between cursor-pointer ${
                        active
                          ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                          : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC]'
                      }`}
                    >
                      <span className="truncate">{activityLabel(lvl)}</span>
                      {active && <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Goal Mode & Daily Steps Quick Sync */}
          <div className="py-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.goalModeLabel}
              </p>
              <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] tabular-nums">
                {(preferences.dailySteps ?? 8000).toLocaleString()} {t.stepsCap.toLowerCase()}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'cutting', label: t.goalCutting },
                  { id: 'maintaining', label: t.goalMaintaining },
                  { id: 'bulking', label: t.goalBulking },
                ] as { id: GoalMode; label: string }[]
              ).map((mode) => {
                const active = (preferences.goalMode ?? 'maintaining') === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      updatePreferencesAndSyncGoals({
                        goalMode: mode.id,
                        customAdjustmentKcal:
                          mode.id === 'maintaining'
                            ? undefined
                            : mode.id === 'cutting'
                            ? DEFAULT_DEFICIT_KCAL
                            : DEFAULT_SURPLUS_KCAL,
                      })
                    }
                    className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                        : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC]'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3.5 pb-1">
            {!confirmGoalReset ? (
              <button
                type="button"
                onClick={() => setConfirmGoalReset(true)}
                className="w-full flex items-center justify-between gap-3 text-start cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.resetNutritionGoals}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    {t.resetNutritionGoalsDesc}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34]">
                <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.resetGoalsConfirm}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmGoalReset(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetNutritionGoals();
                      setConfirmGoalReset(false);
                      setSyncBanner(t.goalsResetBanner);
                      window.setTimeout(() => setSyncBanner(null), 2000);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold cursor-pointer"
                  >
                    {t.confirmWord}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* DATA MANAGEMENT CARD */}
      <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-2">
        <div className="flex items-center gap-3 pb-1">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
            <List className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            {t.dataManagement}
          </h2>
        </div>

        <div className="divide-y divide-[#E2E8F0] dark:divide-[#2E3542]">
          <button
            type="button"
            onClick={handleExportJson}
            className="w-full py-3.5 flex items-center justify-between gap-3 text-start cursor-pointer"
          >
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.exportBackup}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {t.exportBackupDesc}
              </p>
            </div>
            <Download className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
          </button>

          <div className="py-3.5 space-y-2">
            <input
              ref={backupFileRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleImportJson(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => backupFileRef.current?.click()}
              className="w-full flex items-center justify-between gap-3 text-start cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t.importBackup}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  {t.importBackupDesc}
                </p>
              </div>
              <Upload className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
            </button>
            {backupError && (
              <p
                role="alert"
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 pt-1"
              >
                {backupError}
              </p>
            )}
          </div>

          <div className="py-3.5">
            {!confirmKeepRecipesReset ? (
              <button
                type="button"
                onClick={() => setConfirmKeepRecipesReset(true)}
                className="w-full flex items-center justify-between gap-3 text-start cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.resetKeepRecipesTitle}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    {t.resetKeepRecipesDesc}
                  </p>
                </div>
                <RotateCcw className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-ring)]/40">
                <span className="text-xs font-bold text-[var(--accent-soft-text)]">
                  {t.resetKeepRecipesConfirm}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmKeepRecipesReset(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetDataKeepRecipes();
                      setConfirmKeepRecipesReset(false);
                      setSyncBanner(t.resetKeepRecipesBanner);
                      window.setTimeout(() => setSyncBanner(null), 3000);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-bold cursor-pointer"
                  >
                    {t.confirmWord}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="py-3.5 space-y-3">
            <button
              type="button"
              onClick={() => setCleanupExpanded((v) => !v)}
              className="w-full flex items-center justify-between gap-3 text-start cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">{t.appCleanup}</p>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  {t.appCleanupDesc}
                </p>
              </div>
              {cleanupExpanded ? (
                <ChevronDown className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
              )}
            </button>

            {cleanupExpanded && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    clearSpecificData('meals');
                    setSyncBanner(t.mealLogsCleared);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-rose-300/70 dark:border-rose-900/60 bg-rose-50 dark:bg-[#2C1518] text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.clearMeals}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearSpecificData('workouts');
                    setSyncBanner(t.workoutsCleared);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-rose-300/70 dark:border-rose-900/60 bg-rose-50 dark:bg-[#2C1518] text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.clearWorkouts}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetSampleData();
                    setSyncBanner(t.sampleRestored);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.restoreSample}</span>
                </button>
              </div>
            )}
          </div>

          <div className="py-3.5">
            {!confirmDeleteAccount ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(true)}
                className="w-full flex items-center justify-between gap-3 text-start cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                    {t.deleteAccountData}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    {t.deleteAccountDesc}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-rose-50 dark:bg-[#2C1518] border border-rose-200 dark:border-rose-900/60">
                <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
                  {t.deleteAllConfirm}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAccount(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      clearSpecificData('all');
                      updatePreferences({
                        displayName: undefined,
                        bio: undefined,
                        customPhotoURL: undefined,
                      });
                      if (user) {
                        await signOutUser();
                      }
                      setConfirmDeleteAccount(false);
                      setSyncBanner(t.allLocalCleared);
                      window.setTimeout(() => setSyncBanner(null), 2500);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                  >
                    {t.confirmDelete}
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setLegalOpen(true)}
            className="w-full pt-3.5 pb-1 flex items-center justify-between gap-3 text-start cursor-pointer"
          >
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.legalInfo}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {t.legalInfoDesc}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* ABOUT CARD */}
      <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-5 space-y-2">
        <div className="flex items-center gap-3 pb-1">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
            <Info className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{t.aboutCard}</h2>
        </div>

        <div className="divide-y divide-[#E2E8F0] dark:divide-[#2E3542]">
          <button
            type="button"
            onClick={() => setAboutModal('highlights')}
            className="w-full py-3.5 flex items-center justify-between gap-3 text-start cursor-pointer"
          >
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.whatsNewTitle}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {t.whatsNewDesc}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setAboutModal('community')}
            className="w-full pt-3.5 pb-1 flex items-center justify-between gap-3 text-start cursor-pointer"
          >
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.communityTipsTitle}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {t.communityTipsDesc}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Privacy / Security Note */}
      <div className="flex items-center justify-center gap-2 py-2 text-xs text-[#475569] dark:text-[#94A3B8]">
        <Shield className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t.privacyNote}</span>
      </div>

      {/* EDIT PROFILE & BODY METRICS MODAL */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setEditOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-title"
        >
          <div
            className="w-full sm:max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <h2 id="edit-profile-title" className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.editProfileModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Close edit profile"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex-1 min-h-0 overflow-y-auto ios-scroll p-6 space-y-4">
              {/* Profile Picture Picker */}
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#252A34] border border-[#E2E8F0] dark:border-[#2E3542]">
                <div className="shrink-0">
                  {draftPhotoUrl || profile?.photoURL || user?.photoURL ? (
                    <img
                      src={draftPhotoUrl || profile?.photoURL || user?.photoURL || ''}
                      alt="Profile preview"
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 rounded-full object-cover border-2 border-[var(--accent-ring)]"
                    />
                  ) : (
                    <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-xl font-extrabold border-2 border-[var(--accent-ring)]">
                      {(displayName || 'D').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.profilePicture}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-bold cursor-pointer transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.uploadPhoto}</span>
                    </button>
                    {draftPhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setDraftPhotoUrl(undefined)}
                        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-[#2C1518] cursor-pointer"
                      >
                        {t.removePhoto}
                      </button>
                    )}
                  </div>
                  {photoError && (
                    <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                      {photoError}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-display-name"
                  className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  {t.displayNameLabel}
                </label>
                <input
                  id="edit-display-name"
                  type="text"
                  required
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={t.displayNameLabel}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-base font-medium text-[#0F172A] dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-bio"
                  className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  {t.goalTaglineLabel}
                </label>
                <input
                  id="edit-bio"
                  type="text"
                  maxLength={300}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={t.goalTaglineLabel}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-base font-medium text-[#0F172A] dark:text-[#F8FAFC]"
                />
              </div>

              {/* Gender */}
              <div>
                <span className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  {t.genderLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'male', label: t.maleLabel },
                      { id: 'female', label: t.femaleLabel },
                    ] as { id: Gender; label: string }[]
                  ).map((opt) => {
                    const active = genderInput === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGenderInput(opt.id)}
                        className={`min-h-[40px] px-3 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                            : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="edit-age"
                    className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    {t.ageYrsLabel}
                  </label>
                  <NumericInput
                    id="edit-age"
                    min={10}
                    max={120}
                    value={ageInput}
                    onStringChange={setAgeInput}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-base font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-height"
                    className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    {t.heightLabel} ({isImperial ? 'in' : t.cm})
                  </label>
                  <NumericInput
                    id="edit-height"
                    allowDecimal
                    min={isImperial ? 36 : 90}
                    max={isImperial ? 98 : 250}
                    value={heightInput}
                    onStringChange={setHeightInput}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-base font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-weight"
                    className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    {t.weightLabel} ({isImperial ? t.lbs : t.kg})
                  </label>
                  <NumericInput
                    id="edit-weight"
                    allowDecimal
                    min={isImperial ? 55 : 25}
                    max={isImperial ? 770 : 350}
                    value={weightInput}
                    onStringChange={setWeightInput}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-base font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]"
                  />
                </div>
              </div>

              {/* Daily Activity Level */}
              <div>
                <span className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  {t.activityLevelLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {ACTIVITY_LEVELS.map((lvl) => {
                    const active = activityInput === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setActivityInput(lvl)}
                        className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold text-start flex items-center justify-between cursor-pointer ${
                          active
                            ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                            : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC]'
                        }`}
                      >
                        <span className="truncate">{activityLabel(lvl)}</span>
                        {active && <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daily Steps & Goal Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-daily-steps"
                    className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    {t.dailyStepsLabel}
                  </label>
                  <NumericInput
                    id="edit-daily-steps"
                    min={0}
                    max={100000}
                    value={stepsInput}
                    onStringChange={setStepsInput}
                    placeholder="8000"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-base font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                    {t.goalModeLabel}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'cutting', label: t.goalCutting },
                        { id: 'maintaining', label: t.goalMaintaining },
                        { id: 'bulking', label: t.goalBulking },
                      ] as { id: GoalMode; label: string }[]
                    ).map((mode) => {
                      const active = goalModeInput === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => {
                            setGoalModeInput(mode.id);
                            if (mode.id === 'cutting') {
                              setAdjustmentInput(String(DEFAULT_DEFICIT_KCAL));
                            } else if (mode.id === 'bulking') {
                              setAdjustmentInput(String(DEFAULT_SURPLUS_KCAL));
                            }
                          }}
                          className={`min-h-[42px] px-2 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                              : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC]'
                          }`}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {goalModeInput !== 'maintaining' && (
                <div>
                  <label
                    htmlFor="edit-goal-adjustment"
                    className="block text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    {t.calorieAdjustmentLabel} (
                    {goalModeInput === 'bulking' ? '+' : '-'}
                    {adjustmentInput || (goalModeInput === 'bulking' ? DEFAULT_SURPLUS_KCAL : DEFAULT_DEFICIT_KCAL)} kcal)
                  </label>
                  <NumericInput
                    id="edit-goal-adjustment"
                    min={50}
                    max={1500}
                    value={adjustmentInput}
                    onStringChange={setAdjustmentInput}
                    placeholder={
                      goalModeInput === 'bulking'
                        ? String(DEFAULT_SURPLUS_KCAL)
                        : String(DEFAULT_DEFICIT_KCAL)
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-base font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]"
                  />
                </div>
              )}

              {/* Live Calculated Daily Targets Preview */}
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] p-3.5 space-y-2.5 tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.calculatedTargetsPreview}
                  </p>
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t.bmrLabel}: {profileCalcPreview.bmr} · {t.stepBurnLabel}: +{profileCalcPreview.stepCalories}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542]">
                    <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{t.kcalShort}</p>
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                      {profileCalcPreview.calories}
                    </p>
                  </div>
                  <div className="p-2 rounded-xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542]">
                    <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{t.protShort}</p>
                    <p className="text-sm font-extrabold text-[var(--accent-text)]">
                      {profileCalcPreview.protein}g
                    </p>
                  </div>
                  <div className="p-2 rounded-xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542]">
                    <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{t.carbs}</p>
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                      {profileCalcPreview.carbs}g
                    </p>
                  </div>
                  <div className="p-2 rounded-xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542]">
                    <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{t.fat}</p>
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                      {profileCalcPreview.fat}g
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                  {t.profileGoalsSyncHint}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E3542] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{savingProfile ? t.saving : t.saveChanges}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LEGAL INFORMATION MODAL */}
      {legalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setLegalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
        >
          <div
            className="w-full sm:max-w-md max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <h2 id="legal-modal-title" className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {t.privacyTermsTitle}
              </h2>
              <button
                type="button"
                onClick={() => setLegalOpen(false)}
                aria-label="Close legal information"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto ios-scroll p-6 space-y-3 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              <p>
                <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{t.legalP1Title}</strong>{' '}
                {t.legalP1Body}
              </p>
              <p>
                <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{t.legalP2Title}</strong>{' '}
                {t.legalP2Body}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ABOUT / HIGHLIGHTS / COMMUNITY MODAL */}
      {aboutModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setAboutModal(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-modal-title"
        >
          <div
            className="w-full sm:max-w-md max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <div className="flex items-center gap-2">
                {aboutModal === 'highlights' ? (
                  <Sparkles className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                ) : (
                  <Users className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                )}
                <h2 id="about-modal-title" className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {aboutModal === 'highlights' ? t.whatsNewTitle : t.wellnessTipsTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAboutModal(null)}
                aria-label="Close about dialog"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto ios-scroll p-6 space-y-3 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              {aboutModal === 'highlights' ? (
                <ul className="space-y-2.5 list-disc ps-4">
                  <li>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{t.hl1Title}</strong>{' '}
                    {t.hl1Body}
                  </li>
                  <li>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{t.hl2Title}</strong>{' '}
                    {t.hl2Body}
                  </li>
                  <li>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{t.hl3Title}</strong>{' '}
                    {t.hl3Body}
                  </li>
                </ul>
              ) : (
                <ul className="space-y-2.5 list-disc ps-4">
                  <li>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{t.tip1Title}</strong>{' '}
                    {t.tip1Body}
                  </li>
                  <li>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{t.tip2Title}</strong>{' '}
                    {t.tip2Body}
                  </li>
                  <li>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{t.tip3Title}</strong>{' '}
                    {t.tip3Body}
                  </li>
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ACCENT COLOR SELECTOR MODAL */}
      {accentModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm overscroll-none p-0 pt-[env(safe-area-inset-top)] sm:p-4 ios-modal-backdrop"
          onClick={() => setAccentModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="accent-modal-title"
        >
          <div
            className="w-full sm:max-w-md max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#1C2026] border border-[#E2E8F0] dark:border-[#2E3542] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0 ios-modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0] dark:border-[#2E3542] shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)]">
                  <Palette className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="accent-modal-title"
                    className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate"
                  >
                    {t.chooseAccentColor}
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] truncate">
                    {t.accentModalDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccentModalOpen(false)}
                aria-label="Close accent color selector"
                className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#252A34] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto ios-scroll p-5">
              <AccentPicker variant="list" />
            </div>

            <div className="px-5 py-4 border-t border-[#E2E8F0] dark:border-[#2E3542] shrink-0 bg-[#FFFFFF] dark:bg-[#1C2026]">
              <button
                type="button"
                onClick={() => setAccentModalOpen(false)}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold transition-colors cursor-pointer"
              >
                {t.doneWord}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
