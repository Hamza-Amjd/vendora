import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "../globals.css";
import { ToasterProvider } from "@/lib/ToasterProvider";

const inter = Inter({ subsets: ["latin"] });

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
    <html lang="en">
      <body className={`${inter.className} bg-slate-50 text-slate-900 antialiased`}>
        {children}
        <ToasterProvider />
      </body>
    </html>
  );
}
