"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

import type { ComponentType } from "react";

export { THEMES } from "./themes";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

type Menu = typeof import("./theme-menu").default;

// One request, however many times it is asked for. A failed one is forgotten,
// so the next hover or press tries again.
let loading: Promise<Menu> | undefined;
const loadMenu = () =>
  (loading ??= import("./theme-menu")
    .then((m) => m.default)
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    }));

// A plain button first, so the menu code is not part of the first load. The
// menu is fetched when the page is quiet, or sooner when a hand or the keyboard
// comes near, and it opens as soon as it arrives if the button was pressed.
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  const dark = mounted && resolvedTheme === "dark";
  const [Menu, setMenu] = useState<ComponentType<Parameters<Menu>[0]> | null>(
    null,
  );
  const [pressed, setPressed] = useState(false);
  const [refocus, setRefocus] = useState(false);

  const fetchMenu = useCallback(
    () =>
      void loadMenu()
        .then((component) => {
          // The button is swapped for the real one: keep the keyboard on it.
          setRefocus(
            document.activeElement?.getAttribute("aria-label") ===
              "change colours",
          );
          setMenu(() => component);
        })
        .catch(() => {}),
    [],
  );

  useEffect(() => {
    const timer = window.setTimeout(fetchMenu, 2500);
    return () => window.clearTimeout(timer);
  }, [fetchMenu]);

  if (Menu) {
    return (
      <Menu
        dark={dark}
        open={pressed}
        refocus={refocus}
        onPick={(theme) => setTheme(theme)}
      />
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="change colours"
      aria-haspopup="menu"
      aria-expanded="false"
      className="text-heading size-11 rounded-full"
      onPointerEnter={fetchMenu}
      onFocus={fetchMenu}
      onClick={() => {
        setPressed(true);
        fetchMenu();
      }}
    >
      {dark ? <Moon className="size-5" /> : <Sun className="size-5" />}
    </Button>
  );
}
