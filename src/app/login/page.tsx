import { CakeSlice } from "lucide-react";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  return <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12">
    <div className="w-full max-w-md">
      <div className="mb-9 flex items-center justify-center gap-3">
        <div className="flex size-11 items-center justify-center rounded-xl bg-[#543a2d] text-[#fff8ed]"><CakeSlice size={23} aria-hidden="true" /></div>
        <div><div className="text-xl font-semibold tracking-tight text-[#34291f]">CakeFlow</div><div className="text-xs text-muted-foreground">Bakery workspace</div></div>
      </div>
      <section className="rounded-2xl border bg-card px-6 py-8 shadow-[0_8px_30px_rgba(72,51,36,0.05)] sm:px-9 sm:py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7d65]">Bainbridge Bakery</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#34291f]">Welcome back</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Sign in to your staff workspace.</p>
        <LoginForm initialError={reason === "staff" ? "This account does not have staff access. Contact your bakery administrator." : undefined} />
      </section>
      <p className="mt-7 text-center text-xs text-muted-foreground">Made for the team at Bainbridge Bakery</p>
    </div>
  </main>;
}
