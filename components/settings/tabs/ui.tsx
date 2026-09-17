"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export const Section = ({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) => (
  <section className="rounded-xl border border-border bg-card p-5">
    <h2 className="text-sm font-semibold text-foreground">{title}</h2>
    {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
    <div className="mt-4 space-y-4">{children}</div>
  </section>
);

export const Field = ({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-2">
    <Label htmlFor={htmlFor} className="text-sm">
      {label}
    </Label>
    {children}
    {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
  </div>
);

export const ToggleRow = ({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) => (
  <div className="flex items-start justify-between gap-4">
    <div className="space-y-0.5">
      <Label className="text-sm">{label}</Label>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
    <Switch checked={checked} onCheckedChange={onChange} />
  </div>
);

/** Two-up radio-style card picker, matching the existing checkout-method UI. */
export function CardChoice<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; title: string; description: string }[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`rounded-xl border-2 p-4 text-left transition-colors ${
            value === opt.value
              ? "border-[#6D4C41] bg-[#6D4C41]/5"
              : "border-border hover:border-muted-foreground/40"
          }`}
        >
          <p className="text-sm font-medium text-foreground">{opt.title}</p>
          <p className="mt-1 text-xs text-muted-foreground">{opt.description}</p>
        </button>
      ))}
    </div>
  );
}

export const Callout = ({
  tone = "info",
  children,
}: {
  tone?: "info" | "warning";
  children: React.ReactNode;
}) => (
  <div
    className={`rounded-xl border p-4 text-sm leading-relaxed ${
      tone === "warning"
        ? "border-warning/30 bg-warning/10 text-warning"
        : "border-border bg-muted text-muted-foreground"
    }`}
  >
    {children}
  </div>
);
