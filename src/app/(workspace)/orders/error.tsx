"use client";
import { Page, buttonClass } from "@/components/orders/shared";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <Page title="Orders"><div role="alert" className="rounded-xl border bg-card p-6"><p>We couldn’t load this page. Please try again.</p><button onClick={reset} className={`${buttonClass} mt-4`}>Try again</button></div></Page>; }
