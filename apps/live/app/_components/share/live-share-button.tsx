"use client";

import { ShareButton } from "@workspace/shared/components/share-button";
import { LIVE_APP_URL } from "@/lib/site";
import { LiveShareCard, type LiveShareCardProps } from "./live-share-card";

type Props = {
  competitionId: string;
  /** Path after the competition, e.g. `rounds/333-r1` (no leading slash). */
  path?: string;
  /** Used for the downloaded filename and the share title. */
  title: string;
  /** File name without extension. */
  filename: string;
  card: LiveShareCardProps;
  className?: string;
  disabled?: boolean;
  disabledTitle?: string;
};

export function LiveShareButton({
  competitionId,
  path,
  title,
  filename,
  card,
  className,
  disabled,
  disabledTitle,
}: Props) {
  const shareUrl = `${LIVE_APP_URL}/${encodeURIComponent(competitionId)}${
    path ? `/${path}` : ""
  }`;

  return (
    <ShareButton
      lazy
      className={className ?? "flex items-center"}
      filename={`${filename}.png`}
      shareUrl={shareUrl}
      shareTitle={title}
      shareText={`${title} · ${card.competitionName}\n\n${shareUrl}`}
      disabled={disabled}
      disabledTitle={disabledTitle}
      renderCard={(ref) => <LiveShareCard ref={ref} {...card} />}
    />
  );
}
