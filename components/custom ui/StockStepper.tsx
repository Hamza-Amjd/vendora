"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type StockStepperProps = {
  productId: string;
  stock: number;
  onStockChange?: (stock: number) => void;
  className?: string;
};

const stockTone = (value: number) => {
  if (value <= 0) return "text-red-600";
  if (value <= 5) return "text-amber-600";
  return "text-slate-900";
};

const StockStepper = ({
  productId,
  stock,
  onStockChange,
  className,
}: StockStepperProps) => {
  const [value, setValue] = useState(stock);
  const [draft, setDraft] = useState(String(stock));
  const [saving, setSaving] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    setValue(stock);
    setDraft(String(stock));
  }, [stock]);

  const persist = async (next: number) => {
    const clamped = Math.max(0, Math.round(next));
    const previous = value;
    setValue(clamped);
    setDraft(String(clamped));
    onStockChange?.(clamped);

    const id = ++requestId.current;
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${productId}/stock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: clamped }),
      });
      if (!res.ok) throw new Error("Failed to update stock");
      const data = await res.json();
      if (id !== requestId.current) return;
      const confirmed = typeof data.stock === "number" ? data.stock : clamped;
      setValue(confirmed);
      setDraft(String(confirmed));
      onStockChange?.(confirmed);
    } catch {
      if (id !== requestId.current) return;
      setValue(previous);
      setDraft(String(previous));
      onStockChange?.(previous);
      toast.error("Could not update stock");
    } finally {
      if (id === requestId.current) setSaving(false);
    }
  };

  const commitDraft = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    if (parsed === value) return;
    void persist(parsed);
  };

  return (
    <div className={cn("inline-flex items-center gap-1", className)}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-8 w-8 border-slate-200"
        disabled={saving || value <= 0}
        onClick={() => void persist(value - 1)}
        aria-label="Decrease stock"
      >
        <Minus className="h-3.5 w-3.5" />
      </Button>
      <Input
        type="number"
        min={0}
        inputMode="numeric"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitDraft}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }
        }}
        disabled={saving}
        className={cn(
          "h-8 w-14 border-slate-200 px-1 text-center text-sm font-semibold tabular-nums",
          stockTone(value)
        )}
        aria-label="Stock quantity"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-8 w-8 border-slate-200"
        disabled={saving}
        onClick={() => void persist(value + 1)}
        aria-label="Increase stock"
      >
        <Plus className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
};

export default StockStepper;
