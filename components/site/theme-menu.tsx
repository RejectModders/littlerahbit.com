"use client";

import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { THEMES } from "./themes";

// Loaded after the page, so its menu code stays off the first load.
export default function ThemeMenu({
  dark,
  open,
  refocus,
  onPick,
}: {
  dark: boolean;
  open: boolean;
  refocus: boolean;
  onPick: (theme: string) => void;
}) {
  return (
    <DropdownMenu defaultOpen={open}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="change colours"
            autoFocus={refocus}
            className="text-heading size-11 rounded-full"
          />
        }
      >
        {dark ? <Moon className="size-5" /> : <Sun className="size-5" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        {THEMES.map(({ value, icon: Icon }) => (
          <DropdownMenuItem
            key={value}
            onClick={() => onPick(value)}
            className="min-h-11 gap-2 px-3 text-base"
          >
            <Icon className="size-4" />
            {value}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
