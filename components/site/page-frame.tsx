// One column on phones, two from 720px, and a card left alone sits in the middle.
export const EVEN_GRID = "grid grid-cols-1 gap-4 min-[720px]:grid-cols-2";
export const EVEN_ITEM =
  "min-w-0 min-[720px]:last:odd:col-span-2 min-[720px]:last:odd:w-[calc(50%-8px)] min-[720px]:last:odd:justify-self-center";

export function PageFrame({
  title,
  subtitle,
  description,
  children,
}: {
  title: string;
  subtitle?: string | null;
  description?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-5 px-4 pb-12 min-[1000px]:px-6">
      <header className="rise">
        <h1 className="text-[44px] leading-tight font-bold wrap-anywhere min-[720px]:text-6xl">
          {title}
        </h1>
        {subtitle ? <p>{subtitle}</p> : null}
        {description ? <p>{description}</p> : null}
      </header>
      {children}
    </div>
  );
}
