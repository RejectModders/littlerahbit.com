"use client";

import { useState } from "react";

import { saveSocialsAction } from "@/app/_actions/socials";
import {
  BUTTON,
  FIELD,
  FormErrors,
  Rows,
  useTask,
} from "@/components/admin/form-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PLATFORMS,
  type Platform,
  type SocialAccount,
} from "@/lib/social-types";
import { cn } from "@/lib/utils";

const LABEL = "flex flex-col gap-1 text-sm font-bold";

export function SocialsForm({ accounts }: { accounts: SocialAccount[] }) {
  const [rows, setRows] = useState(accounts);
  const { errors, pending, run } = useTask();

  function save(event: React.FormEvent) {
    event.preventDefault();
    run(() => saveSocialsAction(rows));
  }

  return (
    <form onSubmit={save}>
      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
        <Rows<SocialAccount>
          title="Accounts"
          noun="social account"
          items={rows}
          blank={{ platform: "instagram", name: "", url: "" }}
          onChange={setRows}
          field={(row, change, name) => (
            <div
              role="group"
              aria-label={name}
              className="border-border flex flex-col gap-3 rounded-3xl border p-3"
            >
              <label className={LABEL}>
                Platform
                <select
                  value={row.platform}
                  onChange={(e) =>
                    change({ ...row, platform: e.target.value as Platform })
                  }
                  className={cn(FIELD, "h-12 w-full border font-medium")}
                >
                  {Object.entries(PLATFORMS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                Link
                <Input
                  type="url"
                  maxLength={2000}
                  placeholder="https://"
                  autoCapitalize="none"
                  value={row.url}
                  onChange={(e) => change({ ...row, url: e.target.value })}
                  className={`${FIELD} h-12 font-medium`}
                />
              </label>
              <label className={LABEL}>
                Name shown (optional)
                <Input
                  maxLength={80}
                  value={row.name}
                  onChange={(e) => change({ ...row, name: e.target.value })}
                  className={`${FIELD} h-12 font-medium`}
                />
              </label>
            </div>
          )}
        />

        <FormErrors errors={errors} />

        <Button type="submit" className={BUTTON}>
          {pending ? "One moment..." : "Save accounts"}
        </Button>
      </fieldset>
    </form>
  );
}
