interface SliderProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  label?: string;
}

export function Slider({ value, min, max, onChange, disabled, label }: SliderProps) {
  return (
    <div className="flex items-center gap-3">
      {label && <span className="text-xs text-text-muted">{label}</span>}
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-border accent-accent disabled:cursor-not-allowed"
      />
      <span className="w-6 text-right text-sm font-medium text-foreground">{value}</span>
    </div>
  );
}
