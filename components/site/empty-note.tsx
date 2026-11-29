import { Sparkle } from "./decorations";

export function EmptyNote({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-orchid bg-secondary flex flex-col items-center gap-2 rounded-[28px] border-2 border-dashed px-6 py-12 text-center">
      <Sparkle />
      <h2 className="text-[34px] leading-tight font-bold">{title}</h2>
      <p>{children}</p>
    </div>
  );
}
