"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { login, type LoginState } from "@/app/login/actions";

export function LoginForm({ initialError }: { initialError?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [showPassword, setShowPassword] = useState(false);
  const error = state.error ?? initialError;
  return <form action={action} className="mt-8 space-y-5" noValidate>
    {error && <div role="alert" className="rounded-lg border border-[#e9cdc4] bg-[#fcf1ed] px-4 py-3 text-sm leading-5 text-[#8e4136]">{error}</div>}
    <div><label htmlFor="email" className="mb-2 block text-sm font-medium">Email address</label>
      <input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!state.fieldErrors?.email} aria-describedby={state.fieldErrors?.email ? "email-error" : undefined} className="h-12 w-full rounded-lg border bg-white px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="you@example.com" />
      {state.fieldErrors?.email && <p id="email-error" role="alert" className="mt-1.5 text-sm text-[#a53e32]">{state.fieldErrors.email}</p>}
    </div>
    <div><label htmlFor="password" className="mb-2 block text-sm font-medium">Password</label>
      <div className="relative"><input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required aria-invalid={!!state.fieldErrors?.password} aria-describedby={state.fieldErrors?.password ? "password-error" : undefined} className="h-12 w-full rounded-lg border bg-white pl-3.5 pr-12 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-[#756d62] hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ring">{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
      {state.fieldErrors?.password && <p id="password-error" role="alert" className="mt-1.5 text-sm text-[#a53e32]">{state.fieldErrors.password}</p>}
    </div>
    <button disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-[#6a4a37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60">{pending && <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />}{pending ? "Signing in…" : "Sign in"}</button>
  </form>;
}
