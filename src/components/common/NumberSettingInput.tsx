import { useEffect, useState } from "react";

type NumberSettingInputProps = {
  label: string;
  value: number;
  min: number;
  max?: number;
  step?: number;
  live?: boolean;
  onCommit: (value: number) => void;
};

function clampValue(
  parsed: number,
  min: number,
  max: number | undefined,
  step: number,
): number {
  const rounded =
    step < 1 ? Math.round(parsed / step) * step : Math.round(parsed);
  return max !== undefined ? Math.min(max, Math.max(min, rounded)) : Math.max(min, rounded);
}

export function NumberSettingInput({
  label,
  value,
  min,
  max,
  step = 1,
  live = false,
  onCommit,
}: NumberSettingInputProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (raw = draft) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = clampValue(parsed, min, max, step);
    setDraft(String(clamped));
    if (clamped !== value) {
      onCommit(clamped);
    }
  };

  const handleChange = (raw: string) => {
    setDraft(raw);
    if (!live) return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = clampValue(parsed, min, max, step);
    if (clamped !== value) {
      onCommit(clamped);
    }
  };

  return (
    <label className="setting-control">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={draft}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={() => commit()}
        onKeyDown={(event) => {
          if (!live && event.key === "Enter") {
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}
