import { ToasterProvider } from "@/lib/ToasterProvider";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "../globals.css";
import TopBar from "@/components/layout/TopBar";
import Sidebar from "@/components/layout/Sidebar";
import { getCurrentSession, getSessionStoreConfig } from "@/lib/session-server";
import { NotificationStreamProvider } from "@/components/providers/NotificationStreamProvider";
import { StoreConfigProvider } from "@/components/providers/StoreConfigProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Vendora | Store Management Dashboard",
  description: "Vendora unified store management platform",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [session, storeConfig] = await Promise.all([
    getCurrentSession(),
    getSessionStoreConfig(),
  ]);
  const environment = session?.environment ?? "production";

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${inter.className} bg-background text-foreground antialiased`}
      >
        <ThemeProvider>
          <div className="relative min-h-screen overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border))_1px,transparent_1px)] bg-[size:24px_24px] opacity-30" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-muted/40 via-background to-muted/50" />

            <NotificationStreamProvider tenantSlug={session?.tenant?.slug}>
              <div className="relative z-10 flex min-h-screen p-2 md:p-3">
                <Sidebar
                  storeName={session?.tenant?.name}
                  logoUrl={session?.tenant?.branding?.logoUrl || undefined}
                  environment={environment}
                  isSuperadmin={session?.isSuperadmin}
                  currentStoreSlug={session?.tenant?.slug}
                />
                <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                  <TopBar
                    storeName={session?.tenant?.name}
                    logoUrl={session?.tenant?.branding?.logoUrl || undefined}
                    environment={environment}
                    isSuperadmin={session?.isSuperadmin}
                    currentStoreSlug={session?.tenant?.slug}
                  />
                  <main className="flex-1 overflow-y-auto px-1 pb-1 md:px-2 md:pb-2 lg:px-3">
                    <StoreConfigProvider
                      region={storeConfig.region}
                      productFields={session?.tenant?.productFields ?? []}
                    >
                      {children}
                    </StoreConfigProvider>
                  </main>
                </div>
              </div>
            </NotificationStreamProvider>
          </div>
          <ToasterProvider />
        </ThemeProvider>
      </body>
    </html>
  );
}
