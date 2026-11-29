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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image viewer"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur"
      onClick={onClose}
    >
      <Button
        variant="ghost"
        size="icon"
        aria-label="Close"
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
            aria-label="Previous"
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
            aria-label="Next"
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
        className="max-h-[90vh] max-w-[90vw]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.src}
          alt={item.alt}
          className={cn(
            "max-h-[88vh] max-w-[90vw] rounded-lg object-contain shadow-2xl",
          )}
        />
        {item.caption ? (
          <figcaption className="mt-3 text-center text-sm text-white/90">
            {item.caption}
          </figcaption>
        ) : null}
      </figure>
    </div>
  );
}
