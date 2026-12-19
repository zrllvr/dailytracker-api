import React, { useEffect, useState } from 'react';

/**
 * Normalizes locale decimal separators (comma "," and Arabic decimal "٫") to dot "."
 * for reliable numeric parsing across iOS/mobile keyboards.
 */
export function normalizeDecimalString(raw: string): string {
  return raw.replace(/[,\u066B]/g, '.');
}

/**
 * Parses a numeric string allowing either "," or "." as the decimal separator.
 */
export function parseDecimalInput(raw: string): number {
  const normalized = normalizeDecimalString(raw.trim());
  if (normalized === '' || normalized === '.') return NaN;
  return parseFloat(normalized);
}

/**
 * Sanitizes numeric text input:
 * - Allows empty string '' while cleared or editing
 * - Preserves decimal comma (",") and dot (".") when allowDecimal=true (normalizing Arabic "٫" to ",")
 * - Keeps at most a single decimal separator when allowDecimal=true
 * - Strips leading zeros so typing "151" or "160" after "0" never produces "0151" or "0160"
 *   (preserves "0", "0.5", and "0,5")
 */
export function sanitizeNumericString(raw: string, allowDecimal = false): string {
  const cleaned = allowDecimal
    ? raw.replace(/\u066B/g, ',').replace(/[^0-9.,]/g, '')
    : raw.replace(/[^0-9]/g, '');

  let singleSep = cleaned;
  if (allowDecimal) {
    const firstSep = cleaned.search(/[.,]/);
    if (firstSep !== -1) {
      singleSep =
        cleaned.slice(0, firstSep + 1) + cleaned.slice(firstSep + 1).replace(/[.,]/g, '');
    }
  }

  // Strip redundant leading zeros before digits (e.g., "0151" -> "151", "00" -> "0", keeps "0.5" / "0,5")
  return singleSep.replace(/^0+(?=\d)/, '');
}

interface NumericInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'type' | 'value' | 'onChange' | 'onBlur' | 'onFocus'
  > {
  value: number | string;
  allowDecimal?: boolean;
  emptyWhenZero?: boolean;
  fallbackOnBlur?: number;
  min?: number;
  max?: number;
  onValueChange?: (num: number) => void;
  onStringChange?: (str: string) => void;
}

/**
 * iOS-friendly numeric input:
 * - Never forces "0" while the user clears or types
 * - Never prepends "0" when typing "151" / "160"
 * - Allows "," and "." decimal input smoothly without stripping commas
 * - Uses inputMode="numeric" / "decimal" and >=16px font to prevent Safari auto-zoom
 */
export function NumericInput({
  value,
  allowDecimal = false,
  emptyWhenZero = false,
  fallbackOnBlur,
  min,
  max,
  onValueChange,
  onStringChange,
  className = '',
  ...rest
}: NumericInputProps) {
  const formatPropValue = (v: number | string): string => {
    if (typeof v === 'string') return v;
    if (!Number.isFinite(v)) return '';
    if (emptyWhenZero && v === 0) return '';
    return String(v);
  };

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState<string>(() => formatPropValue(value));

  useEffect(() => {
    if (!focused) {
      setDraft(formatPropValue(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, emptyWhenZero, focused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = sanitizeNumericString(e.target.value, allowDecimal);
    setDraft(next);
    onStringChange?.(next);

    if (onValueChange) {
      if (next === '' || next === '.' || next === ',') {
        onValueChange(0);
      } else {
        const parsed = allowDecimal ? parseDecimalInput(next) : parseInt(next, 10);
        if (Number.isFinite(parsed)) {
          onValueChange(parsed);
        }
      }
    }
  };

  const handleFocus = () => {
    setFocused(true);
  };

  const handleBlur = () => {
    setFocused(false);
    const trimmed = draft.trim();
    if (trimmed === '' || trimmed === '.' || trimmed === ',') {
      if (typeof fallbackOnBlur === 'number') {
        const clamped = Math.max(
          min ?? -Infinity,
          Math.min(max ?? Infinity, fallbackOnBlur)
        );
        const str = emptyWhenZero && clamped === 0 ? '' : String(clamped);
        setDraft(str);
        onStringChange?.(str);
        onValueChange?.(clamped);
      } else {
        setDraft('');
        onStringChange?.('');
      }
      return;
    }

    let parsed = allowDecimal ? parseDecimalInput(trimmed) : parseInt(trimmed, 10);
    if (!Number.isFinite(parsed)) {
      parsed = fallbackOnBlur ?? 0;
    }
    if (typeof min === 'number') parsed = Math.max(min, parsed);
    if (typeof max === 'number') parsed = Math.min(max, parsed);

    const normalized = emptyWhenZero && parsed === 0 ? '' : String(parsed);
    setDraft(normalized);
    onStringChange?.(normalized);
    onValueChange?.(parsed);
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      pattern={allowDecimal ? '[0-9]*([.,][0-9]*)?' : '[0-9]*'}
      value={draft}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={`text-base ${className}`}
    />
  );
}
