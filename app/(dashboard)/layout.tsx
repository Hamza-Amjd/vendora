import { ToasterProvider } from "@/lib/ToasterProvider";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "../globals.css";
import TopBar from "@/components/layout/TopBar";
import Sidebar from "@/components/layout/Sidebar";
import { getCurrentSession } from "@/lib/session-server";

const inter = Inter({ subsets: ["latin"] });

// Generic at the metadata level; the signed-in store is named in the sidebar.
export const metadata: Metadata = {
  title: "Store admin",
  description: "Store management dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentSession();
  const environment = session?.environment ?? "production";

  return (
    <html lang="en">
      <body className={`${inter.className} bg-slate-50 text-slate-900 antialiased`}>
        <div className="relative min-h-screen overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb_1px,transparent_1px)] bg-[size:24px_24px] opacity-30" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-200/40 via-white to-slate-100/50" />

          {/* A full-width stripe makes a development session impossible to miss. */}
          {environment === "development" ? (
            <div className="relative z-30 bg-amber-400 py-1 text-center text-[11px] font-semibold uppercase tracking-wider text-amber-950">
              Development environment &middot; changes do not affect the live store
            </div>
          ) : null}

          <div className="relative z-10 flex min-h-screen p-2 md:p-3">
            <Sidebar
              storeName={session?.tenant?.name}
              logoUrl={session?.tenant?.branding?.logoUrl || undefined}
              environment={environment}
            />
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              <TopBar />
              <main className="flex-1 overflow-y-auto md:px-2 md:pb-2 lg:px-3">
                {children}
              </main>
            </div>
          </div>
        </div>
        <ToasterProvider />
      </body>
    </html>
  );
}
