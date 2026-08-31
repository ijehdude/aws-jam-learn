'use client';

/** `fill` input (§F3) — an exact value: CIDR maths, RPO/RTO, port numbers. */
export function FillInput({
  value,
  placeholder,
  unit,
  disabled,
  onChange,
  onSubmit,
}: {
  value: string;
  placeholder?: string;
  unit?: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex-1 min-w-[12rem]">
        <span className="sr-only">Your answer</span>
        <input
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          value={value}
          disabled={disabled}
          placeholder={placeholder ?? 'Your answer'}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !disabled) {
              e.preventDefault();
              onSubmit();
            }
          }}
          className="cf-mono h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-0)] px-3 text-sm disabled:opacity-70"
        />
      </label>
      {unit ? <span className="text-sm text-[var(--text-muted)]">{unit}</span> : null}
    </div>
  );
}
