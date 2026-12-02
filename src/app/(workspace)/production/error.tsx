"use client";
import { buttonClass } from "@/components/orders/shared";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <main className="mx-auto max-w-7xl px-6 py-12 sm:px-10"><h1 className="text-3xl font-semibold">Production</h1><div role="alert" className="mt-6 rounded-xl border bg-card p-6"><p>We couldn’t load production orders. Please try again.</p><button onClick={reset} className={`${buttonClass} mt-4`}>Try again</button></div></main>; }
