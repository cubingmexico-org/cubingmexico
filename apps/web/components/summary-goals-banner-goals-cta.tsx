"use client";

import Link from "next/link";
import { useTransition } from "react";
import { LoaderCircle, Target } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { reportError } from "@workspace/shared/report-error";
import { authClient } from "@/lib/auth-client";

const buttonClassName = "bg-brand text-white hover:bg-brand/90";

export function SummaryGoalsBannerGoalsCta({
  signedIn,
}: {
  signedIn: boolean;
}) {
  const [pending, startTransition] = useTransition();

  if (signedIn) {
    return (
      <Button asChild className={buttonClassName}>
        <Link href="/goals" prefetch={false}>
          <Target aria-hidden />
          Mis metas
        </Link>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      disabled={pending}
      className={buttonClassName}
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
        <LoaderCircle className="animate-spin" aria-hidden />
      ) : (
        <Target aria-hidden />
      )}
      Mis metas
    </Button>
  );
}
