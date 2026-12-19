import { Moon, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useApp();
  const { t } = useT();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? t.lightLabel : t.darkLabel}
      onClick={toggleTheme}
      className="group inline-flex items-center gap-2.5 min-h-[44px] px-3 py-1.5 rounded-full border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] hover:border-slate-300 dark:hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
    >
      {!compact && (
        <span className="text-xs font-semibold tracking-tight text-[#475569] dark:text-[#CBD5E1]">
          {isDark ? t.darkLabel : t.lightLabel}
        </span>
      )}
      <span
        dir="ltr"
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
          isDark ? 'bg-[var(--accent)]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ${
            isDark ? 'translate-x-[22px] text-[#0F172A]' : 'translate-x-[2px] text-amber-600'
          }`}
        >
          {isDark ? <Moon className="w-3 h-3" aria-hidden="true" /> : <Sun className="w-3 h-3" aria-hidden="true" />}
        </span>
      </span>
    </button>
  );
}
