import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "CakeFlow | Bainbridge Bakery", description: "A workspace for Bainbridge Bakery operations." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
