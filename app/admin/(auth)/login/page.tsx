import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { ThemeToggle } from "@/components/site/theme-toggle";

export const metadata = {
  title: "sign in — littlerahbit admin",
};

export default function AdminLoginPage() {
  return (
    <div className="from-background via-background to-accent/20 relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br p-4">
      <div className="bg-card/80 border-border/60 relative w-full max-w-sm overflow-hidden rounded-3xl border shadow-xl backdrop-blur">
        <div className="bg-gradient-brand h-1" />

        <div className="p-8 sm:p-10">
          <div className="mb-8 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-primary font-heading text-2xl font-bold tracking-tight">
                littlerahbit
              </h1>
              <p className="text-muted-foreground font-script text-base">
                your space
              </p>
            </div>
            <ThemeToggle />
          </div>

          <p className="text-foreground/70 mb-5 text-sm">
            sign in to add poems, photos, and little things.
          </p>

          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
