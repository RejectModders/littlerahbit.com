import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { Blossom, Posy } from "@/components/site/decorations";
import { RabbitMark } from "@/components/site/site-header";
import { ThemeToggle } from "@/components/site/theme-toggle";

export const metadata = {
  title: "sign in",
};

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-[85dvh] flex-col items-center justify-center gap-4 py-6">
      <div className="rise border-orchid from-lilac via-secondary to-accent relative flex w-full max-w-md flex-col items-center gap-4 rounded-[32px] border-2 border-dashed bg-linear-135 px-4 pt-20 pb-4">
        <Blossom className="drift absolute top-3 left-3 size-16" />
        <Posy className="drift absolute top-4 right-4 size-12" />
        <RabbitMark />
        <h1 className="text-[48px] leading-none font-bold">littlerahbit</h1>
        <p className="text-center">sign in to add photos and little things.</p>
        <div className="bg-card w-full rounded-[24px] p-4">
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
      <ThemeToggle />
    </div>
  );
}
