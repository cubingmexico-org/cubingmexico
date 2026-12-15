"use client";

import { usePathname } from "next/navigation";
import type { User } from "better-auth";
import { Header } from "@/components/header";

export function PathSwitcher({
  user,
  hasManagedCompetitions,
}: {
  user: User;
  hasManagedCompetitions: boolean;
}) {
  const pathname = usePathname();
  const activePath = pathname.startsWith("/competitor")
    ? "competitor"
    : "organizer";

  return (
    <Header
      user={user}
      hasManagedCompetitions={hasManagedCompetitions}
      activePath={activePath}
    />
  );
}
