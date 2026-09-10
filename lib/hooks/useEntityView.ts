"use client";

import { useEffect, useState } from "react";

export type EntityViewMode = "table" | "card";

const storageKeyFor = (key: string) => `entity-view:${key}`;

export function useEntityView(storageKey: string) {
  const [isDesktop, setIsDesktop] = useState(false);
  const [preference, setPreference] = useState<EntityViewMode | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKeyFor(storageKey));
    if (stored === "table" || stored === "card") {
      setPreference(stored);
    }

    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    setReady(true);
    return () => media.removeEventListener("change", update);
  }, [storageKey]);

  const view: EntityViewMode = !isDesktop ? "card" : preference ?? "table";

  const setView = (mode: EntityViewMode) => {
    setPreference(mode);
    window.localStorage.setItem(storageKeyFor(storageKey), mode);
  };

  return { view, setView, showToggle: isDesktop, ready };
}
