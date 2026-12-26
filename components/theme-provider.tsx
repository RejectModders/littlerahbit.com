"use client";

import { ThemeProvider as NextThemeProvider } from "next-themes";
import { useState, type ComponentProps } from "react";

/**
 * A refresh of the layout brings a new nonce, but an open page keeps the rules
 * it was loaded with. So hold on to the first one, or the browser refuses the
 * style that keeps colours from fading one by one when the theme changes.
 */
export function ThemeProvider({
  nonce,
  ...props
}: ComponentProps<typeof NextThemeProvider>) {
  const [first] = useState(nonce);
  return <NextThemeProvider {...props} nonce={first} />;
}
