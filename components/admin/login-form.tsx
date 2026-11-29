"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safeRedirectPath } from "@/lib/safe-redirect";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = safeRedirectPath(params.get("callbackUrl"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (res?.error) {
        setError(
          "Invalid email or password. After many tries, wait 15 minutes.",
        );
        return;
      }
      router.push(callbackUrl);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {params.has("changed") && !error ? (
        <p className="bg-accent/40 rounded-lg px-3 py-2 text-sm" role="status">
          Password changed. Sign in with your new password.
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="email" className="text-sm font-medium">
          email
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="bg-background/60"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password" className="text-sm font-medium">
          password
        </Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="bg-background/60"
        />
      </div>
      {error ? (
        <p
          className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={isPending}
        size="lg"
        className="bg-gradient-brand text-primary-foreground mt-2 border-0 shadow-md"
      >
        {isPending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            signing in…
          </>
        ) : (
          "sign in"
        )}
      </Button>
      <p className="text-muted-foreground text-center text-xs">
        <Link
          href="/"
          className="hover:text-foreground underline-offset-4 hover:underline"
        >
          ← back to the site
        </Link>
      </p>
    </form>
  );
}
