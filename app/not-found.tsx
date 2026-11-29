import { NotFoundNote } from "@/components/site/not-found-note";

export const metadata = { title: "page not found" };

/** For addresses nothing answers. */
export default function NotFound() {
  return (
    <main>
      <NotFoundNote />
    </main>
  );
}
