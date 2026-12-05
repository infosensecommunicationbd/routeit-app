import React, { useEffect, useRef, useState } from 'react';

interface NumberInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}

/**
 * Keydown guard for `type="number"` inputs: the native control happily accepts
 * scientific-notation "e"/"E" and stray "+"/"-" signs, so a price field could
 * literally hold the letter e. Blocks all four; use `blockNonNumericKeysSigned`
 * where negative values are legitimate. Shared so every raw numeric input in
 * the app applies the same rule as NumberInput.
 */
export const blockNonNumericKeys = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
};
export const blockNonNumericKeysSigned = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (['e', 'E', '+'].includes(e.key)) e.preventDefault();
};

/**
 * Controlled numeric input that may go empty while editing instead of snapping
 * back to 0. Keeps the raw string locally so the leading 0 can be cleared (and
 * decimals like "1.5" typed) without React overwriting the box; emits a clamped
 * number on every valid change and normalises the display on blur. While the
 * field is focused the local text is authoritative; when it isn't, it mirrors
 * the incoming value (resets, external loads).
 */
export const NumberInput: React.FC<NumberInputProps> = ({ value, onChange, min, max, onFocus, onBlur, onKeyDown, ...rest }) => {
  const [text, setText] = useState<string>(() => (Number.isFinite(value) ? String(value) : ''));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(Number.isFinite(value) ? String(value) : '');
  }, [value]);

  const clamp = (n: number) => {
    let v = n;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    return v;
  };

  return (
    <input
      {...rest}
      type="number"
      inputMode="decimal"
      value={text}
      onKeyDown={(e) => {
        // Negative entry stays possible only when the field's min allows it.
        if (min !== undefined && min < 0) blockNonNumericKeysSigned(e);
        else blockNonNumericKeys(e);
        if (!e.defaultPrevented) onKeyDown?.(e);
      }}
      onFocus={(e) => { focused.current = true; onFocus?.(e); }}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        if (raw === '') { onChange(0); return; }
        const n = Number(raw);
        if (!Number.isNaN(n)) onChange(clamp(n));
      }}
      onBlur={(e) => {
        focused.current = false;
        const n = text === '' ? 0 : Number(text);
        const committed = Number.isNaN(n) ? 0 : clamp(n);
        setText(String(committed));
        onChange(committed);
        onBlur?.(e);
      }}
    />
  );
};

export default NumberInput;
