"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Lock, Moon, Sun, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type ThemeChoice = "light" | "dark" | "system";

export default function SettingsPage() {
  const router = useRouter();
  const { update } = useSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [theme, setTheme] = useState<ThemeChoice>(() => {
    if (typeof document === "undefined") return "light";
    return document.documentElement.classList.contains("dark") ? "dark" : "light";
  });

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else if (theme === "light") {
      document.documentElement.classList.remove("dark");
    } else {
      const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.classList.toggle("dark", isDark);
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(false);
    if (next !== confirm) {
      setError("the new passwords don't match.");
      return;
    }
    if (next.length < 8) {
      setError("use at least 8 characters.");
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok: true }
        | { error?: string }
        | null;
      if (!res.ok || !data || !("ok" in data)) {
        setError(
          (data && "error" in data && data.error) ||
            "couldn't change it — try again.",
        );
        return;
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      setOk(true);
      await update();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-12 pt-2">
      <div className="space-y-2">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          settings
        </h1>
        <p className="text-foreground/65 text-sm">
          small things you can tweak.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
          password
        </h2>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="current">current</Label>
            <Input
              id="current"
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new">new</Label>
            <Input
              id="new"
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              minLength={8}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">confirm new</Label>
            <Input
              id="confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              minLength={8}
              required
            />
          </div>

          {error ? (
            <p
              className="text-destructive text-sm"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          {ok ? (
            <p className="text-primary flex items-center gap-1.5 text-sm">
              <Check className="size-4" /> password updated
            </p>
          ) : null}

          <div className="flex justify-end pt-1">
            <Button type="submit" size="sm" disabled={pending}>
              <Lock className="size-3.5" />
              {pending ? "saving…" : "update password"}
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
          theme
        </h2>
        <p className="text-muted-foreground text-sm">
          just for this device.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {(["light", "dark", "system"] satisfies ThemeChoice[]).map((t) => {
            const Icon = t === "dark" ? Moon : Sun;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTheme(t)}
                className={cn(
                  "border-border/40 rounded-md border px-3 py-2.5 text-sm transition-colors",
                  theme === t
                    ? "bg-accent/40 text-foreground border-primary/40"
                    : "text-muted-foreground hover:text-foreground hover:border-primary/30",
                )}
              >
                <Icon className="mx-auto mb-1 size-4" />
                {t}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
