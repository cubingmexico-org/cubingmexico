import Link from "next/link";
import { ExternalLink, Radio } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { buttonVariants } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { CompetitionLogo } from "@workspace/shared/components/competition-logo";
import type { LiveCompetitionMeta } from "@/lib/types";
import { LiveCompetitionQrButton } from "./live-competition-qr-button";
import { LiveCompetitionTabs } from "./live-competition-tabs";

export function LiveCompetitionHeader({
  competition,
  logo,
  officialLiveUrl,
  canManage = false,
}: {
  competition: LiveCompetitionMeta;
  logo?: string | null;
  officialLiveUrl: string;
  canManage?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <CompetitionLogo
            src={logo}
            alt={`Logo de ${competition.name}`}
            size={80}
            className="rounded-lg bg-muted"
          />
          <div className="min-w-0 space-y-1">
            <p className="text-sm text-muted-foreground flex items-center gap-1.5">
              <Radio className="size-3.5 text-red-500 animate-pulse" />
              Actualización automática
            </p>
            <h1 className="text-3xl font-bold tracking-tight">
              {competition.name}
            </h1>
            {(competition.venue || competition.city) && (
              <p className="text-muted-foreground">
                {competition.venue ? (
                  <ReactMarkdown
                    components={{
                      a: ({ children, href }) => (
                        <Link
                          className="hover:underline"
                          href={href ?? ""}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {children}
                        </Link>
                      ),
                      p: ({ children }) => <>{children}</>,
                    }}
                  >
                    {competition.venue}
                  </ReactMarkdown>
                ) : null}
                {competition.venue && competition.city ? " · " : null}
                {competition.city}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManage ? (
            <LiveCompetitionQrButton
              competitionId={competition.id}
              competitionName={competition.name}
            />
          ) : null}
          <Link
            href="/"
            prefetch={false}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Todas en vivo
          </Link>
          <Link
            href={officialLiveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            <ExternalLink />
            Fuente oficial WCA
          </Link>
        </div>
      </div>

      <LiveCompetitionTabs
        competitionId={competition.id}
        canManage={canManage}
      />
    </div>
  );
}
