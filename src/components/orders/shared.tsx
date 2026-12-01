import Link from "next/link";
import type { ReactNode } from "react";
import type { OrderStatus } from "@/lib/supabase/database.types";
import { statusLabels } from "@/lib/orders/status";

export const inputClass = "w-full rounded-lg border border-[#e3dbce] bg-white px-3 py-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
export const buttonClass = "inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-[#6a4a37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50";
export function Page({ title, description, action, children }: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return <><header className="border-b bg-[#fbf9f4] px-6 py-5 sm:px-10"><Link href="/orders" className="text-xs font-semibold uppercase tracking-[0.16em] text-[#958777]">Bainbridge Bakery <span className="px-2 text-[#c8bfb2]">/</span> Orders</Link></header><main className="mx-auto max-w-7xl px-6 py-9 sm:px-10 sm:py-12"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold tracking-tight text-[#34291f]">{title}</h1>{description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>}</div>{action}</div>{children}</main></>;
}
export function Badge({ status }: { status: OrderStatus }) {
  const colors: Record<OrderStatus, string> = { pending: "bg-[#eeeae2] text-[#675a4c]", awaiting_payment: "bg-[#f8eedc] text-[#805823]", confirmed: "bg-[#e8eef4] text-[#465f78]", in_production: "bg-[#ede7f3] text-[#67527c]", ready: "bg-[#e3f1e5] text-[#356443]", completed: "bg-[#dce9df] text-[#315b3c]", cancelled: "bg-[#f4e4df] text-[#8d483c]", no_show: "bg-[#f2e8de] text-[#815d3d]" };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${colors[status]}`}>{statusLabels[status]}</span>;
}
export function Section({ title, children }: { title: string; children: ReactNode }) { return <section className="rounded-xl border bg-card p-5 sm:p-6"><h2 className="mb-5 text-lg font-semibold text-[#382c22]">{title}</h2>{children}</section>; }
