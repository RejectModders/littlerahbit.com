"use client";

import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import {
  AdminForm,
  Field,
  FIELD,
  useTask,
} from "@/components/admin/form-parts";
import { AdminPage, CARD } from "@/components/admin/page-parts";
import { THEMES } from "@/components/site/theme-toggle";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const HEADING = "text-[34px] leading-tight font-bold";
const subscribe = () => () => {};

const PASSWORDS = [
  {
    id: "current",
    label: "your password now",
    autoComplete: "current-password",
  },
  { id: "next", label: "new password", autoComplete: "new-password" },
  { id: "confirm", label: "new password again", autoComplete: "new-password" },
] as const;

export default function SettingsPage() {
  const router = useRouter();
  const [values, setValues] = useState({ current: "", next: "", confirm: "" });
  const { errors, setErrors, pending, run } = useTask();
  const { theme, setTheme } = useTheme();
  // The server cannot know which colours this device picked.
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  function save() {
    const { current, next, confirm } = values;
    const problems = [
      !current && "type your password now.",
      next.length < 12 && "use at least 12 characters for the new password.",
      next !== confirm && "the new passwords do not match.",
    ].filter((problem) => typeof problem === "string");
    if (problems.length > 0) {
      setErrors(problems);
      return;
    }
    run(async () => {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: true;
        error?: string;
      } | null;
      if (res.status === 401) {
        return ["you have been signed out. sign in again, then try again."];
      }
      if (!res.ok || !data?.ok) {
        return [data?.error || "could not change it. please try again."];
      }
      router.replace("/admin/login?changed=1");
      // Drops the cached admin screens of the ended session.
      router.refresh();
      return undefined;
    });
  }

  return (
    <AdminPage title="settings">
      <div className="grid grid-cols-1 items-start gap-4 min-[1100px]:grid-cols-2">
        <AdminForm
          onSubmit={save}
          pending={pending}
          errors={errors}
          saveLabel="change password"
        >
          <h2 className={HEADING}>password</h2>
          {PASSWORDS.map(({ id, label, autoComplete }) => (
            <Field key={id} id={id} label={label}>
              <Input
                id={id}
                type="password"
                autoComplete={autoComplete}
                required
                value={values[id]}
                onChange={(e) =>
                  setValues((old) => ({ ...old, [id]: e.target.value }))
                }
                className={`${FIELD} h-12`}
              />
            </Field>
          ))}
        </AdminForm>

        <section className={cn(CARD, "flex flex-col gap-3")}>
          <h2 className={HEADING}>colours</h2>
          <p>just for this device.</p>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map(({ value, icon: Icon }) => {
              const active = mounted && theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(value)}
                  className={cn(
                    "flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border font-bold",
                    active
                      ? "border-primary bg-lilac text-heading border-2"
                      : "border-border bg-card hover:bg-secondary",
                  )}
                >
                  <Icon className="size-6" aria-hidden="true" />
                  {value}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </AdminPage>
  );
}
