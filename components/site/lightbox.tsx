"use client";

import { useEffect, useRef } from "react";

import { Dialog } from "@base-ui/react/dialog";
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
  const item = activeIndex !== null ? items[activeIndex] : null;
  const step = (by: number) => {
    if (activeIndex === null) return;
    onChange((activeIndex + by + items.length) % items.length);
  };

  const open = item !== null;
  const latest = useRef({ open, onClose });
  const entry = useRef(false);
  useEffect(() => {
    latest.current = { open, onClose };
  });
  // Back closes the viewer instead of leaving the page. The viewer owns one
  // history entry while it is open, and gives it back when closed any other
  // way. The give-back waits a tick so React's double effect run in development
  // does not undo the entry it just made.
  useEffect(() => {
    if (!open) return;
    if (!entry.current) {
      window.history.pushState({ viewer: true }, "");
      entry.current = true;
    }
    const onPop = () => {
      entry.current = false;
      latest.current.onClose();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      setTimeout(() => {
        if (latest.current.open || !entry.current) return;
        entry.current = false;
        if (window.history.state?.viewer) window.history.back();
      }, 0);
    };
  }, [open]);

  if (!item) return null;
  const hasText = Boolean(item.caption || item.description);
  const several = items.length > 1;

  // The dialog keeps the keyboard inside, then hands it back to the picture.
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Popup
          aria-label="picture viewer"
          className="motion-safe:animate-in motion-safe:fade-in-0 fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur"
          onClick={onClose}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") step(1);
            if (e.key === "ArrowLeft") step(-1);
          }}
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label="close"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="absolute top-3 right-3 z-10 size-11 bg-black/50 text-white hover:bg-white/10"
          >
            <X className="size-5" />
          </Button>
          {several ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label="previous"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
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
                  step(1);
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
              <figcaption
                className={cn(
                  "mt-3 max-w-prose text-center text-sm wrap-anywhere text-white",
                  // Keeps long words clear of the arrows on a phone.
                  several && "px-10 sm:px-0",
                )}
              >
                {item.caption ? (
                  <p className="text-base font-bold">{item.caption}</p>
                ) : null}
                {item.description ? (
                  <p className="mt-1 whitespace-pre-wrap">{item.description}</p>
                ) : null}
              </figcaption>
            ) : null}
          </figure>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
