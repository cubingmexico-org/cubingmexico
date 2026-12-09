import Link from "next/link";
import { ExternalLink, Radio } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { buttonVariants } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import type { LiveCompetitionMeta } from "@/lib/live/types";
import { LiveCompetitionTabs } from "./live-competition-tabs";

export function LiveCompetitionHeader({
  competition,
  officialLiveUrl,
}: {
  competition: LiveCompetitionMeta;
  officialLiveUrl: string;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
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
        <div className="flex flex-wrap gap-2">
          <Link
            href="/live"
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

      <LiveCompetitionTabs competitionId={competition.id} />
    </div>
  );
}
