"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, Globe, LoaderCircle, LogOut } from "lucide-react";
import { toast } from "sonner";
import { WcaMonochrome } from "@workspace/icons";
import { Button } from "@workspace/ui/components/button";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { reportError } from "@workspace/shared/report-error";
import { authClient, useGatedSession } from "@/lib/auth-client";
import { ORGANIZER_APP_URL, WEB_APP_URL } from "@/lib/site";

export function HeaderAuth() {
  const { data: session, isPending } = useGatedSession();
  const [signingIn, startTransition] = useTransition();
  const router = useRouter();

  if (isPending) {
    return (
      <Skeleton className="size-11 rounded-full bg-primary-foreground/20 md:size-12" />
    );
  }

  if (!session?.user) {
    return (
      <Button
        type="button"
        variant="ghost"
        disabled={signingIn}
        className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground focus:bg-primary-foreground/10 focus:text-primary-foreground dark:hover:bg-primary-foreground/10 dark:focus:bg-primary-foreground/10"
        onClick={() => {
          startTransition(async () => {
            try {
              await authClient.signIn.social({
                provider: "wca",
                callbackURL: window.location.pathname || "/",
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
        {signingIn ? (
          <LoaderCircle className="animate-spin" />
        ) : (
          <WcaMonochrome />
        )}
        <span>Iniciar sesión</span>
      </Button>
    );
  }

  const initials =
    session.user.name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) ?? "U";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="group rounded-full outline-none ring-2 ring-transparent transition-all hover:ring-primary-foreground/20 focus-visible:ring-primary-foreground/40">
        <Avatar className="size-11 border-2 border-primary-foreground/20 transition-all group-hover:border-primary-foreground/40 md:size-12">
          <AvatarImage
            src={session.user.image ?? undefined}
            alt={session.user.name ?? "User"}
          />
          <AvatarFallback className="bg-primary-foreground/10 text-sm font-semibold">
            {initials}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem asChild>
          <a href={WEB_APP_URL} className="w-full cursor-pointer">
            <Globe />
            Cubing México
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={ORGANIZER_APP_URL} className="w-full cursor-pointer">
            <Award />
            Organización
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            await authClient.signOut({
              fetchOptions: { onSuccess: () => router.refresh() },
            });
          }}
        >
          <LogOut />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
