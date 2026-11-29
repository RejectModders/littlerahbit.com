"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";

import { BUTTON, Field, FIELD } from "@/components/admin/form-parts";
import { TEXT_LINK } from "@/components/admin/page-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = safeRedirectPath(params.get("callbackUrl"));

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // An empty try would still count against the sign-in limit.
    if (!password) {
      setError("type your password first.");
      return;
    }
    startTransition(async () => {
      const res = await signIn("credentials", {
        password,
        redirect: false,
      }).catch(() => null);
      if (!res) {
        setError("that did not work. check your connection and try again.");
        return;
      }
      if (res.error) {
        setError("wrong password. after many tries, wait 15 minutes.");
        return;
      }
      router.push(callbackUrl);
      router.refresh();
    });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {params.has("changed") && !error ? (
        <p className="bg-accent rounded-2xl p-4" role="status">
          password changed. sign in with your new password.
        </p>
      ) : null}
      <Field id="password" label="password">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={`${FIELD} h-14`}
        />
      </Field>
      {error ? (
        <p
          className="border-destructive text-destructive rounded-2xl border-2 p-3 font-bold"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={isPending} className={BUTTON}>
        {isPending ? (
          <>
            <Loader2 className="size-5 motion-safe:animate-spin" />
            signing in...
          </>
        ) : (
          "sign in"
        )}
      </Button>
      <Link href="/" className={cn(TEXT_LINK, "self-center")}>
        back to the site
      </Link>
    </form>
  );
}
