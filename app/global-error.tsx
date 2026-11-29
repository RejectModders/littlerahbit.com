"use client";

import "./globals.css";

import ErrorPage from "./error";

/** For a failure in the outermost layout, which replaces the whole page. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>something went wrong</title>
        <ErrorPage retry={retry} />
      </body>
    </html>
  );
}
