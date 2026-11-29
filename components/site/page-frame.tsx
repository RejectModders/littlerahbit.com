import { cn } from "@/lib/utils";

// One column on phones, two from 720px, and a card left alone sits in the middle.
export const EVEN_GRID = "grid grid-cols-1 gap-4 min-[720px]:grid-cols-2";
export const EVEN_ITEM =
  "min-w-0 min-[720px]:last:odd:col-span-2 min-[720px]:last:odd:w-[calc(50%-8px)] min-[720px]:last:odd:justify-self-center";

export function PageFrame({
  title,
  subtitle,
  description,
  narrow = false,
  children,
}: {
  title: string;
  subtitle?: string | null;
  description?: string | null;
  /** One reading column, for a page that is mostly words. */
  narrow?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-5 px-4 pb-12 min-[1000px]:px-6",
        narrow ? "max-w-[720px]" : "max-w-[1120px]",
      )}
    >
      <header className="rise">
        <h1 className="text-[44px] leading-tight font-bold wrap-anywhere min-[720px]:text-6xl">
          {title}
        </h1>
        {subtitle ? <p className="wrap-anywhere">{subtitle}</p> : null}
        {description ? (
          <p className="wrap-anywhere whitespace-pre-wrap">{description}</p>
        ) : null}
      </header>
      {children}
    </div>
  );
}
