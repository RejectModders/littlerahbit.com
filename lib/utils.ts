import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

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
