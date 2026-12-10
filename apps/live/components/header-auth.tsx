"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Globe, LoaderCircle, LogOut } from "lucide-react";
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
import { authClient } from "@/lib/auth-client";
import { WEB_APP_URL } from "@/lib/site";

export function HeaderAuth() {
  const { data: session, isPending } = authClient.useSession();
  const [signingIn, startTransition] = useTransition();
  const router = useRouter();

  if (isPending) {
    return <Skeleton className="size-12 rounded-full bg-white/20" />;
  }

  if (!session?.user) {
    return (
      <Button
        type="button"
        variant="ghost"
        disabled={signingIn}
        className="text-white hover:bg-white/10 hover:text-white focus:bg-white/10 focus:text-white dark:hover:bg-white/10 dark:focus:bg-white/10"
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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full">
        <Avatar className="size-12">
          <AvatarImage src={session.user.image ?? undefined} />
          <AvatarFallback>U</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <a href={WEB_APP_URL} className="w-full cursor-pointer">
            <Globe />
            Cubing México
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
