import Link from "next/link";
import { Radio } from "lucide-react";
import { CubingMexico } from "@workspace/icons";
import { HeaderAuth } from "./header-auth";

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-primary/95 text-primary-foreground backdrop-blur supports-backdrop-filter:bg-primary/90">
      <div className="container mx-auto flex h-20 items-center justify-between px-4 md:px-6">
        <Link
          className="flex items-center gap-3 transition-opacity hover:opacity-90"
          href="/"
        >
          <CubingMexico className="size-12 md:size-14" />
          <div className="flex flex-col">
            <span className="flex items-center gap-2 text-xl font-bold md:text-2xl">
              <Radio className="size-5 md:size-6" aria-hidden />
              En vivo
            </span>
            <span className="hidden text-xs font-normal opacity-90 sm:block">
              Cubing México
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-4">
          <HeaderAuth />
        </nav>
      </div>
    </header>
  );
}
