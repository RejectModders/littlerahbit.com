import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { Blossom, Posy, Sparkle } from "./decorations";

export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 pb-10 min-[720px]:px-6">
      <section className="rise border-orchid from-lilac via-secondary to-accent relative flex flex-col items-center gap-5 rounded-[28px] border-2 border-dashed bg-linear-135 px-5 pt-24 pb-10 text-center min-[720px]:rounded-[40px] min-[720px]:py-20">
        <Blossom className="drift absolute top-3 left-3 size-16 min-[720px]:top-5 min-[720px]:left-6 min-[720px]:size-24" />
        <Posy className="drift absolute top-4 right-4 size-12 min-[720px]:top-auto min-[720px]:right-8 min-[720px]:bottom-6 min-[720px]:size-20" />
        <Sparkle />
        <h1 className="text-[44px] leading-none font-bold min-[720px]:text-7xl">
          {title}
        </h1>
        <p className="max-w-lg text-lg leading-relaxed">
          This page is on its way.
        </p>
        <Link
          href="/"
          className={cn(
            buttonVariants(),
            "h-12 rounded-full px-7 text-base font-bold",
          )}
        >
          Back home
        </Link>
      </section>
    </div>
  );
}
