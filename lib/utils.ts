import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** A round filter button, such as an album picker. */
export const chip = (active: boolean) =>
  cn(
    "inline-flex min-h-11 max-w-full items-center rounded-full px-4 text-[15px] wrap-anywhere transition-colors",
    active
      ? "border-primary bg-lilac text-heading border-2 font-bold"
      : "border-border bg-card hover:bg-secondary border font-semibold",
  );
