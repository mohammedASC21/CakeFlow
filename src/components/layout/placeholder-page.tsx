import { Construction, type LucideIcon } from "lucide-react";

type PlaceholderPageProps = { title: string; description: string; icon: LucideIcon; detail: string };

export function PlaceholderPage({ title, description, icon: Icon, detail }: PlaceholderPageProps) {
  return <>
    <header className="border-b bg-[#fbf9f4] px-6 py-5 sm:px-10"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#958777]">Bainbridge Bakery <span className="px-2 text-[#c8bfb2]">/</span> <span className="text-[#605448]">{title}</span></p></header>
    <main className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-10 sm:py-14">
      <div className="mb-9"><p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7d65]">Your workspace</p><h1 className="text-3xl font-semibold tracking-tight text-[#34291f] sm:text-4xl">{title}</h1><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">{description}</p></div>
      <section className="rounded-2xl border bg-card px-6 py-14 text-center shadow-[0_2px_12px_rgba(72,51,36,0.03)] sm:px-12 sm:py-20" aria-labelledby="placeholder-title">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-[#f2ebe0] text-[#82624b]"><Icon size={28} strokeWidth={1.6} aria-hidden="true" /></div>
        <div className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-[#e8ddcd] bg-[#faf5eb] px-3 py-1 text-xs font-medium text-[#876b50]"><Construction size={13} aria-hidden="true" /> Coming soon</div>
        <h2 id="placeholder-title" className="mt-4 text-xl font-semibold tracking-tight">{title} is under construction</h2><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">{detail}</p>
      </section>
    </main>
  </>;
}
