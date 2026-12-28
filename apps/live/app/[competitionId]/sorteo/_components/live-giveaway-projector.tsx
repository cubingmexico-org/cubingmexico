"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { StateFlag } from "@workspace/shared/components/state-flag";
import { pickRandomIndex, type GiveawayPerson } from "@/lib/giveaway";
import { nextWheelRotation, wheelIndexAtPointer } from "@/lib/giveaway-wheel";
import { LiveGiveawayWheel } from "./live-giveaway-wheel";

const SPIN_MS = 5200;
const EXTRA_TURNS = 6;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function winnerMeta(person: GiveawayPerson): string {
  const parts: string[] = [];
  if (person.registrantId != null) parts.push(`#${person.registrantId}`);
  if (person.wcaId) parts.push(person.wcaId);
  return parts.join(" · ");
}

function readRotationDeg(element: HTMLElement | null): number | null {
  if (!element || typeof DOMMatrixReadOnly === "undefined") return null;
  const transform = getComputedStyle(element).transform;
  if (!transform || transform === "none") return null;
  const matrix = new DOMMatrixReadOnly(transform);
  return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
}

export function LiveGiveawayProjector({
  competitionName,
  eligible,
  winners,
  spinToken,
  onSpin,
  onWinner,
  onClose,
}: {
  competitionName: string;
  eligible: GiveawayPerson[];
  winners: GiveawayPerson[];
  /** Incremented by the operator panel to start a spin. */
  spinToken: number;
  onSpin: () => void;
  onWinner: (person: GiveawayPerson) => void;
  onClose: () => void;
}) {
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [winner, setWinner] = useState<GiveawayPerson | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [wheelPeople, setWheelPeople] = useState(eligible);
  const spinningRef = useRef(false);
  const timeoutRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);
  const rotationRef = useRef(0);
  const eligibleRef = useRef(eligible);
  const onWinnerRef = useRef(onWinner);
  const wheelSpinRef = useRef<HTMLDivElement>(null);

  const clearTimer = () => {
    if (timeoutRef.current != null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const stopNameLoop = () => {
    if (frameRef.current != null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  };

  useEffect(() => {
    eligibleRef.current = eligible;
    if (!spinningRef.current && winner == null) {
      setWheelPeople(eligible);
    }
  }, [eligible, winner]);

  useEffect(() => {
    onWinnerRef.current = onWinner;
  }, [onWinner]);

  useEffect(() => {
    if (spinToken <= 0) return;

    const pool = eligibleRef.current;
    if (pool.length === 0) return;

    let cancelled = false;
    const finishSpin = (person: GiveawayPerson) => {
      if (cancelled) return;
      stopNameLoop();
      spinningRef.current = false;
      setSpinning(false);
      setWinner(person);
      setDisplayName(person.name);
      onWinnerRef.current(person);
    };

    const winnerIndex = pickRandomIndex(pool.length);
    const chosen = pool[winnerIndex]!;
    const reduceMotion = prefersReducedMotion() || pool.length === 1;
    const target = nextWheelRotation(
      rotationRef.current,
      winnerIndex,
      pool.length,
      reduceMotion ? 0 : EXTRA_TURNS,
    );

    setWheelPeople(pool);
    spinningRef.current = true;
    setSpinning(true);
    setWinner(null);
    const starting =
      pool[wheelIndexAtPointer(rotationRef.current, pool.length)];
    setDisplayName(
      reduceMotion ? chosen.name : (starting?.name ?? chosen.name),
    );
    rotationRef.current = target;
    setRotation(target);

    if (reduceMotion) {
      timeoutRef.current = window.setTimeout(() => finishSpin(chosen), 0);
    } else {
      const tickName = () => {
        if (cancelled) return;
        const visual =
          readRotationDeg(wheelSpinRef.current) ?? rotationRef.current;
        const index = wheelIndexAtPointer(visual, pool.length);
        const current = pool[index];
        if (current) setDisplayName(current.name);
        frameRef.current = window.requestAnimationFrame(tickName);
      };
      frameRef.current = window.requestAnimationFrame(tickName);
      timeoutRef.current = window.setTimeout(() => finishSpin(chosen), SPIN_MS);
    }

    return () => {
      cancelled = true;
      clearTimer();
      stopNameLoop();
      spinningRef.current = false;
    };
  }, [spinToken]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (spinningRef.current) return;
        if (eligibleRef.current.length === 0) return;
        onSpin();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onSpin]);

  const shownName = winner?.name ?? displayName;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-zinc-950 text-zinc-50">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 px-6 py-4">
        <div className="min-w-0 space-y-1">
          <p className="truncate text-sm text-zinc-400">{competitionName}</p>
          <h1 className="text-2xl font-bold tracking-tight">Sorteo</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-sm tabular-nums text-zinc-400">
            {eligible.length} en el sorteo
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
            disabled={spinning || eligible.length === 0}
            onClick={onSpin}
          >
            Girar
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

      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 py-6 text-center">
        <LiveGiveawayWheel
          people={wheelPeople}
          rotation={rotation}
          spinning={spinning}
          durationMs={SPIN_MS}
          winnerId={winner?.wcaUserId ?? null}
          spinRef={wheelSpinRef}
        />

        {shownName ? (
          <>
            <p
              className={`max-w-5xl text-4xl font-bold tracking-tight sm:text-6xl ${
                spinning ? "text-zinc-300" : "text-zinc-50"
              }`}
            >
              {shownName}
            </p>
            {winner ? (
              <div className="flex flex-wrap items-center justify-center gap-3 text-lg text-zinc-400">
                {winnerMeta(winner) ? <span>{winnerMeta(winner)}</span> : null}
                {winner.stateName ? (
                  <span className="inline-flex items-center gap-2">
                    <StateFlag stateId={winner.stateId} />
                    {winner.stateName}
                  </span>
                ) : null}
              </div>
            ) : (
              <p className="text-lg text-zinc-500">Girando…</p>
            )}
          </>
        ) : (
          <p className="text-2xl text-zinc-400">
            {eligible.length === 0
              ? "No hay personas en el sorteo."
              : "Pulsa Girar o la barra espaciadora."}
          </p>
        )}
      </div>

      {winners.length > 0 ? (
        <footer className="border-t border-zinc-800 px-6 py-4">
          <p className="mb-2 text-sm text-zinc-500">Ganadores de esta sesión</p>
          <ul className="flex flex-wrap gap-2">
            {winners.map((person) => (
              <li
                key={`${person.wcaUserId}-${person.name}`}
                className="rounded-full border border-zinc-700 px-3 py-1 text-sm"
              >
                {person.name}
              </li>
            ))}
          </ul>
        </footer>
      ) : null}
    </div>
  );
}
