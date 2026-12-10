import Link from "next/link";
import { Radio } from "lucide-react";
import { CubingMexicoOnDark } from "@workspace/icons";
import { WEB_APP_URL } from "@/lib/site";
import { HeaderAuth } from "./header-auth";

export function Header() {
  return (
    <header className="sticky top-0 z-50 bg-chrome text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-4 sm:gap-6">
          <a
            href={WEB_APP_URL}
            className="flex items-center gap-2.5 text-white transition-opacity hover:opacity-90"
          >
            <CubingMexicoOnDark className="size-10 shrink-0 sm:size-11" />
            <span className="hidden font-display text-lg font-semibold uppercase tracking-wide sm:inline sm:text-xl">
              Cubing México
            </span>
          </a>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-white/90 transition-colors hover:text-white"
          >
            <Radio className="size-4" aria-hidden />
            En vivo
          </Link>
        </div>
        <HeaderAuth />
      </div>
      <div className="h-1 bg-brand" aria-hidden />
    </header>
  );
}
