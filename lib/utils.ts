import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const siteName = process.env.NEXT_PUBLIC_SITE_NAME ?? "littlerahbit.com";
/** The public address, without a slash at the end. */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** A calendar day in lowercase words. Days are stored as UTC midnight. */
export const formatDay = (day: Date, weekday?: "long") =>
  day
    .toLocaleDateString("en-GB", {
      weekday,
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
    .toLowerCase();

/** A round filter button, such as an album picker. */
export const chip = (active: boolean) =>
  cn(
    "inline-flex min-h-11 max-w-full items-center rounded-full px-4 text-[15px] wrap-anywhere transition-colors",
    active
      ? "border-primary bg-lilac text-heading border-2 font-bold"
      : "border-border bg-card hover:bg-secondary border font-semibold",
  );
