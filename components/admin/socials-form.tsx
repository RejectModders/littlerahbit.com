"use client";

import { useState } from "react";

import { saveSocialsAction } from "@/app/_actions/socials";
import { AdminForm, FIELD, Rows, useTask } from "@/components/admin/form-parts";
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

  return (
    <AdminForm
      onSubmit={() => run(() => saveSocialsAction(rows))}
      pending={pending}
      errors={errors}
      saveLabel="save accounts"
    >
      <Rows<SocialAccount>
        title="accounts"
        noun="social account"
        items={rows}
        blank={{ platform: "instagram", name: "", url: "" }}
        onChange={setRows}
        wide
        field={(row, change, name) => (
          <div
            role="group"
            aria-label={name}
            className="border-border bg-secondary flex flex-col gap-3 rounded-3xl border p-3"
          >
            <label className={LABEL}>
              platform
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
              link
              <Input
                type="url"
                maxLength={2000}
                placeholder="https://"
                value={row.url}
                onChange={(e) => change({ ...row, url: e.target.value })}
                className={`${FIELD} h-12 font-medium`}
              />
            </label>
            <label className={LABEL}>
              name shown (optional)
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
    </AdminForm>
  );
}
