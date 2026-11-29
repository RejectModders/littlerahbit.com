import { NotFoundNote } from "@/components/site/not-found-note";

/** Something she deleted, reached again with the back button or an old link. */
export default function NotFound() {
  return <NotFoundNote href="/admin" back="back to the admin" />;
}
