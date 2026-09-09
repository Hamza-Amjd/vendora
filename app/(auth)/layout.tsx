import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "../globals.css";
import { ToasterProvider } from "@/lib/ToasterProvider";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
});

// Deliberately generic: nothing identifying is served to an unauthenticated
// visitor. Store branding is only loaded after sign-in.
export const metadata: Metadata = {
  title: "Vendora | Sign in",
  description: "Vendora dashboard sign-in",
  robots: { index: false, follow: false },
};

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${plusJakartaSans.className} bg-[#f9fafb] text-slate-900 antialiased`}
      >
        {children}
        <ToasterProvider />
      </body>
    </html>
  );
}
