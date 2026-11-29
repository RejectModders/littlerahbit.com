"use client";

import { EmptyNote } from "@/components/site/empty-note";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col px-4 py-16">
      <EmptyNote title="something went wrong">
        please try again in a moment.
        <Button
          onClick={retry}
          className="mx-auto mt-3 flex h-12 rounded-full px-6 text-base font-bold"
        >
          try again
        </Button>
      </EmptyNote>
    </main>
  );
}
