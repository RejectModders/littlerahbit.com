"use client";

import { useCallback, useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type LightboxItem = {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
  description?: string;
};

type Props = {
  items: LightboxItem[];
  activeIndex: number | null;
  onClose: () => void;
  onChange: (next: number) => void;
};

export function Lightbox({ items, activeIndex, onClose, onChange }: Props) {
  const open = activeIndex !== null;
  const item = activeIndex !== null ? items[activeIndex] : null;

  const next = useCallback(() => {
    if (activeIndex === null) return;
    onChange((activeIndex + 1) % items.length);
  }, [activeIndex, items.length, onChange]);

  const prev = useCallback(() => {
    if (activeIndex === null) return;
    onChange((activeIndex - 1 + items.length) % items.length);
  }, [activeIndex, items.length, onChange]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, next, prev, onClose]);

  if (!open || !item) return null;
  const hasText = Boolean(item.caption || item.description);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="picture viewer"
      className="motion-safe:animate-in motion-safe:fade-in-0 fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur"
      onClick={onClose}
    >
      <Button
        variant="ghost"
        size="icon"
        aria-label="close"
        autoFocus
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-3 right-3 z-10 size-11 bg-black/50 text-white hover:bg-white/10"
      >
        <X className="size-5" />
      </Button>
      {items.length > 1 ? (
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label="previous"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            className="absolute left-3 z-10 size-11 bg-black/50 text-white hover:bg-white/10"
          >
            <ChevronLeft className="size-6" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="next"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            className="absolute right-3 z-10 size-11 bg-black/50 text-white hover:bg-white/10"
          >
            <ChevronRight className="size-6" />
          </Button>
        </>
      ) : null}
      <figure
        // Scrolls when a long description does not fit under the picture.
        className="flex max-h-[90dvh] max-w-[90vw] flex-col items-center overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.src}
          alt={item.alt}
          className={cn(
            "max-w-full shrink-0 rounded-lg object-contain shadow-2xl",
            hasText ? "max-h-[68dvh]" : "max-h-[88dvh]",
          )}
        />
        {hasText ? (
          <figcaption className="mt-3 max-w-prose text-center text-sm wrap-anywhere text-white">
            {item.caption ? (
              <p className="text-base font-bold">{item.caption}</p>
            ) : null}
            {item.description ? (
              <p className="mt-1 whitespace-pre-wrap">{item.description}</p>
            ) : null}
          </figcaption>
        ) : null}
      </figure>
    </div>
  );
}
