"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe2, Loader2 } from "lucide-react";
import toast from "react-hot-toast";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type StoreOption = { slug: string; name: string; status: "active" | "suspended" };

const ALL_STORES_VALUE = "__all__";

type StoreSwitcherProps = {
  currentSlug?: string;
  onSwitched?: () => void;
};

/** Superadmin-only: pins the session to one store's dashboard, or clears back to the platform view. */
const StoreSwitcher = ({ currentSlug, onSwitched }: StoreSwitcherProps) => {
  const router = useRouter();
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    fetch("/api/platform/tenants")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setStores(Array.isArray(data) ? data : []))
      .catch(() => setStores([]));
  }, []);

  const handleChange = async (value: string) => {
    const slug = value === ALL_STORES_VALUE ? "" : value;
    setSwitching(true);
    try {
      const res = await fetch("/api/platform/switch-store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantSlug: slug }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Could not switch stores");
      }
      onSwitched?.();
      router.push(slug ? "/" : "/super-admin");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not switch stores");
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="px-3 py-2.5">
      <p className="mb-1.5 px-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        Viewing store
      </p>
      <Select value={currentSlug || ALL_STORES_VALUE} onValueChange={handleChange} disabled={switching}>
        <SelectTrigger className="h-10 w-full border-violet-200 bg-violet-50/70 text-xs font-medium text-violet-900 focus:ring-violet-400 px-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-left">
            {switching ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-600" />
            ) : (
              <Globe2 className="h-4 w-4 shrink-0 text-violet-600" />
            )}
            <span className="min-w-0 flex-1 truncate text-xs font-medium">
              <SelectValue placeholder="All stores" />
            </span>
          </div>
        </SelectTrigger>
        <SelectContent className="w-[245px] max-w-[270px]">
          <SelectItem value={ALL_STORES_VALUE} className="text-xs">
            All stores (Platform view)
          </SelectItem>
          {stores.map((store) => (
            <SelectItem key={store.slug} value={store.slug} className="text-xs">
              <span className="truncate">{store.name}</span>
              {store.status === "suspended" ? " (suspended)" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};

export default StoreSwitcher;
