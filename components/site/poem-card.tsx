import { Card, CardContent } from "@/components/ui/card";

type Props = {
  entry: {
    id: string;
    title: string | null;
    body: string;
    publishedAt?: Date | string | null;
  };
  media: {
    id: string;
    variants: { md: string; lg: string };
    altText: string | null;
  }[];
  index: number;
};

function formatDate(d: Date | string | null | undefined) {
  if (!d) return null;
  const date = typeof d === "string" ? new Date(d) : d;
  if (isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function PoemCard({ entry, media, index }: Props) {
  const cover = media[0];
  const date = formatDate(entry.publishedAt);
  return (
    <article
      className="reveal"
      id={`entry-${entry.id}`}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <Card className="bg-card/70 border-border/60 overflow-hidden">
        {cover ? (
          <div className="bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cover.variants.md}
              alt={cover.altText ?? ""}
              className="h-64 w-full object-cover sm:h-80"
              loading="lazy"
            />
          </div>
        ) : null}
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            {entry.title ? (
              <h2 className="font-heading text-3xl font-semibold tracking-tight">
                {entry.title}
              </h2>
            ) : (
              <span />
            )}
            {date ? (
              <time
                dateTime={new Date(entry.publishedAt!).toISOString()}
                className="text-muted-foreground text-sm"
              >
                {date}
              </time>
            ) : null}
          </div>
          <p className="text-foreground/85 mt-4 text-lg leading-relaxed whitespace-pre-wrap">
            {entry.body}
          </p>
        </CardContent>
      </Card>
    </article>
  );
}
