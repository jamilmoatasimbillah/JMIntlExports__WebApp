"use client";

import Link from "next/link";

import { Button } from "@/shared/ui/atoms/Button";
import { Input } from "@/shared/ui/atoms/Input";
import { useLoginLogic } from "@/features/admin/useLogic";

export function Login() {
  const { form, submit, error } = useLoginLogic();
  const errors = form.formState.errors;

  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f6ef] px-6 py-16">
      <section className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 shadow-sm sm:p-10">
        <p className="text-xs font-semibold tracking-widest text-[#687b58] uppercase">
          JM International Exports
        </p>
        <h1 className="mt-4 font-serif text-4xl">Admin sign in</h1>
        <p className="mt-3 text-sm leading-6 text-stone-600">
          Manage your collection, prices, and stock.
        </p>

        <form onSubmit={submit} noValidate className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="text-sm font-semibold">
              Email address
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...form.register("email")}
            />
            {errors.email && (
              <p
                id="email-error"
                role="alert"
                className="mt-2 text-sm text-red-800"
              >
                Enter a valid email address.
              </p>
            )}
          </div>
          <div>
            <label htmlFor="password" className="text-sm font-semibold">
              Password
            </label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
              {...form.register("password")}
            />
            {errors.password && (
              <p
                id="password-error"
                role="alert"
                className="mt-2 text-sm text-red-800"
              >
                Enter your password.
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-800">
              {error}
            </p>
          )}
          <Button className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <p className="mt-6 text-xs leading-6 text-stone-500">
          For account access or a password reset, contact your site operator.
        </p>
        <Link href="/" className="mt-5 inline-block text-sm underline">
          Back to store
        </Link>
      </section>
    </main>
  );
}
