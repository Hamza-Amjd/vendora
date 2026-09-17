"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Wraps next-themes so the dark class on <html> is what every `.dark`
 * selector in app/globals.css and components/ui/chart.tsx keys off of.
 * `disableTransitionOnChange` avoids a flash of transitioning colors on
 * the initial toggle; `enableSystem` respects the OS preference until the
 * viewer picks explicitly, at which point the explicit pick wins.
 */
export function ThemeProvider({
  children,
  ...props
}: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
