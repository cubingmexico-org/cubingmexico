"use client";

import Link from "next/link";
import { useTransition } from "react";
import { LoaderCircle, Target } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@workspace/ui/lib/utils";
import { reportError } from "@workspace/shared/report-error";
import { authClient } from "@/lib/auth-client";

const buttonClassName = cn(
  "inline-flex items-center gap-1 rounded-md bg-brand px-3 py-2 text-sm font-medium text-white",
  "transition-colors hover:bg-brand/90",
);

export function SummaryGoalsBannerGoalsCta({
  signedIn,
}: {
  signedIn: boolean;
}) {
  const [pending, startTransition] = useTransition();

  if (signedIn) {
    return (
      <Link href="/goals" prefetch={false} className={buttonClassName}>
        <Target className="size-4" aria-hidden />
        Mis metas
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={pending}
      className={cn(buttonClassName, "disabled:opacity-70")}
      onClick={() => {
        startTransition(async () => {
          try {
            await authClient.signIn.social({
              provider: "wca",
              callbackURL: "/goals",
            });
          } catch (error) {
            reportError(error);
            toast.error("No se pudo iniciar sesión con la WCA", {
              description: "Inténtalo de nuevo",
            });
          }
        });
      }}
    >
      {pending ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
      ) : (
        <Target className="size-4" aria-hidden />
      )}
      Mis metas
    </button>
  );
}
