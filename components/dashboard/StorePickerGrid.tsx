"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Store } from "lucide-react";
import toast from "react-hot-toast";

import { cn } from "@/lib/utils";

type StoreOption = { slug: string; name: string; status: "active" | "suspended" };

const StorePickerGrid = ({ stores }: { stores: StoreOption[] }) => {
  const router = useRouter();
  const [switchingSlug, setSwitchingSlug] = useState<string | null>(null);

  const pick = async (slug: string) => {
    setSwitchingSlug(slug);
    try {
      const res = await fetch("/api/platform/switch-store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantSlug: slug }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Could not open that store");
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open that store");
      setSwitchingSlug(null);
    }
  };

  if (stores.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        No stores are registered on this platform yet.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {stores.map((store) => (
        <button
          key={store.slug}
          type="button"
          onClick={() => pick(store.slug)}
          disabled={switchingSlug !== null}
          className={cn(
            "group flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md disabled:pointer-events-none disabled:opacity-60"
          )}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary">
              <Store className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{store.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {store.status === "suspended" ? "Suspended" : "Active"}
              </p>
            </div>
          </div>
          {switchingSlug === store.slug ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
          ) : (
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          )}
        </button>
      ))}
    </div>
  );
};

export default StorePickerGrid;
