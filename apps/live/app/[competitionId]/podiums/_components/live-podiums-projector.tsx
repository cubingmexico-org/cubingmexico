"use client";

import { useEffect, useMemo, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import type { LivePodiumEventGroup } from "@/lib/aggregate";
import {
  LiveProjectorPodiumSlide,
  type PodiumEntry,
} from "../../rounds/[roundId]/_components/live-projector-podium-slide";

const SHOWING_MS = 800;
const SHOWN_MS = 10_000;
const HIDING_MS = 600;

type Phase = "showing" | "shown" | "hiding";

export function LivePodiumsProjector({
  competitionName,
  heading,
  groups,
  onClose,
}: {
  competitionName: string;
  /** Podium type, e.g. "Podios femeniles". */
  heading: string;
  groups: LivePodiumEventGroup[];
  onClose: () => void;
}) {
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<Phase>("showing");
  const [slideIndex, setSlideIndex] = useState(0);

  const slideCount = groups.length;
  const safeIndex = slideCount === 0 ? 0 : Math.min(slideIndex, slideCount - 1);
  const group = groups[safeIndex] ?? null;

  const entries = useMemo<PodiumEntry[]>(
    () =>
      (group?.entries ?? []).map((entry) => ({
        place: entry.place,
        result: entry.result,
        competitor: entry.competitor ?? undefined,
      })),
    [group],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === " ") {
        event.preventDefault();
        setPaused((p) => !p);
      }
      if (event.key === "ArrowRight" && slideCount > 0) {
        setSlideIndex((prev) => (prev + 1) % slideCount);
        setPhase("showing");
      }
      if (event.key === "ArrowLeft" && slideCount > 0) {
        setSlideIndex((prev) => (prev - 1 + slideCount) % slideCount);
        setPhase("showing");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, slideCount]);

  useEffect(() => {
    if (paused) return;

    if (phase === "showing") {
      const t = setTimeout(() => setPhase("shown"), SHOWING_MS);
      return () => clearTimeout(t);
    }

    if (phase === "shown") {
      if (slideCount <= 1) return;
      const t = setTimeout(() => setPhase("hiding"), SHOWN_MS);
      return () => clearTimeout(t);
    }

    const t = setTimeout(() => {
      setSlideIndex((prev) => (slideCount <= 0 ? 0 : (prev + 1) % slideCount));
      setPhase("showing");
    }, HIDING_MS);
    return () => clearTimeout(t);
  }, [phase, paused, slideCount]);

  const opacity = phase === "hiding" ? 0 : phase === "showing" ? 0.35 : 1;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-zinc-950 text-zinc-50">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 px-6 py-4">
        <div className="min-w-0 space-y-2">
          <p className="truncate text-sm text-zinc-400">{competitionName}</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{heading}</h1>
            {slideCount > 0 ? (
              <Select
                value={String(safeIndex)}
                onValueChange={(value) => {
                  setSlideIndex(Number(value));
                  setPhase("showing");
                }}
              >
                <SelectTrigger
                  size="sm"
                  aria-label="Evento"
                  className="min-w-56 border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 [&_svg]:text-zinc-400"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-60 max-h-80 border-zinc-700 bg-zinc-900 text-zinc-100">
                  {groups.map((item, index) => (
                    <SelectItem
                      key={item.eventId}
                      value={String(index)}
                      textValue={item.eventName}
                      className="focus:bg-zinc-800 focus:text-zinc-50"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={`cubing-icon event-${item.eventId}`}
                          aria-hidden
                        />
                        {item.eventName}
                        <span className="text-zinc-500">
                          · {item.roundLabel}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            {slideCount > 1 ? (
              <span className="text-sm tabular-nums text-zinc-500">
                {safeIndex + 1} / {slideCount}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
            onClick={() => setPaused((p) => !p)}
            disabled={slideCount <= 1}
          >
            {paused ? <Play /> : <Pause />}
            {paused ? "Reanudar" : "Pausar"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
            onClick={onClose}
          >
            <X />
            Cerrar
          </Button>
        </div>
      </header>

      <div
        className="relative flex-1 overflow-hidden px-4 py-2 transition-opacity duration-500"
        style={{ opacity }}
      >
        {group ? (
          <LiveProjectorPodiumSlide
            eventId={group.eventId}
            entries={entries}
            title={
              <span className="inline-flex items-center gap-3">
                <span
                  className={`cubing-icon event-${group.eventId}`}
                  aria-hidden
                />
                {group.eventName}
                <span className="text-lg font-medium text-zinc-400 sm:text-xl">
                  {group.roundLabel}
                </span>
              </span>
            }
          />
        ) : (
          <p className="p-8 text-center text-zinc-400">
            Aún no hay podios para proyectar.
          </p>
        )}
      </div>
    </div>
  );
}
