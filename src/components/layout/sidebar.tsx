"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CakeSlice, ClipboardList, LayoutDashboard, ChefHat, ShoppingBag, LogOut, ChartNoAxesCombined } from "lucide-react";
import { logout } from "@/app/(workspace)/actions";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/production", label: "Production", icon: ChefHat },
  { href: "/pickups", label: "Pickups", icon: ShoppingBag },
  { href: "/analytics", label: "Analytics", icon: ChartNoAxesCombined },
];

export function Sidebar({ displayName }: { displayName: string }) {
  const pathname = usePathname();
  return (
    <aside className="bg-[#38281f] text-[#f8f3e9] md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col">
      <div className="flex items-center gap-3 px-6 py-6 md:px-7 md:py-8">
        <div className="flex size-10 items-center justify-center rounded-xl bg-[#745746] text-[#fff8ed]"><CakeSlice size={21} aria-hidden="true" /></div>
        <div><div className="text-lg font-semibold tracking-tight">CakeFlow</div><div className="text-xs text-[#cbbbae]">Bakery workspace</div></div>
      </div>
      <div className="px-4 pb-5 md:px-4">
        <p className="hidden px-3 pb-3 pt-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#b8a99b] md:block">Workspace</p>
        <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto md:flex-col">
          {navigation.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex shrink-0 items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white", active ? "bg-[#604637] text-white" : "text-[#d1c5b9] hover:bg-[#4a362a] hover:text-white")}><Icon size={18} aria-hidden="true" />{label}</Link>;
          })}
        </nav>
      </div>
      <div className="mt-auto border-t border-[#5b4638] px-6 py-4 md:px-7 md:py-6"><p className="break-words text-sm font-medium leading-5 text-white">{displayName}</p><p className="mt-1 text-xs text-[#c2b3a5]">Bainbridge Bakery</p><form action={logout} className="mt-3"><button type="submit" className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg py-2 text-sm text-[#e4d9ce] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><LogOut size={16} aria-hidden="true" /> Sign out</button></form></div>
    </aside>
  );
}
