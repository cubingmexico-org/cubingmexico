"use client";

import Link from "next/link";
import {
  Users,
  UserCheck,
  UserIcon,
  LogOut,
  CalendarDays,
  CalendarRange,
  Shield,
  Award,
  Target,
  Radio,
} from "lucide-react";
import { liveUrl } from "@workspace/shared/live-urls";
import { useIsMobile } from "@workspace/ui/hooks/use-mobile";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { ORGANIZER_APP_URL } from "@/lib/constants";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@workspace/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@workspace/ui/components/dropdown-menu";

type SessionUser = NonNullable<
  NonNullable<ReturnType<typeof authClient.useSession>["data"]>["user"]
>;

export function UserDropdown({
  user,
  team,
  communities = [],
  sponsors = [],
  isSuperadmin = false,
  summaryYear,
  showAnnualSummary = false,
  showGoals = false,
}: {
  user: SessionUser;
  team: {
    id: string;
    name: string;
  } | null;
  communities?: Array<{ id: string; name: string }>;
  sponsors?: Array<{ id: string; name: string }>;
  isSuperadmin?: boolean;
  summaryYear: number;
  showAnnualSummary?: boolean;
  showGoals?: boolean;
}) {
  const isMobile = useIsMobile();
  const router = useRouter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full">
        <Avatar className="size-12">
          <AvatarImage src={user.image ?? undefined} />
          <AvatarFallback>U</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={isMobile ? "center" : "end"}>
        <DropdownMenuItem>
          <UserIcon />
          <Link href="/profile" className="w-full">
            Perfil
          </Link>
        </DropdownMenuItem>
        {user.wcaId ? (
          <DropdownMenuItem>
            <UserCheck />
            <Link
              href={`/persons/${user.wcaId}`}
              prefetch={false}
              className="w-full"
            >
              Mis resultados
            </Link>
          </DropdownMenuItem>
        ) : null}
        {showAnnualSummary && user.wcaId ? (
          <DropdownMenuItem>
            <CalendarDays />
            <Link
              href={`/summary/${summaryYear}/${user.wcaId}`}
              prefetch={false}
              className="w-full"
            >
              Resumen anual
            </Link>
          </DropdownMenuItem>
        ) : null}
        {showGoals && user.wcaId ? (
          <DropdownMenuItem>
            <Target />
            <Link href="/goals" prefetch={false} className="w-full">
              Mis metas
            </Link>
          </DropdownMenuItem>
        ) : null}
        {team && (
          <DropdownMenuItem>
            <Users />
            <Link
              href={`/teams/${team.id}`}
              prefetch={false}
              className="w-full"
            >
              Mi Team
            </Link>
          </DropdownMenuItem>
        )}
        {showAnnualSummary && team ? (
          <DropdownMenuItem>
            <CalendarRange />
            <Link
              href={`/summary/team/${summaryYear}/${team.id}`}
              prefetch={false}
              className="w-full"
            >
              Resumen del Team
            </Link>
          </DropdownMenuItem>
        ) : null}
        {showAnnualSummary
          ? communities.map((community) => (
              <DropdownMenuItem key={community.id}>
                <CalendarRange />
                <Link
                  href={`/summary/community/${summaryYear}/${community.id}`}
                  prefetch={false}
                  className="w-full"
                >
                  Resumen de {community.name}
                </Link>
              </DropdownMenuItem>
            ))
          : null}
        {showAnnualSummary
          ? sponsors.map((sponsor) => (
              <DropdownMenuItem key={sponsor.id}>
                <CalendarRange />
                <Link
                  href={`/summary/sponsor/${summaryYear}/${sponsor.id}`}
                  prefetch={false}
                  className="w-full"
                >
                  Resumen de {sponsor.name}
                </Link>
              </DropdownMenuItem>
            ))
          : null}
        <DropdownMenuItem>
          <Award />
          <a href={ORGANIZER_APP_URL} className="w-full">
            Organización
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Radio />
          <a href={liveUrl()} className="w-full">
            En vivo
          </a>
        </DropdownMenuItem>
        {isSuperadmin ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Shield />
              <Link href="/admin" className="w-full">
                Superadmin
              </Link>
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuItem
          onClick={async () => {
            await authClient.signOut({
              fetchOptions: {
                onSuccess: () => {
                  router.refresh();
                },
              },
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
