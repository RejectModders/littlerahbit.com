import Link from "next/link";

import { EmptyNote } from "@/components/site/empty-note";

export function NotFoundNote({
  href = "/",
  back = "back to the start",
}: {
  href?: string;
  back?: string;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col px-4 py-16">
      <EmptyNote title="this page is not here">
        it may have moved or been put away.{" "}
        <Link
          href={href}
          className="text-primary inline-flex min-h-11 items-center font-bold underline underline-offset-4"
        >
          {back}
        </Link>
      </EmptyNote>
    </div>
  );
}
