import type { Metadata } from "next";
import { Sidebar } from "@/components/layout/sidebar";
import "./globals.css";

export const metadata: Metadata = { title: "CakeFlow | Bainbridge Bakery", description: "A workspace for Bainbridge Bakery operations." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Sidebar /><div className="min-h-screen md:pl-64">{children}</div></body></html>;
}
