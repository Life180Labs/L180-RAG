import { InputHTMLAttributes } from "react";

interface NumberFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  value: number;
  onChange: (value: number) => void;
}

export function NumberField({
  value,
  onChange,
  className = "",
  ...rest
}: NumberFieldProps) {
  return (
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`w-full rounded-[10px] border border-border bg-white px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent-soft focus:border-accent disabled:opacity-50 ${className}`}
      {...rest}
    />
  );
}
