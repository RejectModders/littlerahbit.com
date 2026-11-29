import Link from "next/link";

import { EmptyNote } from "@/components/site/empty-note";

export const metadata = { title: "page not found" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col px-4 py-16">
      <EmptyNote title="this page is not here">
        it may have moved or been put away.{" "}
        <Link
          href="/"
          className="text-primary inline-flex min-h-11 items-center font-bold underline underline-offset-4"
        >
          back to the start
        </Link>
      </EmptyNote>
    </main>
  );
}
