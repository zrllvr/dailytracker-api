import { Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { ACCENT_OPTIONS } from '../../utils/accentColors';

interface AccentPickerProps {
  compact?: boolean;
  variant?: 'grid' | 'list';
  onSelect?: () => void;
}

export function AccentPicker({
  compact = false,
  variant = 'grid',
  onSelect,
}: AccentPickerProps) {
  const { accentColor, setAccentColor, theme } = useApp();
  const { accentLabel } = useT();

  if (variant === 'list') {
    return (
      <div className="space-y-2.5">
        {ACCENT_OPTIONS.map((opt) => {
          const active = accentColor === opt.id;
          const swatchColor = theme === 'dark' ? opt.darkSwatchHex : opt.swatchHex;
          const label = accentLabel(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setAccentColor(opt.id);
                onSelect?.();
              }}
              aria-pressed={active}
              aria-label={label}
              className={`w-full flex items-center justify-between gap-3 min-h-[56px] px-4 py-3 rounded-2xl border transition-all cursor-pointer ${
                active
                  ? 'border-2 border-[var(--accent-ring)] bg-[var(--accent-soft)] shadow-xs'
                  : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] hover:border-slate-300 dark:hover:border-slate-500'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-black/10 dark:border-white/15 shadow-xs"
                  style={{ backgroundColor: swatchColor }}
                  aria-hidden="true"
                />
                <div className="text-start min-w-0">
                  <p
                    className={`text-sm font-extrabold truncate ${
                      active
                        ? 'text-[var(--accent-soft-text)]'
                        : 'text-[#0F172A] dark:text-[#F8FAFC]'
                    }`}
                  >
                    {label}
                  </p>
                  <p className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                    {opt.swatchHex}
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border border-[#CBD5E1] dark:border-[#3A4150] bg-transparent'
                }`}
                aria-hidden="true"
              >
                {active && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={
        compact
          ? 'flex flex-wrap items-center gap-2'
          : 'grid grid-cols-2 sm:grid-cols-4 gap-2.5'
      }
    >
      {ACCENT_OPTIONS.map((opt) => {
        const active = accentColor === opt.id;
        const swatchColor = theme === 'dark' ? opt.darkSwatchHex : opt.swatchHex;
        const label = accentLabel(opt.id);
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              setAccentColor(opt.id);
              onSelect?.();
            }}
            aria-pressed={active}
            aria-label={label}
            className={`flex items-center gap-2.5 min-h-[44px] px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              active
                ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)] shadow-sm'
                : 'border-[#E2E8F0] dark:border-[#2E3542] bg-[#F8FAFC] dark:bg-[#252A34] text-[#0F172A] dark:text-[#F8FAFC] hover:border-slate-300 dark:hover:border-slate-500'
            }`}
          >
            <span
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-black/10 dark:border-white/15 shadow-xs"
              style={{ backgroundColor: swatchColor }}
              aria-hidden="true"
            >
              {active && (
                <Check
                  className={`w-3 h-3 ${
                    opt.id === 'pink' || (opt.id === 'sky' && theme === 'dark')
                      ? 'text-[#0F172A]'
                      : 'text-white'
                  }`}
                  strokeWidth={3}
                />
              )}
            </span>
            <span className="truncate">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
